"""
Explica uma avaliação de forma completa: sinais críticos (BE-FAST) +
sintomas secundários presentes + narrativa em linguagem acessível a
qualquer pessoa, mas clinicamente precisa o suficiente para um médico.

Resolve um problema identificado: antes, quando o BE-FAST disparava, o
relatório ignorava os sintomas secundários - perdendo informação real
sobre a gravidade e o contexto do caso.
"""

import joblib
import pandas as pd
import shap

MODEL_PATH = "models_ml/modelo_final.pkl"

FEATURE_LABELS = {
    "age": "Idade",
    "chest_pain": "Dor no peito",
    "shortness_of_breath": "Falta de ar",
    "irregular_heartbeat": "Batimento cardíaco irregular",
    "fatigue_weakness": "Fadiga e fraqueza",
    "dizziness": "Tontura",
    "swelling_edema": "Inchaço (edema)",
    "pain_neck_jaw_shoulder_back": "Dor no pescoço/mandíbula/ombro/costas",
    "excessive_sweating": "Sudorese excessiva",
    "persistent_cough": "Tosse persistente",
    "nausea_vomiting": "Náusea/vómito",
    "high_blood_pressure": "Pressão arterial elevada",
    "chest_discomfort_activity": "Desconforto no peito durante actividade",
    "cold_hands_feet": "Mãos/pés frios",
    "snoring_sleep_apnea": "Ronco/apneia do sono",
    "anxiety_feeling_of_doom": "Ansiedade/sensação de perigo iminente",
}

# Sinais críticos BE-FAST, na ordem do mnemónico
SINAIS_BEFAST = {
    "equilibrio_alterado": "Equilíbrio alterado (Balance)",
    "visao_alterada": "Visão alterada (Eyes)",
    "face_caida": "Rosto caído/assimétrico (Face)",
    "braco_fraco": "Braço fraco (Arm)",
    "fala_alterada": "Fala alterada (Speech)",
}

_bundle = None
_explainer = None


def _carregar():
    global _bundle, _explainer
    if _bundle is None:
        _bundle = joblib.load(MODEL_PATH)
        _explainer = shap.TreeExplainer(_bundle["model"])
    return _bundle, _explainer


def _sintomas_secundarios_presentes(dados: dict) -> list[str]:
    """Sintomas (fora do BE-FAST) que a pessoa marcou como presentes, sejam
    ou não usados na decisão final - para o relatório contar a história toda."""
    presentes = []
    for campo, label in FEATURE_LABELS.items():
        if campo == "age":
            continue
        if dados.get(campo):
            presentes.append(label)
    return presentes


def _shap_contribuicoes(dados: dict) -> list[tuple[str, float]]:
    bundle, explainer = _carregar()
    feature_columns = bundle["feature_columns"]
    preprocessor = bundle["preprocessor"]

    linha = pd.DataFrame([{c: dados[c] for c in feature_columns}])
    linha_transformada = preprocessor.transform(linha)

    shap_values = explainer.shap_values(linha_transformada)
    valores = shap_values[0]

    colunas_transformadas = ["age"] + [c for c in feature_columns if c != "age"]
    return list(zip(colunas_transformadas, valores))


def explicar_previsao(dados: dict, top_n: int = 3) -> list[str]:
    """Top factores (SHAP) que mais empurraram para risco mais alto - usado
    quando a decisão vem do modelo de ML (BE-FAST negativo)."""
    contribuicoes = _shap_contribuicoes(dados)
    positivas = [c for c in contribuicoes if c[1] > 0]
    positivas.sort(key=lambda x: abs(x[1]), reverse=True)

    return [FEATURE_LABELS.get(nome, nome) for nome, _ in positivas[:top_n]]


def contribuicoes_com_direcao(dados: dict) -> dict[str, str]:
    """Mapeia cada rótulo de feature para 'acima' ou 'abaixo' conforme o sinal SHAP."""
    contribuicoes = _shap_contribuicoes(dados)
    return {
        FEATURE_LABELS.get(nome, nome): ("acima" if float(val) > 0 else "abaixo")
        for nome, val in contribuicoes
    }


def explicar_fast(dados: dict) -> list[str]:
    """Sinais BE-FAST que estavam presentes neste caso."""
    return [label for campo, label in SINAIS_BEFAST.items() if dados.get(campo)]


def sintomas_secundarios(dados: dict) -> list[str]:
    return _sintomas_secundarios_presentes(dados)


def gerar_narrativa(
    resultado_risco: str,
    fatores_criticos: list[str],
    sintomas_adicionais: list[str],
) -> str:
    """
    Gera um parágrafo explicativo, em linguagem simples mas clinicamente
    precisa, adequado tanto a um leigo como a um profissional de saúde.
    """
    if resultado_risco == "emergencia_fast":
        sinais_txt = ", ".join(fatores_criticos)
        base = (
            f"Este resultado foi classificado como EMERGÊNCIA porque foram "
            f"identificados os seguintes sinais de alerta reconhecidos "
            f"clinicamente (critério BE-FAST): {sinais_txt}. A presença de "
            f"qualquer um destes sinais é, por si só, suficiente para "
            f"accionar uma resposta de emergência, independentemente de "
            f"quaisquer outros sintomas."
        )
        if sintomas_adicionais:
            extra_txt = ", ".join(sintomas_adicionais)
            base += (
                f" Foram também reportados os seguintes sintomas adicionais, "
                f"que reforçam o contexto clínico do caso, ainda que não "
                f"tenham influenciado a classificação: {extra_txt}."
            )
        return base

    if not sintomas_adicionais:
        return (
            "Não foram identificados sinais de emergência nem sintomas "
            "significativos nesta avaliação, o que é consistente com a "
            "classificação de risco baixo."
        )

    sintomas_txt = ", ".join(sintomas_adicionais)
    return (
        f"Este resultado foi calculado por um modelo de Inteligência "
        f"Artificial, com base na combinação dos sintomas reportados: "
        f"{sintomas_txt}. Nenhum sintoma isolado determina o resultado — "
        f"o sistema pondera o conjunto de sinais e a idade para estimar o "
        f"nível de risco."
    )