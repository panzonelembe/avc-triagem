"""
Escore de risco basal: estratificação por fatores crônicos, fora do modelo.

Espelha a ficha clínica local. Nunca reduz o risco - apenas eleva o piso.
pes_hta não pontua aqui: alimenta o campo high_blood_pressure do modelo.

Todos os pesos são inteiros de propósito: a coluna é SMALLINT e o espelho em
TypeScript precisa somar exatamente igual.
"""

TETO_HABITOS = 4

PESOS = {
    "pes_avc_ait": 3,
    "pes_fibrilacao_atrial": 3,
    "pes_estenose_carotidea": 2,
    "pes_anemia_falciforme": 2,
    "pes_trombopatia": 2,
    "pes_cardiopatia_isquemica": 1,
    "pes_dislipidemia": 1,
    "pes_dm": 1,
    "pes_hiv": 1,
    "pes_vdrl": 1,
    "pes_estenose_renal": 1,
    "pes_uso_farmacos": 1,
    "fam_avc_ait": 1,
    "fam_malformacao_vascular": 1,
}

HABITOS = {
    "tabagismo": 1,
    "sedentarismo": 1,
    "excesso_sal": 1,
    "drogas": 1,
    "estresse": 1,
}

PESO_ALCOOL = {"alto": 2, "medio": 1, "baixo": 0}

ROTULOS = {
    "pes_avc_ait": "AVC ou AIT prévio",
    "pes_fibrilacao_atrial": "fibrilação atrial",
    "pes_estenose_carotidea": "estenose carotídea",
    "pes_anemia_falciforme": "anemia falciforme",
    "pes_trombopatia": "trombopatia",
    "pes_cardiopatia_isquemica": "cardiopatia isquêmica",
    "pes_dislipidemia": "dislipidemia",
    "pes_dm": "diabetes",
    "pes_hiv": "HIV",
    "pes_vdrl": "VDRL positivo",
    "pes_estenose_renal": "estenose renal",
    "pes_uso_farmacos": "uso de fármacos",
    "fam_avc_ait": "familiar de 1º grau com AVC/AIT",
    "fam_malformacao_vascular": "familiar com malformação vascular",
    "tabagismo": "tabagismo",
    "sedentarismo": "sedentarismo",
    "excesso_sal": "excesso de sal",
    "drogas": "uso de drogas",
    "estresse": "estresse",
}

ROTULOS_ALCOOL = {
    "alto": "álcool em excesso",
    "medio": "álcool moderado",
    "baixo": "álcool baixo",
}


def pontuar(historico: dict | None) -> tuple[int, list[str]]:
    """Devolve (pontos, fatores). O bloco de hábitos respeita TETO_HABITOS."""
    historico = historico or {}
    pontos = 0
    fatores = []

    for campo, peso in PESOS.items():
        if historico.get(campo) is True:
            pontos += peso
            fatores.append(ROTULOS[campo])

    habitos = 0
    for campo, peso in HABITOS.items():
        if historico.get(campo) is True:
            habitos += peso
            fatores.append(ROTULOS[campo])

    alcool = historico.get("alcool")
    peso_alcool = PESO_ALCOOL.get(alcool, 0)
    if peso_alcool:
        habitos += peso_alcool
        fatores.append(ROTULOS_ALCOOL[alcool])

    return pontos + min(habitos, TETO_HABITOS), fatores


def _contar_peso_2(historico: dict) -> int:
    return sum(1 for c, p in PESOS.items() if p >= 2 and historico.get(c) is True)


def piso(pontos: int, historico: dict | None) -> str | None:
    """Piso de risco. 'alto' tem precedência sobre 'moderado'. Nunca reduz."""
    historico = historico or {}
    if historico.get("pes_avc_ait") is True or pontos >= 12:
        return "alto"
    if (
        historico.get("pes_fibrilacao_atrial") is True
        or _contar_peso_2(historico) >= 2
        or pontos >= 7
    ):
        return "moderado"
    return None

