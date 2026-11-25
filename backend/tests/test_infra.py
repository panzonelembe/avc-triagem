"""
Testes de robustez de infraestrutura do backend:
- Pool de conexões, rollback sob exceção e recuperação subsequente
- Tradução de PoolError em BancoIndisponivel
- Tratamento de modelo indisponível (caminho absoluto e ModeloIndisponivel)
- Endpoint /health com verificação de DB e Modelo
- Endpoint /api/avaliar com BE-FAST positivo mesmo com modelo indisponível
- Endpoint /api/avaliar com falha de banco devolvendo 503 com resultado preservado
"""

from unittest.mock import MagicMock, patch
import pytest
from psycopg2 import pool

from database.db import conexao, pool_status, get_connection, BancoIndisponivel
from models_ml.predict import ModeloIndisponivel, prever_risco
from app import create_app


@pytest.fixture
def client():
    app = create_app()
    app.config["TESTING"] = True
    with app.test_client() as client:
        yield client


@pytest.fixture
def payload_base():
    return {
        "device_id": "11111111-1111-4111-8111-111111111111",
        "modo": "completa",
        "befast": {
            "face_caida": False,
            "braco_fraco": False,
            "fala_alterada": False,
            "equilibrio_alterado": False,
            "visao_alterada": False,
        },
        "tempo_inicio": {"tipo": "desconhecido"},
        "sexo": "masculino",
        "age": 55,
        "sintomas": {
            "chest_pain": False,
            "shortness_of_breath": False,
            "irregular_heartbeat": False,
            "fatigue_weakness": False,
            "dizziness": False,
            "swelling_edema": False,
            "pain_neck_jaw_shoulder_back": False,
            "excessive_sweating": False,
            "persistent_cough": False,
            "nausea_vomiting": False,
            "high_blood_pressure": False,
            "chest_discomfort_activity": False,
            "cold_hands_feet": False,
            "snoring_sleep_apnea": False,
            "anxiety_feeling_of_doom": False,
        },
    }


def test_conexao_chama_rollback_e_devolve_conexao_sob_excecao():
    mock_pool = MagicMock()
    mock_conn = MagicMock()
    mock_pool.getconn.return_value = mock_conn

    with patch("database.db._pool", mock_pool):
        with pytest.raises(RuntimeError, match="falha proposital"):
            with conexao() as conn:
                assert conn is mock_conn
                raise RuntimeError("falha proposital")

        mock_conn.rollback.assert_called_once()
        mock_pool.putconn.assert_called_once_with(mock_conn)


def test_conexao_recupera_normalmente_apos_excecao():
    mock_pool = MagicMock()
    conn1 = MagicMock()
    conn2 = MagicMock()
    mock_pool.getconn.side_effect = [conn1, conn2]

    with patch("database.db._pool", mock_pool):
        # 1. Primeira chamada falha
        with pytest.raises(ValueError):
            with conexao() as c1:
                assert c1 is conn1
                raise ValueError("erro na transacao 1")

        conn1.rollback.assert_called_once()
        mock_pool.putconn.assert_called_with(conn1)

        # 2. Segunda chamada funciona normalmente
        with conexao() as c2:
            assert c2 is conn2
            c2.commit()

        mock_pool.putconn.assert_called_with(conn2)
        assert mock_pool.getconn.call_count == 2


def test_get_connection_traduz_pool_error_em_banco_indisponivel():
    mock_pool = MagicMock()
    mock_pool.getconn.side_effect = pool.PoolError("connection pool exhausted")

    with patch("database.db._pool", mock_pool):
        with pytest.raises(BancoIndisponivel, match="Falha ao obter conexão do pool"):
            get_connection()


def test_pool_status_retorna_metricas_esperadas():
    mock_pool = MagicMock()
    mock_pool.minconn = 2
    mock_pool.maxconn = 8
    mock_pool._used = {1: MagicMock(), 2: MagicMock()}
    mock_pool._pool = [MagicMock()]

    with patch("database.db._pool", mock_pool):
        status = pool_status()
        assert status == {
            "minconn": 2,
            "maxconn": 8,
            "em_uso": 2,
            "livres": 1,
        }


def test_prever_risco_levanta_modelo_indisponivel_quando_artefacto_none():
    with patch("models_ml.predict._artefacto", None), patch(
        "models_ml.predict._erro_carga", "Arquivo corrompido"
    ):
        with pytest.raises(ModeloIndisponivel, match="Modelo não carregado"):
            prever_risco({"age": 40})


def test_health_devolve_503_quando_db_falha(client):
    with patch("app.conexao", side_effect=Exception("DB connection refused")), patch(
        "app.modelo_disponivel", return_value=True
    ):
        res = client.get("/health")
        assert res.status_code == 503
        data = res.get_json()
        assert data["status"] == "degradado"
        assert data["db"] == "erro"
        assert data["modelo"] == "ok"


def test_health_devolve_503_quando_modelo_falha(client):
    mock_conn_cm = MagicMock()
    mock_conn = MagicMock()
    mock_conn_cm.__enter__.return_value = mock_conn
    mock_conn_cm.__exit__.return_value = None

    with patch("app.conexao", return_value=mock_conn_cm), patch(
        "app.modelo_disponivel", return_value=False
    ):
        res = client.get("/health")
        assert res.status_code == 503
        data = res.get_json()
        assert data["status"] == "degradado"
        assert data["db"] == "ok"
        assert data["modelo"] == "erro"


def test_health_devolve_200_quando_db_e_modelo_ok(client):
    mock_conn_cm = MagicMock()
    mock_conn = MagicMock()
    mock_cursor = MagicMock()
    mock_conn.cursor.return_value.__enter__.return_value = mock_cursor
    mock_conn_cm.__enter__.return_value = mock_conn
    mock_conn_cm.__exit__.return_value = None

    with patch("app.conexao", return_value=mock_conn_cm), patch(
        "app.modelo_disponivel", return_value=True
    ):
        res = client.get("/health")
        assert res.status_code == 200
        data = res.get_json()
        assert data == {
            "status": "ok",
            "db": "ok",
            "modelo": "ok",
        }


def test_api_avaliar_befast_positivo_devolve_201_mesmo_com_modelo_indisponivel(
    client, payload_base
):
    payload = payload_base.copy()
    payload["befast"] = {**payload_base["befast"], "face_caida": True}  # Ativa critério BE-FAST

    mock_conn_cm = MagicMock()
    mock_conn = MagicMock()
    mock_conn_cm.__enter__.return_value = mock_conn
    mock_conn_cm.__exit__.return_value = None

    with patch(
        "api.routes.prever_risco",
        side_effect=ModeloIndisponivel("Modelo fora do ar"),
    ), patch("api.routes.conexao", return_value=mock_conn_cm), patch(
        "api.routes.inserir_avaliacao", return_value=999
    ):
        res = client.post("/api/avaliar", json=payload)
        assert res.status_code == 201
        data = res.get_json()
        assert data["id"] == 999
        assert data["resultado_risco"] == "emergencia_fast"
        assert data["fonte_alerta"] == "regra_fast"
        assert data["probabilidade"] is None


def test_api_avaliar_befast_positivo_com_falha_de_banco_devolve_503_com_resultado_no_corpo(
    client, payload_base
):
    payload = payload_base.copy()
    payload["befast"] = {**payload_base["befast"], "face_caida": True}

    with patch(
        "api.routes.conexao",
        side_effect=BancoIndisponivel("Pool esgotado ao tentar gravar"),
    ):
        res = client.post("/api/avaliar", json=payload)
        assert res.status_code == 503
        data = res.get_json()
        assert data["id"] is None
        assert data["resultado_risco"] == "emergencia_fast"
        assert data["fonte_alerta"] == "regra_fast"
        assert data["emergencia_contacto"]["numero"] == "111"


def test_api_avaliar_befast_negativo_com_modelo_indisponivel_devolve_503(
    client, payload_base
):
    # Todos BE-FAST falso -> tenta modelo de ML
    mock_conn_cm = MagicMock()
    mock_conn = MagicMock()
    mock_conn_cm.__enter__.return_value = mock_conn
    mock_conn_cm.__exit__.return_value = None

    with patch(
        "api.routes.prever_risco",
        side_effect=ModeloIndisponivel("Falha na carga do artefato"),
    ), patch("api.routes.conexao", return_value=mock_conn_cm):
        res = client.post("/api/avaliar", json=payload_base)
        assert res.status_code == 503
        data = res.get_json()
        assert "Modelo de predição indisponível" in data["erro"]


def test_api_historico_com_falha_de_banco_devolve_503(client):
    with patch(
        "api.routes.conexao",
        side_effect=BancoIndisponivel("Conexão recusada"),
    ):
        res = client.get("/api/historico?device_id=11111111-1111-4111-8111-111111111111")
        assert res.status_code == 503
        data = res.get_json()
        assert "Banco de dados indisponível" in data["erro"]
