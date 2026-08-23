from flask import request, jsonify

from . import api_bp
from .mensagens import obter_mensagem, obter_numero_emergencia, DISCLAIMER_PADRAO
from database.db import get_connection
from database.queries import inserir_avaliacao, listar_historico, SYMPTOM_COLUMNS
from models_ml.predict import prever_risco
from models_ml.explain import (
    explicar_previsao,
    explicar_fast,
    sintomas_secundarios,
    gerar_narrativa,
)

CAMPOS_OBRIGATORIOS = (
    [
        "face_caida",
        "braco_fraco",
        "fala_alterada",
        "equilibrio_alterado",
        "visao_alterada",
        "age",
        "sexo",
    ]
    + SYMPTOM_COLUMNS
)

SEXOS_VALIDOS = {"masculino", "feminino", "prefiro_nao_dizer"}


def _validar_payload(dados: dict) -> str | None:
    faltando = [campo for campo in CAMPOS_OBRIGATORIOS if campo not in dados]
    if faltando:
        return f"Campos em falta: {', '.join(faltando)}"

    if not isinstance(dados["age"], int) or not (0 < dados["age"] < 130):
        return "Campo 'age' inválido — precisa ser um inteiro entre 1 e 129"

    if dados["sexo"] not in SEXOS_VALIDOS:
        return f"Campo 'sexo' inválido — use um de: {', '.join(SEXOS_VALIDOS)}"

    return None


@api_bp.route("/avaliar", methods=["POST"])
def avaliar():
    dados = request.get_json(silent=True)
    if dados is None:
        return jsonify({"erro": "JSON inválido ou ausente no corpo do pedido"}), 400

    erro = _validar_payload(dados)
    if erro:
        return jsonify({"erro": erro}), 400

    # --- Regra clínica BE-FAST: tem prioridade sobre o modelo de ML ---
    # Balance, Eyes, Face, Arm, Speech - aumenta deteccao de AVC de
    # circulacao posterior (FAST sozinho tem sensibilidade ~59%, BE-FAST ~98%)
    befast_positivo = (
        dados["face_caida"]
        or dados["braco_fraco"]
        or dados["fala_alterada"]
        or dados["equilibrio_alterado"]
        or dados["visao_alterada"]
    )

    sintomas_extra = sintomas_secundarios(dados)

    if befast_positivo:
        resultado_risco = "emergencia_fast"
        probabilidade = None
        fonte_alerta = "regra_fast"
        fatores_contribuintes = explicar_fast(dados)
    else:
        resultado_risco, probabilidade = prever_risco(dados)
        fonte_alerta = "modelo_ml"
        fatores_contribuintes = explicar_previsao(dados)

    narrativa = gerar_narrativa(resultado_risco, fatores_contribuintes, sintomas_extra)

    dados_para_gravar = {
        **dados,
        "resultado_risco": resultado_risco,
        "probabilidade": probabilidade,
        "fonte_alerta": fonte_alerta,
    }

    conn = get_connection()
    try:
        novo_id = inserir_avaliacao(conn, dados_para_gravar)
    finally:
        conn.close()

    return (
        jsonify(
            {
                "id": novo_id,
                "resultado_risco": resultado_risco,
                "probabilidade": probabilidade,
                "fonte_alerta": fonte_alerta,
                "mensagem": obter_mensagem(resultado_risco),
                "disclaimer": DISCLAIMER_PADRAO,
                "fatores_contribuintes": fatores_contribuintes,
                "sintomas_adicionais": sintomas_extra,
                "explicacao_narrativa": narrativa,
                "emergencia_contacto": obter_numero_emergencia(resultado_risco),
            }
        ),
        201,
    )


@api_bp.route("/historico", methods=["GET"])
def historico():
    limite = request.args.get("limite", default=50, type=int)

    conn = get_connection()
    try:
        registros = listar_historico(conn, limite=limite)
    finally:
        conn.close()

    for registro in registros:
        registro["mensagem"] = obter_mensagem(registro["resultado_risco"])

    return jsonify(registros), 200