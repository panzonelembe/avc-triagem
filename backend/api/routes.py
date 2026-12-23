import hashlib
import uuid
from flask import request, jsonify

from . import api_bp
from .mensagens import obter_mensagem, obter_numero_emergencia, DISCLAIMER_PADRAO
from database.db import conexao, BancoIndisponivel
from database.queries import inserir_avaliacao, listar_historico, SYMPTOM_COLUMNS
from models_ml.predict import prever_risco, ModeloIndisponivel, MODEL_PATH
from models_ml.explain import (
    explicar_previsao,
    explicar_fast,
    sintomas_secundarios,
    contribuicoes_com_direcao,
)
from triagem.janela_terapeutica import classificar, TIPOS_VALIDOS
from triagem.sinais_alarme import CAMPOS_ALARME, alarme_positivo, explicar_alarme, nota_hemorragica
from triagem.historico import pontuar, piso
from triagem.conduta import (
    aplicar_piso,
    montar_tags,
    aviso_terapeutico,
    ajustar_mensagem,
    aviso_pediatrico,
)
from triagem.narrativa import narrativa

CAMPOS_BEFAST = (
    "equilibrio_alterado", "visao_alterada", "face_caida",
    "braco_fraco", "fala_alterada",
)
CAMPOS_BOOL_CONTEXTO = ("anticoagulante", "sangramento_ativo")
SINTOMAS_OBRIGATORIOS = tuple(c for c in SYMPTOM_COLUMNS if c != "high_blood_pressure")
SEXOS_VALIDOS = {"masculino", "feminino", "prefiro_nao_dizer"}
ALCOOL_VALIDO = {"baixo", "medio", "alto"}
MODOS_VALIDOS = {"rapida", "completa"}

_VERSAO_MODELO_CACHE: str | None = None


def _versao_modelo() -> str | None:
    global _VERSAO_MODELO_CACHE
    if _VERSAO_MODELO_CACHE is None:
        try:
            with open(MODEL_PATH, "rb") as f:
                _VERSAO_MODELO_CACHE = hashlib.sha256(f.read()).hexdigest()[:40]
        except OSError:
            return None
    return _VERSAO_MODELO_CACHE


def _validar_uuid_v4(valor) -> bool:
    if not isinstance(valor, str):
        return False
    try:
        u = uuid.UUID(valor)
    except ValueError:
        return False
    return u.version == 4


def _validar(dados: dict) -> str | None:
    if not _validar_uuid_v4(dados.get("device_id")):
        return "Campo 'device_id' ausente ou inválido."

    if "historico" in dados and dados["historico"] is not None and not isinstance(dados["historico"], dict):
        return "Campo 'historico' inválido."

    historico_dict = dados.get("historico") or {}
    for campo_texto in ("historico_outros", "farmacos_quais", "drogas_quais"):
        val_topo = dados.get(campo_texto)
        if val_topo is not None and not isinstance(val_topo, str):
            return f"Campo '{campo_texto}' precisa ser texto."
        val_hist = historico_dict.get(campo_texto)
        if val_hist is not None and not isinstance(val_hist, str):
            return f"Campo '{campo_texto}' precisa ser texto."

    for campo_bool in ("anticoagulante", "sangramento_ativo"):
        if campo_bool in dados and dados[campo_bool] is not None and not isinstance(dados[campo_bool], bool):
            return f"Campo '{campo_bool}' precisa ser booleano."

    for campo_alarme in ("cefaleia_subita_intensa", "perda_consciencia", "convulsao"):
        if campo_alarme in dados and dados[campo_alarme] is not None and not isinstance(dados[campo_alarme], bool):
            return f"Campo '{campo_alarme}' precisa ser booleano."

    if dados.get("modo") not in MODOS_VALIDOS:
        return "Campo 'modo' inválido — use 'rapida' ou 'completa'."

    befast = dados.get("befast")
    if not isinstance(befast, dict):
        return "Campo 'befast' ausente ou inválido."
    for campo in CAMPOS_BEFAST:
        valor = befast.get(campo)
        if valor is not None and not isinstance(valor, bool):
            return f"Campo BE-FAST '{campo}' precisa ser booleano."

    alarme = alarme_positivo(dados)
    befast_positivo = any(befast.get(c) is True for c in CAMPOS_BEFAST)
    # Emergência rápida: basta um "Sim". Sinais não respondidos contam como
    # "Não" e o contexto (hora, idade, sexo) é opcional para não atrasar o socorro.
    emergencia = alarme or befast_positivo

    if not emergencia:
        faltando = [c for c in CAMPOS_BEFAST if not isinstance(befast.get(c), bool)]
        if faltando:
            return f"Campos BE-FAST em falta: {', '.join(faltando)}"

    tempo = dados.get("tempo_inicio")
    if not (emergencia and tempo is None):
        if not isinstance(tempo, dict) or tempo.get("tipo") not in TIPOS_VALIDOS:
            return "Campo 'tempo_inicio' ausente ou com 'tipo' inválido."

    age = dados.get("age")
    if not (emergencia and age is None):
        if not isinstance(age, int) or isinstance(age, bool) or not (0 < age < 130):
            return "Campo 'age' inválido — inteiro entre 1 e 129."

    sexo = dados.get("sexo")
    if not (emergencia and sexo is None) and sexo not in SEXOS_VALIDOS:
        return f"Campo 'sexo' inválido — use um de: {', '.join(SEXOS_VALIDOS)}."

    alcool = dados.get("alcool")
    if alcool is not None and alcool not in ALCOOL_VALIDO:
        return "Campo 'alcool' inválido — use 'baixo', 'medio' ou 'alto'."

    if not emergencia:
        if dados.get("modo") != "completa":
            return "Triagem sem alarme e com BE-FAST negativo exige modo 'completa'."
        sintomas = dados.get("sintomas")
        if not isinstance(sintomas, dict):
            return "Campo 'sintomas' ausente ou inválido."
        faltando = [c for c in SINTOMAS_OBRIGATORIOS if c not in sintomas]
        if faltando:
            return f"Sintomas em falta: {', '.join(faltando)}"
        for campo in SINTOMAS_OBRIGATORIOS:
            if not isinstance(sintomas[campo], bool):
                return f"Sintoma '{campo}' precisa ser booleano."
        if "high_blood_pressure" in sintomas and not isinstance(sintomas["high_blood_pressure"], bool):
            return "Sintoma 'high_blood_pressure' precisa ser booleano."

    return None


@api_bp.route("/avaliar", methods=["POST"])
def avaliar():
    dados = request.get_json(silent=True)
    if dados is None:
        return jsonify({"erro": "JSON inválido ou ausente no corpo do pedido"}), 400

    erro = _validar(dados)
    if erro:
        return jsonify({"erro": erro}), 400

    # Normaliza o que pode chegar em branco na emergência rápida: sinal ou
    # contexto não respondido (null/ausente) conta como "Não". As colunas
    # booleanas da BD são NOT NULL.
    befast = {c: dados["befast"].get(c) is True for c in CAMPOS_BEFAST}
    dados = {
        **dados,
        "befast": befast,
        **{c: dados.get(c) is True for c in (*CAMPOS_BOOL_CONTEXTO, *CAMPOS_ALARME)},
    }
    tempo_informado = dados.get("tempo_inicio")
    tempo = tempo_informado or {"tipo": "desconhecido"}
    historico = dados.get("historico") or {}
    anticoagulante = dados.get("anticoagulante") is True
    sangramento_ativo = dados.get("sangramento_ativo") is True

    # Precedência: alarme -> BE-FAST -> modelo. Alarme nunca consulta o modelo.
    alarme = alarme_positivo(dados)
    befast_positivo = any(befast[c] for c in CAMPOS_BEFAST)

    entrada_modelo = None
    direcoes = None
    if alarme or befast_positivo:
        resultado = "emergencia_fast"
        probabilidade = None
        fonte = "regra_alarme" if alarme else "regra_fast"
        fatores = explicar_alarme(dados) if alarme else explicar_fast(befast)
        versao_modelo = None
    else:
        entrada_modelo = {
            **dados["sintomas"],
            "age": dados["age"],
            "high_blood_pressure": (
                historico["pes_hta"]
                if "pes_hta" in historico
                else dados["sintomas"].get("high_blood_pressure", False)
            ),
        }
        try:
            resultado, probabilidade = prever_risco(entrada_modelo)
        except ModeloIndisponivel:
            return jsonify({"erro": "Modelo de predição indisponível no momento."}), 503
        fonte = "modelo_ml"
        fatores = explicar_previsao(entrada_modelo)
        direcoes = contribuicoes_com_direcao(entrada_modelo)
        versao_modelo = _versao_modelo()

    pontos, fatores_basal = pontuar(historico)
    piso_calculado = piso(pontos, historico)
    resultado = aplicar_piso(resultado, piso_calculado)

    try:
        janela = classificar(
            tempo["tipo"],
            inicio_iso=tempo.get("inicio_iso"),
            ultima_vez_visto_bem_iso=tempo.get("ultima_vez_visto_bem_iso"),
        )
    except ValueError:
        return jsonify({"erro": "Campo 'tempo_inicio' com data inválida."}), 400

    registro = {
        **dados,
        "device_id": dados["device_id"],
        "resultado_risco": resultado,
        "probabilidade": probabilidade,
        "fonte_alerta": fonte,
        "risco_basal_pontos": pontos,
        "versao_modelo": versao_modelo,
        # Hora não informada fica NULL (não "desconhecido"), para distinguir no registo.
        "tempo_inicio_tipo": tempo_informado["tipo"] if tempo_informado else None,
        "inicio_em": tempo.get("inicio_iso"),
        "ultima_vez_visto_bem_em": tempo.get("ultima_vez_visto_bem_iso"),
        "janela_estado": janela["estado"],
        "janela_minutos": janela["minutos_desde_inicio"],
    }
    if entrada_modelo is not None:
        registro["high_blood_pressure"] = entrada_modelo["high_blood_pressure"]

    try:
        with conexao() as conn:
            novo_id = inserir_avaliacao(conn, registro)
    except BancoIndisponivel:
        novo_id = None

    sintomas_extra = sintomas_secundarios(dados.get("sintomas") or {})
    narrativa_texto = narrativa(
        fonte,
        resultado,
        fatores,
        direcoes,
        probabilidade,
        janela,
        fatores_basal,
        pontos,
    )

    corpo = {
        "id": novo_id,
        "resultado_risco": resultado,
        "probabilidade": probabilidade,
        "fonte_alerta": fonte,
        "mensagem": ajustar_mensagem(obter_mensagem(resultado), janela["estado"]),
        "disclaimer": DISCLAIMER_PADRAO,
        "fatores_contribuintes": fatores,
        "sintomas_adicionais": sintomas_extra,
        "explicacao_narrativa": narrativa_texto,
        "emergencia_contacto": obter_numero_emergencia(resultado),
        "janela_terapeutica": janela,
        "risco_basal": {
            "pontos": pontos,
            "fatores": fatores_basal,
            "piso_aplicado": piso_calculado,
        },
        "sinais_alarme": {
            "positivo": alarme,
            "presentes": explicar_alarme(dados) if alarme else [],
            "nota": nota_hemorragica(dados),
        },
        "tags": montar_tags(
            dados.get("cefaleia_subita_intensa") is True,
            anticoagulante,
            sangramento_ativo,
            janela["estado"],
            dados.get("age"),
        ),
        "aviso_terapeutico": aviso_terapeutico(anticoagulante, sangramento_ativo),
        "aviso_pediatrico": aviso_pediatrico(dados.get("age")),
    }

    return jsonify(corpo), (201 if novo_id is not None else 503)


@api_bp.route("/historico", methods=["GET"])
def historico():
    device_id = request.args.get("device_id")
    if not _validar_uuid_v4(device_id):
        return jsonify({"erro": "Campo 'device_id' ausente ou inválido."}), 400

    limite = request.args.get("limite", default=50, type=int)
    if limite is None or limite < 1:
        limite = 50
    elif limite > 200:
        limite = 200

    try:
        with conexao() as conn:
            registros = listar_historico(conn, device_id=device_id, limite=limite)
    except BancoIndisponivel as e:
        return (
            jsonify(
                {"erro": f"Banco de dados indisponível no momento. Detalhes: {e}"}
            ),
            503,
        )

    for registro in registros:
        registro["mensagem"] = obter_mensagem(registro["resultado_risco"])

    return jsonify(registros), 200
