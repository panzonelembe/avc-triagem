"""
Paridade da conduta completa online (POST /api/avaliar) vs offline
(frontend/lib/prever-local.ts), caso a caso.

test_paridade_offline.py só compara as probabilidades do modelo. Aqui corre o
prever-local.ts real em Node (tests/offline_harness.mjs) e compara o resultado
que o utilizador vê: nível, motor, número de emergência, janela, etiquetas,
avisos, risco basal e narrativa.
"""

import json
import shutil
import subprocess
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import MagicMock, patch

import pytest

from app import create_app
from database.queries import SYMPTOM_COLUMNS
from models_ml.predict import modelo_disponivel

REPO_ROOT = Path(__file__).resolve().parents[2]
FRONTEND_DIR = REPO_ROOT / "frontend"
HARNESS = Path(__file__).with_name("offline_harness.mjs")

pytestmark = pytest.mark.skipif(
    not (
        shutil.which("node")
        and (FRONTEND_DIR / "node_modules" / "typescript").is_dir()
        and modelo_disponivel()
    ),
    reason="Requer 'node' no PATH, frontend/node_modules/typescript e o modelo carregado",
)

DEVICE_ID = "11111111-1111-4111-8111-111111111111"
BEFAST = ("equilibrio_alterado", "visao_alterada", "face_caida", "braco_fraco", "fala_alterada")
SINTOMAS = tuple(c for c in SYMPTOM_COLUMNS if c != "high_blood_pressure")


def _iso_ha(horas: float) -> str:
    momento = datetime.now(timezone.utc).replace(microsecond=0) - timedelta(hours=horas)
    return momento.isoformat()


def _rapida(**over):
    base = {
        "modo": "rapida",
        "device_id": DEVICE_ID,
        "befast": {c: False for c in BEFAST},
        "tempo_inicio": {"tipo": "desconhecido", "inicio_iso": None, "ultima_vez_visto_bem_iso": None},
        "age": 60,
        "sexo": "feminino",
        "anticoagulante": False,
        "sangramento_ativo": False,
        "cefaleia_subita_intensa": False,
        "perda_consciencia": False,
        "convulsao": False,
    }
    base.update(over)
    return base


def _completa(sintomas=(), historico=None, **over):
    return _rapida(
        modo="completa",
        sintomas={s: s in sintomas for s in SINTOMAS},
        historico=historico or {"alcool": "baixo"},
        **over,
    )


CASOS = {
    # Pedido explícito: triagem rápida com 1 "Sim" e todo o resto em branco/nulo.
    "rapida_um_sinal_restantes_nulos": {
        "modo": "rapida",
        "device_id": DEVICE_ID,
        "befast": {c: (True if c == "face_caida" else None) for c in BEFAST},
        "tempo_inicio": None,
        "age": None,
        "sexo": None,
        "anticoagulante": None,
        "sangramento_ativo": None,
        "cefaleia_subita_intensa": None,
        "perda_consciencia": None,
        "convulsao": None,
    },
    "rapida_so_convulsao": _rapida(convulsao=True),
    "rapida_cefaleia_anticoagulante_sangramento": _rapida(
        cefaleia_subita_intensa=True, anticoagulante=True, sangramento_ativo=True
    ),
    "rapida_braco_pediatrico_ha_30h": _rapida(
        befast={**{c: False for c in BEFAST}, "braco_fraco": True},
        age=12,
        tempo_inicio={"tipo": "exato", "inicio_iso": _iso_ha(30), "ultima_vez_visto_bem_iso": None},
    ),
    "completa_baixo_inicio_ha_1h": _completa(
        age=30,
        tempo_inicio={"tipo": "exato", "inicio_iso": _iso_ha(1), "ultima_vez_visto_bem_iso": None},
    ),
    "completa_sintomas_hta_e_piso_alto": _completa(
        sintomas=("dizziness", "fatigue_weakness", "chest_pain"),
        historico={"pes_hta": True, "pes_avc_ait": True, "tabagismo": True, "alcool": "alto"},
        age=70,
    ),
    "completa_fibrilacao_atrial_moderado": _completa(
        historico={"pes_fibrilacao_atrial": True, "alcool": "baixo"}, age=30
    ),
}

CAMPOS_JANELA = (
    "estado", "base_calculo", "prioridade", "trombolise_possivel",
    "trombectomia_possivel", "mensagem", "aviso",
)


@pytest.fixture(scope="module")
def resultados_offline(tmp_path_factory):
    out_dir = tmp_path_factory.mktemp("offline")
    nomes = list(CASOS)
    proc = subprocess.run(
        ["node", str(HARNESS), str(FRONTEND_DIR), str(out_dir)],
        input=json.dumps([CASOS[n] for n in nomes]),
        capture_output=True,
        text=True,
        timeout=120,
    )
    assert proc.returncode == 0, proc.stderr
    return dict(zip(nomes, json.loads(proc.stdout)))


@pytest.fixture(scope="module")
def client():
    app = create_app()
    app.config["TESTING"] = True
    with app.test_client() as c:
        yield c


def _online(client, payload):
    conn_cm = MagicMock()
    conn_cm.__enter__.return_value = MagicMock()
    conn_cm.__exit__.return_value = None
    with patch("api.routes.conexao", return_value=conn_cm), patch(
        "api.routes.inserir_avaliacao", return_value=1
    ):
        res = client.post("/api/avaliar", json=payload)
    assert res.status_code == 201, res.get_json()
    return res.get_json()


@pytest.mark.parametrize("nome", list(CASOS))
def test_paridade_conduta_online_offline(nome, client, resultados_offline):
    on = _online(client, CASOS[nome])
    off = resultados_offline[nome]

    for campo in (
        "resultado_risco", "fonte_alerta", "mensagem", "emergencia_contacto",
        "tags", "aviso_terapeutico", "aviso_pediatrico", "sinais_alarme", "risco_basal",
    ):
        assert on[campo] == off[campo], f"{nome}: '{campo}' diverge\n online={on[campo]}\noffline={off[campo]}"

    for campo in CAMPOS_JANELA:
        assert on["janela_terapeutica"][campo] == off["janela_terapeutica"][campo], f"{nome}: janela.{campo}"

    if on["probabilidade"] is None:
        assert off["probabilidade"] is None
    else:
        assert abs(on["probabilidade"] - off["probabilidade"]) <= 1e-4, nome

    if on["fonte_alerta"] != "modelo_ml":
        # Regras: fatores e narrativa têm de ser idênticos. No modelo, o
        # online junta SHAP (indisponível offline), por isso só a frase da
        # janela é comparada abaixo.
        assert on["fatores_contribuintes"] == off["fatores_contribuintes"], nome
        assert on["explicacao_narrativa"] == off["explicacao_narrativa"], nome

    frase_janela = lambda t: t.split("Quanto à janela:", 1)[1].split(".", 1)[0]  # noqa: E731
    assert frase_janela(on["explicacao_narrativa"]) == frase_janela(off["explicacao_narrativa"]), nome


def test_caso_pedido_um_sinal_restantes_nulos_e_emergencia(client, resultados_offline):
    for resultado in (_online(client, CASOS["rapida_um_sinal_restantes_nulos"]),
                      resultados_offline["rapida_um_sinal_restantes_nulos"]):
        assert resultado["resultado_risco"] == "emergencia_fast"
        assert resultado["emergencia_contacto"]["numero"] == "111"
        assert resultado["janela_terapeutica"]["estado"] == "indeterminado"


def test_baixo_e_moderado_nao_falam_em_trombolise(client, resultados_offline):
    for nome in ("completa_baixo_inicio_ha_1h", "completa_fibrilacao_atrial_moderado"):
        for resultado in (_online(client, CASOS[nome]), resultados_offline[nome]):
            assert resultado["resultado_risco"] in ("baixo", "moderado"), nome
            assert "trombólise" not in resultado["explicacao_narrativa"], nome


def test_suspeita_hemorragica_so_com_cefaleia(client, resultados_offline):
    for resultado in (_online(client, CASOS["rapida_so_convulsao"]), resultados_offline["rapida_so_convulsao"]):
        assert "suspeita_hemorragica" not in resultado["tags"]
    for resultado in (
        _online(client, CASOS["rapida_cefaleia_anticoagulante_sangramento"]),
        resultados_offline["rapida_cefaleia_anticoagulante_sangramento"],
    ):
        assert "suspeita_hemorragica" in resultado["tags"]
