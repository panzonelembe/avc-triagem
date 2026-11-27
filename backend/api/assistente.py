"""
Assistente educativo sobre AVC - responde perguntas do utilizador na secção
informativa da app. Exige internet (chama a API do Gemini); quando offline,
o frontend cai automaticamente para as perguntas frequentes estáticas.

Usa o Google Gemini (nível gratuito, sem cartão de crédito necessário) -
ver aistudio.google.com para obter a chave.

IMPORTANTE: a chave da API vive só aqui, no backend. NUNCA deve ser
exposta no frontend/browser.
"""

import logging
import os
import time
import uuid

from flask import request, jsonify
from google import genai
from google.genai import types
from google.genai import errors as genai_errors

from . import api_bp
from .limite import permitir

logger = logging.getLogger(__name__)

_client = None

# Nome do modelo lido do .env (GEMINI_MODEL) - a Google tem vindo a
# descontinuar modelos rapidamente para contas novas. Corre o script de
# listagem (ver instruções na conversa) para veres os modelos que a tua
# chave consegue aceder, e define o nome exacto no .env - não adivinhamos
# aqui, para não arriscar outro 404.
MODELO = os.environ.get("GEMINI_MODEL")

# O nível gratuito do Gemini partilha capacidade e pode devolver 503
# ("high demand") sob picos de uso - é uma limitação real do serviço, não
# um bug. Mitigamos com algumas tentativas automáticas antes de desistir.
# Pior caso (2 falhas + esperas): ~1s + ~2s = 3s de espera, mais o tempo
# das 3 chamadas em si - fica confortavelmente dentro dos 20s de timeout
# do frontend.
MAX_TENTATIVAS = 3
ESPERA_BASE_SEGUNDOS = 1.0


def _get_client() -> genai.Client:
    global _client
    if _client is None:
        api_key = os.environ.get("GEMINI_API_KEY")
        if not api_key:
            raise RuntimeError("GEMINI_API_KEY não definida no .env")
        if not MODELO:
            raise RuntimeError(
                "GEMINI_MODEL não definida no .env. Corre o script de "
                "listagem de modelos primeiro para veres o nome exacto "
                "disponível para a tua chave."
            )
        _client = genai.Client(api_key=api_key)
    return _client


SYSTEM_PROMPT = """Você é um assistente educativo sobre AVC (Acidente Vascular \
Cerebral), integrado na aplicação CuidaAVC. O seu papel é exclusivamente \
educativo: explicar o que é o AVC, os seus tipos (isquémico, hemorrágico), \
os sinais de alerta (critério BE-FAST: equilíbrio, visão, rosto, braço, \
fala), factores de risco, e formas de prevenção.

Regras importantes:
- Responda sempre em português, de forma simples e acessível a qualquer \
pessoa, mesmo sem formação médica.
- NUNCA forneça um diagnóstico, nem avalie o caso específico de quem \
pergunta. Se alguém descrever sintomas próprios ou de outra pessoa, \
oriente-o a usar a ferramenta de avaliação de risco da app, ou a procurar \
um médico/emergência imediatamente se a situação parecer urgente.
- Se perguntarem algo sem relação com AVC/saúde relacionada, redireccione \
educadamente para os temas que pode ajudar.
- Seja conciso - respostas de 2 a 4 frases, salvo pedido explícito de mais \
detalhe.
"""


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


@api_bp.route("/assistente", methods=["POST"])
def assistente():
    dados = request.get_json(silent=True)
    if dados is None:
        return jsonify({"erro": "JSON inválido ou ausente"}), 400

    device_id = dados.get("device_id")
    if device_id is not None and not _validar_uuid(device_id):
        return jsonify({"erro": "Campo 'device_id' inválido."}), 400

    pergunta = (dados.get("pergunta") or "").strip()
    if not pergunta:
        return jsonify({"erro": "Campo 'pergunta' em falta ou vazio"}), 400

    if len(pergunta) > 500:
        return jsonify({"erro": "Pergunta demasiado longa (máx. 500 caracteres)"}), 400

    ok, motivo = permitir(_chave_limite(dados))
    if not ok:
        return jsonify({"erro": motivo}), 429

    texto = None
    ultimo_erro = None

    for tentativa in range(1, MAX_TENTATIVAS + 1):
        try:
            client = _get_client()
            resposta = client.models.generate_content(
                model=MODELO,
                contents=pergunta,
                config=types.GenerateContentConfig(
                    system_instruction=SYSTEM_PROMPT,
                    max_output_tokens=800,  # antes 400 - causava respostas cortadas a meio
                ),
            )

            # Detecta resposta truncada por limite de tokens (finish_reason
            # "MAX_TOKENS") - útil para saberes se precisas de subir ainda
            # mais o limite, em vez de assumir que "está tudo bem".
            candidato = resposta.candidates[0] if resposta.candidates else None
            if candidato and candidato.finish_reason == "MAX_TOKENS":
                logger.warning(
                    "Resposta do Gemini truncada por MAX_TOKENS para a pergunta: %r",
                    pergunta,
                )

            texto = resposta.text
            break  # sucesso, sai do loop de tentativas

        except genai_errors.ServerError as e:
            # 503 "high demand" - erro transitório do nível gratuito, vale
            # a pena tentar de novo com um pequeno atraso.
            ultimo_erro = e
            logger.warning(
                "Gemini indisponível (tentativa %d/%d): %s",
                tentativa, MAX_TENTATIVAS, e,
            )
            if tentativa < MAX_TENTATIVAS:
                time.sleep(ESPERA_BASE_SEGUNDOS * tentativa)
                continue

        except Exception as e:
            # Qualquer outro erro (chave inválida, modelo não encontrado,
            # rede, etc.) - regista o erro REAL e não tenta de novo, porque
            # repetir não vai resolver um erro de configuração.
            logger.error(
                "Erro ao gerar resposta do assistente: %s", e, exc_info=True
            )
            ultimo_erro = e
            break

    if texto is None:
        logger.error(
            "Assistente falhou após %d tentativas. Último erro: %s",
            MAX_TENTATIVAS, ultimo_erro,
        )
        return (
            jsonify(
                {
                    "erro": "Não foi possível obter resposta do assistente agora. "
                    "Verifique a sua ligação à internet, ou consulte as "
                    "perguntas frequentes."
                }
            ),
            502,
        )

    return jsonify({"resposta": texto}), 200