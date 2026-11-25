from triagem.historico import pontuar, piso


def test_historico_vazio_retorna_zero_e_sem_piso():
    pontos, fatores = pontuar(None)
    assert pontos == 0
    assert fatores == []
    assert piso(pontos, None) is None

    pontos2, fatores2 = pontuar({})
    assert pontos2 == 0
    assert fatores2 == []
    assert piso(pontos2, {}) is None


def test_pes_avc_ait_pontua_3_e_piso_alto():
    hist = {"pes_avc_ait": True}
    pontos, fatores = pontuar(hist)
    assert pontos == 3
    assert "AVC ou AIT prévio" in fatores
    assert piso(pontos, hist) == "alto"


def test_alcool_pesos_alto_medio_baixo():
    assert pontuar({"alcool": "alto"})[0] == 2
    assert pontuar({"alcool": "medio"})[0] == 1
    assert pontuar({"alcool": "baixo"})[0] == 0
    assert pontuar({"alcool": None})[0] == 0


def test_pes_hta_nao_pontua():
    pontos, fatores = pontuar({"pes_hta": True})
    assert pontos == 0
    assert fatores == []


def test_habitos_travados_em_teto_4():
    # 5 hábitos (5 pts) + álcool alto (2 pts) = 7 bruto, mas limitado a 4
    hist = {
        "tabagismo": True,
        "sedentarismo": True,
        "excesso_sal": True,
        "drogas": True,
        "estresse": True,
        "alcool": "alto",
    }
    pontos, fatores = pontuar(hist)
    assert pontos == 4
    assert len(fatores) == 6


def test_regras_de_piso():
    # 12 pontos -> alto
    assert piso(12, {}) == "alto"
    assert piso(13, {}) == "alto"

    # 7 pontos -> moderado
    assert piso(7, {}) == "moderado"
    assert piso(11, {}) == "moderado"

    # 6 pontos -> None
    assert piso(6, {}) is None

    # fibrilacao atrial -> moderado mesmo com poucos pontos
    assert piso(3, {"pes_fibrilacao_atrial": True}) == "moderado"

    # dois pesos >= 2 -> moderado
    hist_dois_2 = {"pes_estenose_carotidea": True, "pes_anemia_falciforme": True}
    assert piso(4, hist_dois_2) == "moderado"

    # alto tem precedência sobre moderado
    hist_ambos = {"pes_avc_ait": True, "pes_fibrilacao_atrial": True}
    assert piso(6, hist_ambos) == "alto"

