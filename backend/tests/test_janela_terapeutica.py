from datetime import datetime, timedelta, timezone

import pytest

from triagem.janela_terapeutica import classificar

AGORA = datetime(2026, 11, 23, 12, 0, tzinfo=timezone.utc)


def _ha(minutos: int) -> str:
    return (AGORA - timedelta(minutes=minutos)).isoformat()


@pytest.mark.parametrize(
    "minutos,nivel,estado",
    [
        (0, 1, "critico"),
        (270, 1, "critico"),
        (271, 2, "trombectomia_ideal"),
        (360, 2, "trombectomia_ideal"),
        (361, 3, "janela_estendida"),
        (1440, 3, "janela_estendida"),
        (1441, 4, "suporte"),
        (10000, 4, "suporte"),
    ],
)
def test_fronteiras_exatas(minutos, nivel, estado):
    r = classificar("exato", inicio_iso=_ha(minutos), agora=AGORA)
    assert (r["nivel"], r["estado"]) == (nivel, estado)
    assert r["minutos_desde_inicio"] == minutos


def test_limiar_trombolise_e_inclusivo():
    assert classificar("exato", inicio_iso=_ha(270), agora=AGORA)["trombolise_possivel"] is True
    assert classificar("exato", inicio_iso=_ha(271), agora=AGORA)["trombolise_possivel"] is False


def test_wakeup_usa_ultima_vez_visto_bem():
    r = classificar("acordou_assim", ultima_vez_visto_bem_iso=_ha(120), agora=AGORA)
    assert r["estado"] == "critico"
    assert r["base_calculo"] == "ultima_vez_visto_bem"


def test_wakeup_dentro_de_4h30_permanece_elegivel_a_trombolise():
    r = classificar("acordou_assim", ultima_vez_visto_bem_iso=_ha(200), agora=AGORA)
    assert r["trombolise_possivel"] is True


def test_wakeup_sem_ultima_vez_visto_bem_nao_rebaixa():
    r = classificar("acordou_assim", agora=AGORA)
    assert r["estado"] == "indeterminado"
    assert r["nivel"] == 3
    assert r["prioridade"] == "alta"
    assert r["trombectomia_possivel"] is True


def test_desconhecido_sempre_indeterminado():
    r = classificar("desconhecido", agora=AGORA)
    assert r["estado"] == "indeterminado"
    assert r["minutos_desde_inicio"] is None


def test_inicio_no_futuro_vira_zero_com_aviso():
    r = classificar("exato", inicio_iso=_ha(-30), agora=AGORA)
    assert r["minutos_desde_inicio"] == 0
    assert r["aviso"] is not None


def test_tipo_invalido_levanta():
    with pytest.raises(ValueError):
        classificar("mais_ou_menos")


def test_exato_sem_inicio_levanta():
    with pytest.raises(ValueError):
        classificar("exato")
