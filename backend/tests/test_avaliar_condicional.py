from unittest.mock import MagicMock, patch
import pytest

from app import create_app
from database.queries import SYMPTOM_COLUMNS


@pytest.fixture
def client():
    app = create_app()
    app.config["TESTING"] = True
    with app.test_client() as client:
        yield client


def _sintomas_falsos():
    return {c: False for c in SYMPTOM_COLUMNS}


def _payload_rapido(**overrides):
    base = {
        "device_id": "11111111-1111-4111-8111-111111111111",
        "modo": "rapida",
        "befast": {
            "equilibrio_alterado": False,
            "visao_alterada": False,
            "face_caida": False,
            "braco_fraco": False,
            "fala_alterada": False,
        },
        "tempo_inicio": {"tipo": "desconhecido"},
        "age": 60,
        "sexo": "masculino",
        "anticoagulante": False,
        "sangramento_ativo": False,
        "cefaleia_subita_intensa": False,
        "perda_consciencia": False,
        "convulsao": False,
    }
    base.update(overrides)
    return base


def _payload_completo(**overrides):
    base = _payload_rapido(modo="completa", sintomas=_sintomas_falsos())
    base.update(overrides)
    return base


def test_alarme_positivo_com_befast_negativo_devolve_201_e_nao_chama_modelo(client):
    payload = _payload_rapido(cefaleia_subita_intensa=True)

    mock_conn_cm = MagicMock()
    mock_conn = MagicMock()
    mock_conn_cm.__enter__.return_value = mock_conn
    mock_conn_cm.__exit__.return_value = None

    with patch("api.routes.prever_risco") as mock_ml, patch(
        "api.routes.conexao", return_value=mock_conn_cm
    ), patch("api.routes.inserir_avaliacao", return_value=101):
        res = client.post("/api/avaliar", json=payload)
        assert res.status_code == 201
        data = res.get_json()
        assert data["resultado_risco"] == "emergencia_fast"
        assert data["fonte_alerta"] == "regra_alarme"
        assert data["sinais_alarme"]["positivo"] is True
        assert "suspeita_hemorragica" in data["tags"]
        mock_ml.assert_not_called()


def test_befast_positivo_e_alarme_devolve_tag_suspeita_hemorragica(client):
    payload = _payload_rapido(
        cefaleia_subita_intensa=True,
        befast={
            "equilibrio_alterado": False,
            "visao_alterada": False,
            "face_caida": True,
            "braco_fraco": False,
            "fala_alterada": False,
        },
    )

    mock_conn_cm = MagicMock()
    mock_conn = MagicMock()
    mock_conn_cm.__enter__.return_value = mock_conn
    mock_conn_cm.__exit__.return_value = None

    with patch("api.routes.conexao", return_value=mock_conn_cm), patch(
        "api.routes.inserir_avaliacao", return_value=102
    ):
        res = client.post("/api/avaliar", json=payload)
        assert res.status_code == 201
        data = res.get_json()
        assert "suspeita_hemorragica" in data["tags"]
        assert data["resultado_risco"] == "emergencia_fast"


def test_sem_alarme_befast_negativo_modo_rapida_devolve_400(client):
    payload = _payload_rapido()
    res = client.post("/api/avaliar", json=payload)
    assert res.status_code == 400
    assert "exige modo 'completa'" in res.get_json()["erro"]


def test_modo_completa_sem_sintomas_devolve_400(client):
    payload = _payload_rapido(modo="completa")
    res = client.post("/api/avaliar", json=payload)
    assert res.status_code == 400
    assert "sintomas" in res.get_json()["erro"].lower()


def test_sintoma_com_tipo_errado_devolve_400(client):
    sintomas = _sintomas_falsos()
    sintomas["chest_pain"] = "sim"
    payload = _payload_completo(sintomas=sintomas)
    res = client.post("/api/avaliar", json=payload)
    assert res.status_code == 400
    assert "precisa ser booleano" in res.get_json()["erro"]


def test_piso_alto_eleva_resultado_baixo_do_modelo(client):
    payload = _payload_completo(historico={"pes_avc_ait": True})

    mock_conn_cm = MagicMock()
    mock_conn = MagicMock()
    mock_conn_cm.__enter__.return_value = mock_conn
    mock_conn_cm.__exit__.return_value = None

    with patch("api.routes.prever_risco", return_value=("baixo", 0.02)), patch(
        "api.routes.explicar_previsao", return_value=["Idade"]
    ), patch("api.routes.conexao", return_value=mock_conn_cm), patch(
        "api.routes.inserir_avaliacao", return_value=103
    ):
        res = client.post("/api/avaliar", json=payload)
        assert res.status_code == 201
        data = res.get_json()
        assert data["resultado_risco"] == "alto"
        assert data["risco_basal"]["piso_aplicado"] == "alto"
        assert data["risco_basal"]["pontos"] == 3


def test_anticoagulante_adiciona_aviso_e_tag(client):
    payload = _payload_rapido(
        cefaleia_subita_intensa=True,
        anticoagulante=True,
    )

    mock_conn_cm = MagicMock()
    mock_conn = MagicMock()
    mock_conn_cm.__enter__.return_value = mock_conn
    mock_conn_cm.__exit__.return_value = None

    with patch("api.routes.conexao", return_value=mock_conn_cm), patch(
        "api.routes.inserir_avaliacao", return_value=104
    ):
        res = client.post("/api/avaliar", json=payload)
        assert res.status_code == 201
        data = res.get_json()
        assert "anticoagulacao" in data["tags"]
        assert "anticoagulante" in data["aviso_terapeutico"]


def test_insert_recebe_as_colunas_novas(client):
    payload = _payload_completo(
        anticoagulante=True,
        sangramento_ativo=True,
        historico={"pes_avc_ait": True, "alcool": "medio", "tabagismo": True},
    )

    mock_conn = MagicMock()
    mock_cursor = MagicMock()
    mock_cursor.fetchone.return_value = {"id": 555}
    mock_conn.cursor.return_value.__enter__.return_value = mock_cursor

    mock_conn_cm = MagicMock()
    mock_conn_cm.__enter__.return_value = mock_conn
    mock_conn_cm.__exit__.return_value = None

    with patch("api.routes.prever_risco", return_value=("baixo", 0.01)), patch(
        "api.routes.explicar_previsao", return_value=[]
    ), patch("api.routes.conexao", return_value=mock_conn_cm):
        res = client.post("/api/avaliar", json=payload)
        assert res.status_code == 201
        assert res.get_json()["id"] == 555

        # Verifica o SQL executado no cursor
        sql_executado, valores = mock_cursor.execute.call_args[0]
        assert "INSERT INTO avaliacoes" in sql_executado
        assert "anticoagulante" in sql_executado
        assert "sangramento_ativo" in sql_executado
        assert "pes_avc_ait" in sql_executado
        assert "risco_basal_pontos" in sql_executado
        assert "versao_modelo" in sql_executado
        assert "alcool" in sql_executado
        assert "tabagismo" in sql_executado



def test_historico_enviado_como_string_devolve_400(client):
    payload = _payload_completo(historico="texto_invalido")
    res = client.post("/api/avaliar", json=payload)
    assert res.status_code == 400
    assert "historico" in res.get_json()["erro"].lower()


def test_inicio_iso_invalido_devolve_400(client):
    payload = _payload_rapido(
        cefaleia_subita_intensa=True,
        tempo_inicio={"tipo": "exato", "inicio_iso": "2026-13-45"},
    )
    res = client.post("/api/avaliar", json=payload)
    assert res.status_code == 400
    assert "data inválida" in res.get_json()["erro"].lower()


def test_anticoagulante_string_sim_devolve_400(client):
    payload = _payload_rapido(
        cefaleia_subita_intensa=True,
        anticoagulante="sim",
    )
    res = client.post("/api/avaliar", json=payload)
    assert res.status_code == 400
    assert "anticoagulante" in res.get_json()["erro"].lower()


def test_insert_recebe_janela_estado_e_janela_minutos_coerentes(client):
    from datetime import datetime, timedelta, timezone

    uma_hora_atras = (datetime.now(timezone.utc) - timedelta(minutes=60)).isoformat()
    payload = _payload_rapido(
        cefaleia_subita_intensa=True,
        tempo_inicio={"tipo": "exato", "inicio_iso": uma_hora_atras},
    )

    mock_conn = MagicMock()
    mock_cursor = MagicMock()
    mock_cursor.fetchone.return_value = {"id": 777}
    mock_conn.cursor.return_value.__enter__.return_value = mock_cursor

    mock_conn_cm = MagicMock()
    mock_conn_cm.__enter__.return_value = mock_conn
    mock_conn_cm.__exit__.return_value = None

    with patch("api.routes.conexao", return_value=mock_conn_cm):
        res = client.post("/api/avaliar", json=payload)
        assert res.status_code == 201
        data = res.get_json()
        assert data["janela_terapeutica"]["estado"] == "critico"

        sql_executado, valores = mock_cursor.execute.call_args[0]
        assert "tempo_inicio_tipo" in sql_executado
        assert "inicio_em" in sql_executado
        assert "janela_estado" in sql_executado
        assert "janela_minutos" in sql_executado
        assert "critico" in valores
        assert 60 in valores


def test_device_id_ausente_em_avaliar_devolve_400(client):
    payload = _payload_rapido(cefaleia_subita_intensa=True)
    del payload["device_id"]
    res = client.post("/api/avaliar", json=payload)
    assert res.status_code == 400
    assert "device_id" in res.get_json()["erro"]


def test_device_id_formato_invalido_em_avaliar_devolve_400(client):
    payload = _payload_rapido(
        cefaleia_subita_intensa=True,
        device_id="nao-e-um-uuid",
    )
    res = client.post("/api/avaliar", json=payload)
    assert res.status_code == 400
    assert "device_id" in res.get_json()["erro"]


def test_device_id_repassado_ao_insert(client):
    uid = "22222222-2222-4222-8222-222222222222"
    payload = _payload_rapido(cefaleia_subita_intensa=True, device_id=uid)

    mock_conn = MagicMock()
    mock_cursor = MagicMock()
    mock_cursor.fetchone.return_value = {"id": 888}
    mock_conn.cursor.return_value.__enter__.return_value = mock_cursor

    mock_conn_cm = MagicMock()
    mock_conn_cm.__enter__.return_value = mock_conn
    mock_conn_cm.__exit__.return_value = None

    with patch("api.routes.conexao", return_value=mock_conn_cm):
        res = client.post("/api/avaliar", json=payload)
        assert res.status_code == 201
        sql_executado, valores = mock_cursor.execute.call_args[0]
        assert "device_id" in sql_executado
        assert uid in valores


def test_historico_sem_device_id_devolve_400(client):
    res = client.get("/api/historico")
    assert res.status_code == 400
    assert "device_id" in res.get_json()["erro"]


def test_historico_com_device_id_valido_devolve_200_e_repassa_filtro(client):
    uid = "33333333-3333-4333-8333-333333333333"

    mock_conn_cm = MagicMock()
    mock_conn = MagicMock()
    mock_conn_cm.__enter__.return_value = mock_conn
    mock_conn_cm.__exit__.return_value = None

    with patch("api.routes.conexao", return_value=mock_conn_cm), patch(
        "api.routes.listar_historico",
        return_value=[{"id": 1, "resultado_risco": "baixo"}],
    ) as mock_listar:
        res = client.get(f"/api/historico?device_id={uid}")
        assert res.status_code == 200
        mock_listar.assert_called_once_with(mock_conn, device_id=uid, limite=50)


def test_befast_positivo_tem_explicacao_narrativa_nao_vazia(client):
    payload = _payload_rapido(
        befast={
            "equilibrio_alterado": False,
            "visao_alterada": False,
            "face_caida": True,
            "braco_fraco": False,
            "fala_alterada": False,
        }
    )

    mock_conn_cm = MagicMock()
    mock_conn = MagicMock()
    mock_conn_cm.__enter__.return_value = mock_conn
    mock_conn_cm.__exit__.return_value = None

    with patch("api.routes.conexao", return_value=mock_conn_cm), patch(
        "api.routes.inserir_avaliacao", return_value=42
    ):
        res = client.post("/api/avaliar", json=payload)

    assert res.status_code == 201
    corpo = res.get_json()
    narrativa = corpo.get("explicacao_narrativa")
    assert isinstance(narrativa, str), f"Esperado str, obtido: {type(narrativa)}"
    assert len(narrativa) > 0, "explicacao_narrativa não deve ser vazia"


def test_historico_limite_acima_de_200_e_truncado_para_200(client):
    uid = "33333333-3333-4333-8333-333333333333"

    mock_conn_cm = MagicMock()
    mock_conn = MagicMock()
    mock_conn_cm.__enter__.return_value = mock_conn
    mock_conn_cm.__exit__.return_value = None

    with patch("api.routes.conexao", return_value=mock_conn_cm), patch(
        "api.routes.listar_historico", return_value=[]
    ) as mock_listar:
        res = client.get(f"/api/historico?device_id={uid}&limite=999")
        assert res.status_code == 200
        mock_listar.assert_called_once_with(mock_conn, device_id=uid, limite=200)
