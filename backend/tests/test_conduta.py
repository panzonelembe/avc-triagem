from triagem.conduta import aplicar_piso, montar_tags, aviso_terapeutico


def test_aplicar_piso_nunca_reduz():
    assert aplicar_piso("baixo", None) == "baixo"
    assert aplicar_piso("baixo", "moderado") == "moderado"
    assert aplicar_piso("baixo", "alto") == "alto"
    assert aplicar_piso("moderado", "alto") == "alto"

    # Nunca reduz
    assert aplicar_piso("alto", "moderado") == "alto"
    assert aplicar_piso("emergencia_fast", "alto") == "emergencia_fast"
    assert aplicar_piso("emergencia_fast", "moderado") == "emergencia_fast"


def test_montar_tags_corretas():
    assert montar_tags(False, False, False) == []
    assert montar_tags(True, False, False) == ["suspeita_hemorragica"]
    assert montar_tags(False, True, False) == ["anticoagulacao"]
    assert montar_tags(False, False, True) == ["sangramento_ativo"]
    assert montar_tags(True, True, True) == [
        "suspeita_hemorragica",
        "anticoagulacao",
        "sangramento_ativo",
    ]


def test_aviso_terapeutico_com_e_sem_anticoagulante_sangramento():
    assert aviso_terapeutico(False, False) is None
    assert "provavelmente está contraindicada" in aviso_terapeutico(True, True)
    assert "Sangramento ativo" in aviso_terapeutico(False, True)
    assert "Uso de anticoagulante" in aviso_terapeutico(True, False)

