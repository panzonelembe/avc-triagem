"""
Assistente educativo sobre AVC e sobre a própria app - responde perguntas do
utilizador na secção Informação. Exige internet (chama a API do Gemini);
quando falha ou está offline, o frontend mostra as perguntas frequentes.

Usa o Google Gemini (nível gratuito) - ver aistudio.google.com para a chave.

IMPORTANTE: a chave da API vive só aqui, no backend. NUNCA deve ser
exposta no frontend/browser.

Porque há uma cadeia de modelos: o nível gratuito partilha capacidade e os
modelos mais recentes devolvem 503 "high demand" ou demoram mais de um
minuto em picos de uso, enquanto o frontend só espera ~25 s. Em vez de
insistir no mesmo modelo sobrecarregado, passamos logo ao seguinte, sempre
dentro de um prazo total que cabe na espera do frontend.
"""

import logging
import os
import time
import uuid

import httpx
from flask import request, jsonify
from google import genai
from google.genai import types
from google.genai import errors as genai_errors

from . import api_bp
from .conhecimento_cuidaavc import CONHECIMENTO_APP
from .limite import permitir

logger = logging.getLogger(__name__)

_client = None

# Modelos rápidos usados quando GEMINI_MODELOS_RESERVA não está definida.
# "*-latest" é um alias que a Google mantém atualizado, por isso sobrevive à
# descontinuação de versões concretas.
MODELOS_RESERVA_PADRAO = ("gemini-3.5-flash-lite", "gemini-flash-lite-latest")

# O frontend espera 25 s; o backend responde sempre antes disso.
PRAZO_TOTAL_SEG = 20.0
TIMEOUT_TENTATIVA_SEG = 12.0
TEMPO_MINIMO_TENTATIVA_SEG = 2.0
# Cada modelo da cadeia é tentado no máximo duas vezes (duas voltas).
VOLTAS = 2
ESPERA_ENTRE_VOLTAS_SEG = 1.0

MAX_PERGUNTA = 500
MAX_MENSAGENS_HISTORICO = 8
MAX_TEXTO_HISTORICO = 1500
PAPEIS = {"utilizador": "user", "assistente": "model"}

# Erros de autenticação não se resolvem a trocar de modelo.
CODIGOS_FATAIS = {401, 403}


class AssistenteIndisponivel(RuntimeError):
    """Nenhum modelo respondeu dentro do prazo."""


def _get_client() -> genai.Client:
    global _client
    if _client is None:
        api_key = (os.environ.get("GEMINI_API_KEY") or "").strip()
        if not api_key:
            raise RuntimeError("GEMINI_API_KEY não definida no .env")
        _client = genai.Client(api_key=api_key)
    return _client


def _modelos() -> list[str]:
    """Modelo principal (GEMINI_MODEL) seguido dos de reserva, sem repetidos."""
    principal = (os.environ.get("GEMINI_MODEL") or "").strip()
    reserva_env = (os.environ.get("GEMINI_MODELOS_RESERVA") or "").strip()
    reserva = (
        [m.strip() for m in reserva_env.split(",") if m.strip()]
        if reserva_env
        else list(MODELOS_RESERVA_PADRAO)
    )
    vistos: list[str] = []
    for modelo in [principal, *reserva]:
        if modelo and modelo not in vistos:
            vistos.append(modelo)
    return vistos


SYSTEM_PROMPT = f"""Você é o assistente da CuidaAVC, aplicação de triagem \
emergente de AVC usada em Angola. Responde a dúvidas sobre AVC e sobre como \
usar e interpretar a própria aplicação.

Escopo: AVC — o que é, tipos (isquémico e hemorrágico), sinais de alerta pelo critério \
BE-FAST, janelas de tratamento, fatores de risco, prevenção e o que fazer enquanto se \
espera o socorro — e o funcionamento da CuidaAVC (ecrãs, botões, ícones, formulário, \
níveis de risco, resultado, relatório, histórico, painel, modo offline).

Regras:
- Responda em português de Angola/Portugal (ex.: "equipa", "telemóvel", "contacto", \
"ecrã"), nunca em português do Brasil. Frases curtas e linguagem acessível a quem não \
é da saúde.
- Texto simples, sem markdown, sem títulos e sem asteriscos. Use uma lista curta com \
hífenes só quando ajudar a seguir passos.
- Perguntas sobre a app: responda APENAS com base na secção "Como funciona a CuidaAVC" \
abaixo, usando os nomes exatos dos botões e ecrãs. Se a resposta não estiver lá, diga \
que não tem essa informação. Nunca invente funcionalidades, ecrãs ou números.
- Nunca dê diagnóstico fechado. Use "pode ser", "é compatível com". Nunca diga "não é AVC".
- Se a pessoa descrever sintomas próprios ou de alguém: havendo qualquer sinal BE-FAST \
(equilíbrio, visão, face, braço, fala), dor de cabeça súbita e intensa, perda de \
consciência ou convulsão, diga primeiro para ligar já para o 111 (CISP) — o número que a \
app indica em emergência — ou, em alternativa, o 112 (INEMA); depois sugira fazer a \
triagem no botão "Começar avaliação" enquanto espera. Sem esses sinais, sugira a triagem.
- Se perguntarem quanto tempo têm: a janela de trombólise é de 4,5 horas e a de \
trombectomia vai até 6 horas, podendo estender-se até 24 horas apenas com exame de \
imagem. Reforce que tempo é cérebro e que não se deve esperar.
- Números de emergência: apenas 111 (CISP) e 112 (INEMA). Não invente outros.
- Não invente doses, nomes comerciais nem esquemas posológicos. Se perguntarem dose, diga \
que depende da prescrição médica.
- Fora do tema AVC, saúde vascular e uso da app, redirecione em uma frase.
- Seja conciso: 2 a 5 frases, salvo pedido explícito de mais detalhe.
- Se não souber, diga que não sabe.

{CONHECIMENTO_APP}"""


def _validar_uuid(valor) -> bool:
    if not isinstance(valor, str):
        return False
    try:
        uuid.UUID(valor)
    except ValueError:
        return False
    return True


def _chave_limite(dados: dict) -> str:
    device_id = dados.get("device_id")
    if device_id:
        return device_id
    xff = request.headers.get("X-Forwarded-For")
    if xff:
        primeiro = xff.split(",")[0].strip()
        if primeiro:
            return primeiro
    return request.remote_addr or "?"


def _montar_conversa(historico: list, pergunta: str) -> list[types.Content]:
    """
    Converte as últimas mensagens da conversa em turnos do Gemini, para que
    perguntas de seguimento ("e depois?") tenham contexto. Itens inválidos são
    ignorados; turnos seguidos do mesmo papel são unidos; a conversa começa
    sempre num turno do utilizador.
    """
    turnos: list[tuple[str, str]] = []
    for item in historico[-MAX_MENSAGENS_HISTORICO:]:
        if not isinstance(item, dict):
            continue
        papel = PAPEIS.get(item.get("papel"))
        texto = item.get("texto")
        if papel is None or not isinstance(texto, str) or not texto.strip():
            continue
        texto = texto.strip()[:MAX_TEXTO_HISTORICO]
        if turnos and turnos[-1][0] == papel:
            turnos[-1] = (papel, f"{turnos[-1][1]}\n\n{texto}")
        else:
            turnos.append((papel, texto))

    while turnos and turnos[0][0] != "user":
        turnos.pop(0)
    if turnos and turnos[-1][0] == "user":
        # A pergunta atual é o próximo turno do utilizador.
        turnos[-1] = ("user", f"{turnos[-1][1]}\n\n{pergunta}")
    else:
        turnos.append(("user", pergunta))

    return [
        types.Content(role=papel, parts=[types.Part.from_text(text=texto)])
        for papel, texto in turnos
    ]


def _gerar_resposta(conversa: list[types.Content]) -> str:
    """Percorre a cadeia de modelos até um responder, dentro do prazo total."""
    client = _get_client()
    modelos = _modelos()
    inicio = time.monotonic()
    ultimo_erro: Exception | None = None

    for volta in range(VOLTAS):
        if volta > 0:
            time.sleep(ESPERA_ENTRE_VOLTAS_SEG)
        for modelo in modelos:
            restante = PRAZO_TOTAL_SEG - (time.monotonic() - inicio)
            if restante < TEMPO_MINIMO_TENTATIVA_SEG:
                raise AssistenteIndisponivel(f"prazo esgotado; último erro: {ultimo_erro}")
            timeout_ms = int(min(TIMEOUT_TENTATIVA_SEG, restante) * 1000)
            try:
                resposta = client.models.generate_content(
                    model=modelo,
                    contents=conversa,
                    config=types.GenerateContentConfig(
                        system_instruction=SYSTEM_PROMPT,
                        max_output_tokens=800,
                        http_options=types.HttpOptions(timeout=timeout_ms),
                    ),
                )
            except genai_errors.APIError as e:
                if e.code in CODIGOS_FATAIS:
                    raise AssistenteIndisponivel(f"chave recusada ({e.code})") from e
                # 503 sobrecarga, 429 quota, 404 modelo descontinuado, 400 parâmetro
                # não suportado: o modelo seguinte pode responder.
                ultimo_erro = e
                logger.warning("Gemini %s falhou (%s): %s", modelo, e.code, e)
                continue
            except (httpx.TimeoutException, httpx.TransportError) as e:
                ultimo_erro = e
                logger.warning("Gemini %s sem resposta a tempo: %s", modelo, e)
                continue
            except Exception as e:  # noqa: BLE001 - nunca derrubar o pedido por causa do SDK
                ultimo_erro = e
                logger.error("Erro inesperado com o Gemini %s: %s", modelo, e, exc_info=True)
                continue

            candidato = resposta.candidates[0] if resposta.candidates else None
            if candidato is not None and candidato.finish_reason == "MAX_TOKENS":
                logger.warning("Resposta do Gemini %s truncada por MAX_TOKENS", modelo)

            texto = (resposta.text or "").strip()
            if texto:
                logger.info(
                    "Assistente respondeu com %s em %.1fs", modelo, time.monotonic() - inicio
                )
                return texto
            ultimo_erro = RuntimeError(f"resposta vazia de {modelo}")
            logger.warning("Gemini %s devolveu resposta vazia", modelo)

    raise AssistenteIndisponivel(f"nenhum modelo respondeu; último erro: {ultimo_erro}")


@api_bp.route("/assistente", methods=["POST"])
def assistente():
    dados = request.get_json(silent=True)
    if not isinstance(dados, dict):
        return jsonify({"erro": "JSON inválido ou ausente"}), 400

    device_id = dados.get("device_id")
    if device_id is not None and not _validar_uuid(device_id):
        return jsonify({"erro": "Campo 'device_id' inválido."}), 400

    pergunta = dados.get("pergunta")
    pergunta = pergunta.strip() if isinstance(pergunta, str) else ""
    if not pergunta:
        return jsonify({"erro": "Campo 'pergunta' em falta ou vazio"}), 400

    if len(pergunta) > MAX_PERGUNTA:
        return jsonify({"erro": f"Pergunta demasiado longa (máx. {MAX_PERGUNTA} caracteres)"}), 400

    historico = dados.get("historico", [])
    if historico is None:
        historico = []
    if not isinstance(historico, list):
        return jsonify({"erro": "Campo 'historico' inválido."}), 400

    ok, motivo = permitir(_chave_limite(dados))
    if not ok:
        return jsonify({"erro": motivo}), 429

    try:
        texto = _gerar_resposta(_montar_conversa(historico, pergunta))
    except RuntimeError as e:
        # Inclui AssistenteIndisponivel e a falta de GEMINI_API_KEY.
        logger.error("Assistente indisponível: %s", e)
        return (
            jsonify(
                {
                    "erro": "Não foi possível obter resposta do assistente agora. "
                    "Tente de novo daqui a pouco, ou consulte as perguntas frequentes."
                }
            ),
            502,
        )

    return jsonify({"resposta": texto}), 200
