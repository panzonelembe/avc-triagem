from triagem.conduta import (
    aplicar_piso,
    montar_tags,
    aviso_terapeutico,
    ajustar_mensagem,
    aviso_pediatrico,
)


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


def test_montar_tags_inclui_fora_da_janela_em_suporte():
    assert montar_tags(False, False, False, "suporte") == ["fora_da_janela"]
    assert montar_tags(False, False, False, "critico") == []


def test_ajustar_mensagem():
    msg_fast = "Emergência detectada. Cada minuto conta."
    ajustada = ajustar_mensagem(msg_fast, "suporte")
    assert "Cada minuto conta." not in ajustada
    assert "janela de reperfusão fechou" in ajustada

    assert ajustar_mensagem(msg_fast, "critico") == msg_fast

    msg_sem_frase = "Risco moderado identificado."
    assert ajustar_mensagem(msg_sem_frase, "suporte") == msg_sem_frase


def test_tag_e_aviso_pediatrico():
    assert montar_tags(False, False, False, age=15) == ["pediatrico"]
    assert montar_tags(False, False, False, age=16) == []
    assert montar_tags(False, False, False, age=None) == []
    assert aviso_pediatrico(16) is None
    assert aviso_pediatrico(None) is None
    aviso = aviso_pediatrico(12)
    assert aviso is not None and "Idade pediátrica" in aviso

