from triagem.sinais_alarme import (
    CAMPOS_ALARME,
    NOTA_HEMORRAGICA,
    alarme_positivo,
    explicar_alarme,
    nota_hemorragica,
)


def test_alarme_verdadeiro_com_cada_campo():
    for campo in CAMPOS_ALARME:
        assert alarme_positivo({campo: True}) is True


def test_alarme_falso_quando_todos_falsos_ou_ausentes():
    assert alarme_positivo({}) is False
    assert alarme_positivo({c: False for c in CAMPOS_ALARME}) is False
    assert alarme_positivo({"cefaleia_subita_intensa": "sim"}) is False


def test_explicar_alarme_devolve_so_rotulos():
    explicacao = explicar_alarme({"cefaleia_subita_intensa": True})
    assert explicacao == ["cefaleia súbita e intensa"]
    assert NOTA_HEMORRAGICA not in explicacao

    explicacao_conv = explicar_alarme({"convulsao": True})
    assert explicacao_conv == ["convulsão"]
    assert NOTA_HEMORRAGICA not in explicacao_conv


def test_nota_hemorragica():
    assert nota_hemorragica({"cefaleia_subita_intensa": True}) == NOTA_HEMORRAGICA
    assert nota_hemorragica({"convulsao": True}) is None
    assert nota_hemorragica({}) is None

