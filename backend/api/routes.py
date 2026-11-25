import hashlib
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
)
from triagem.janela_terapeutica import classificar, TIPOS_VALIDOS
from triagem.sinais_alarme import alarme_positivo, explicar_alarme
from triagem.historico import pontuar, piso
from triagem.conduta import aplicar_piso, montar_tags, aviso_terapeutico

CAMPOS_BEFAST = (
    "equilibrio_alterado", "visao_alterada", "face_caida",
    "braco_fraco", "fala_alterada",
)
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


def _validar(dados: dict) -> str | None:
    if dados.get("modo") not in MODOS_VALIDOS:
        return "Campo 'modo' inválido — use 'rapida' ou 'completa'."

    befast = dados.get("befast")
    if not isinstance(befast, dict):
        return "Campo 'befast' ausente ou inválido."
    faltando = [c for c in CAMPOS_BEFAST if c not in befast]
    if faltando:
        return f"Campos BE-FAST em falta: {', '.join(faltando)}"
    for campo in CAMPOS_BEFAST:
        if not isinstance(befast[campo], bool):
            return f"Campo BE-FAST '{campo}' precisa ser booleano."

    tempo = dados.get("tempo_inicio")
    if not isinstance(tempo, dict) or tempo.get("tipo") not in TIPOS_VALIDOS:
        return "Campo 'tempo_inicio' ausente ou com 'tipo' inválido."

    age = dados.get("age")
    if not isinstance(age, int) or isinstance(age, bool) or not (0 < age < 130):
        return "Campo 'age' inválido — inteiro entre 1 e 129."

    if dados.get("sexo") not in SEXOS_VALIDOS:
        return f"Campo 'sexo' inválido — use um de: {', '.join(SEXOS_VALIDOS)}."

    alcool = dados.get("alcool")
    if alcool is not None and alcool not in ALCOOL_VALIDO:
        return "Campo 'alcool' inválido — use 'baixo', 'medio' ou 'alto'."

    alarme = alarme_positivo(dados)
    befast_positivo = any(befast[c] for c in CAMPOS_BEFAST)

    if not alarme and not befast_positivo:
        if dados.get("modo") != "completa":
            return "Triagem sem alarme e com BE-FAST negativo exige modo 'completa'."
        sintomas = dados.get("sintomas")
        if not isinstance(sintomas, dict):
            return "Campo 'sintomas' ausente ou inválido."
        faltando = [c for c in SYMPTOM_COLUMNS if c not in sintomas]
        if faltando:
            return f"Sintomas em falta: {', '.join(faltando)}"
        for campo in SYMPTOM_COLUMNS:
            if not isinstance(sintomas[campo], bool):
                return f"Sintoma '{campo}' precisa ser booleano."

    return None


@api_bp.route("/avaliar", methods=["POST"])
def avaliar():
    dados = request.get_json(silent=True)
    if dados is None:
        return jsonify({"erro": "JSON inválido ou ausente no corpo do pedido"}), 400

    erro = _validar(dados)
    if erro:
        return jsonify({"erro": erro}), 400

    befast = dados["befast"]
    historico = dados.get("historico") or {}
    anticoagulante = dados.get("anticoagulante") is True
    sangramento_ativo = dados.get("sangramento_ativo") is True

    # Precedência: alarme -> BE-FAST -> modelo. Alarme nunca consulta o modelo.
    alarme = alarme_positivo(dados)
    befast_positivo = any(befast[c] for c in CAMPOS_BEFAST)

    if alarme or befast_positivo:
        resultado = "emergencia_fast"
        probabilidade = None
        fonte = "regra_alarme" if alarme else "regra_fast"
        fatores = explicar_alarme(dados) if alarme else explicar_fast(befast)
        versao_modelo = None
    else:
        try:
            resultado, probabilidade = prever_risco({**dados["sintomas"], "age": dados["age"]})
        except ModeloIndisponivel:
            return jsonify({"erro": "Modelo de predição indisponível no momento."}), 503
        fonte = "modelo_ml"
        fatores = explicar_previsao({**dados["sintomas"], "age": dados["age"]})
        versao_modelo = _versao_modelo()

    pontos, fatores_basal = pontuar(historico)
    piso_calculado = piso(pontos, historico)
    resultado = aplicar_piso(resultado, piso_calculado)

    janela = classificar(
        dados["tempo_inicio"]["tipo"],
        inicio_iso=dados["tempo_inicio"].get("inicio_iso"),
        ultima_vez_visto_bem_iso=dados["tempo_inicio"].get("ultima_vez_visto_bem_iso"),
    )

    registro = {
        **dados,
        "age": dados["age"],
        "resultado_risco": resultado,
        "probabilidade": probabilidade,
        "fonte_alerta": fonte,
        "risco_basal_pontos": pontos,
        "versao_modelo": versao_modelo,
    }

    try:
        with conexao() as conn:
            novo_id = inserir_avaliacao(conn, registro)
    except BancoIndisponivel:
        novo_id = None

    corpo = {
        "id": novo_id,
        "resultado_risco": resultado,
        "probabilidade": probabilidade,
        "fonte_alerta": fonte,
        "mensagem": obter_mensagem(resultado),
        "disclaimer": DISCLAIMER_PADRAO,
        "fatores_contribuintes": fatores,
        "sintomas_adicionais": sintomas_secundarios(dados.get("sintomas") or {}),
        "explicacao_narrativa": None,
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
        },
        "tags": montar_tags(alarme, anticoagulante, sangramento_ativo),
        "aviso_terapeutico": aviso_terapeutico(anticoagulante, sangramento_ativo),
    }

    return jsonify(corpo), (201 if novo_id is not None else 503)


@api_bp.route("/historico", methods=["GET"])
def historico():
    limite = request.args.get("limite", default=50, type=int)

    try:
        with conexao() as conn:
            registros = listar_historico(conn, limite=limite)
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
