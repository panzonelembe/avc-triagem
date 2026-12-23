from unittest.mock import MagicMock, patch

from app import create_app
from api import limite
from triagem.janela_terapeutica import classificar, marcos
from triagem.narrativa import narrativa


def test_marcos_em_cada_faixa():
    m100 = marcos(100)
    assert m100["cruzados"] == []
    assert m100["proximo"]["minuto"] == 270
    assert m100["proximo"]["faltam"] == 170

    m300 = marcos(300)
    assert [c["minuto"] for c in m300["cruzados"]] == [270]
    assert m300["proximo"]["minuto"] == 360
    assert m300["proximo"]["faltam"] == 60

    m400 = marcos(400)
    assert [c["minuto"] for c in m400["cruzados"]] == [270, 360]
    assert m400["proximo"]["minuto"] == 480

    m500 = marcos(500)
    assert [c["minuto"] for c in m500["cruzados"]] == [270, 360, 480]
    assert m500["proximo"]["minuto"] == 1440

    m1500 = marcos(1500)
    assert [c["minuto"] for c in m1500["cruzados"]] == [270, 360, 480, 1440]
    assert m1500["proximo"] is None

    m_none = marcos(None)
    assert m_none["cruzados"] == []
    assert m_none["proximo"]["minuto"] == 270
    assert m_none["proximo"]["faltam"] is None

    indet = classificar("desconhecido")
    assert indet["marcos"]["cruzados"] == []
    assert indet["marcos"]["proximo"]["minuto"] == 270


def test_narrativa_zona_intermediaria_basal_e_baixo():
    janela = classificar("desconhecido")
    texto_interm = narrativa(
        fonte="modelo_ml",
        resultado="moderado",
        fatores=["Idade", "Tontura"],
        direcoes={"Idade": "acima", "Tontura": "abaixo"},
        probabilidade=0.45,
        janela=janela,
        basal_fatores=["hipertensão arterial"],
        basal_pontos=1,
    )
    assert "não é conclusivo" in texto_interm
    assert "Puxaram para cima: Idade." in texto_interm
    assert "Puxaram para baixo: Tontura." in texto_interm
    assert "1 ponto de risco basal" in texto_interm
    assert janela["mensagem"] not in texto_interm

    from datetime import datetime, timedelta, timezone
    agora = datetime(2026, 11, 27, 3, 0, tzinfo=timezone.utc)
    janela_critica = classificar("exato", inicio_iso=(agora - timedelta(minutes=60)).isoformat(), agora=agora)
    texto_critico = narrativa(
        fonte="modelo_ml",
        resultado="moderado",
        fatores=[],
        direcoes={},
        probabilidade=0.45,
        janela=janela_critica,
        basal_fatores=[],
        basal_pontos=0,
    )
    # Moderado/baixo não têm sinais agudos: a narrativa não fala em trombólise.
    assert "Quanto à janela: sem sinais BE-FAST nem de alarme" in texto_critico
    assert "trombólise" not in texto_critico
    assert janela_critica["mensagem"] not in texto_critico

    texto_emergencia = narrativa(
        fonte="regra_fast",
        resultado="emergencia_fast",
        fatores=["Rosto caído/assimétrico (Face)"],
        direcoes=None,
        probabilidade=None,
        janela=janela_critica,
        basal_fatores=[],
        basal_pontos=0,
    )
    assert "Quanto à janela: dentro da janela de trombólise." in texto_emergencia

    texto_baixo = narrativa(
        fonte="modelo_ml",
        resultado="baixo",
        fatores=[],
        direcoes={},
        probabilidade=0.02,
        janela=janela,
        basal_fatores=[],
        basal_pontos=0,
    )
    assert "não exclui AVC" in texto_baixo


def test_limite_setima_chamada_devolve_429_e_ips_isolados(monkeypatch):
    limite._eventos.clear()
    agora = [1000.0]
    monkeypatch.setattr(limite.time, "time", lambda: agora[0])

    app = create_app()
    app.config["TESTING"] = True

    mock_resposta = MagicMock()
    mock_resposta.candidates = []
    mock_resposta.text = "Resposta educativa"
    mock_client = MagicMock()
    mock_client.models.generate_content.return_value = mock_resposta

    with app.test_client() as client, patch("api.assistente._get_client", return_value=mock_client):
        for i in range(6):
            agora[0] += 1.0
            res = client.post(
                "/api/assistente",
                json={"pergunta": f"Pergunta {i}"},
                environ_base={"REMOTE_ADDR": "10.0.0.1"},
            )
            assert res.status_code == 200

        res7 = client.post(
            "/api/assistente",
            json={"pergunta": "Setima pergunta"},
            environ_base={"REMOTE_ADDR": "10.0.0.1"},
        )
        assert res7.status_code == 429
        assert "erro" in res7.get_json()

        res_outro_ip = client.post(
            "/api/assistente",
            json={"pergunta": "Outro IP"},
            environ_base={"REMOTE_ADDR": "10.0.0.2"},
        )
        assert res_outro_ip.status_code == 200


def test_limite_por_device_id_e_validacao_uuid(monkeypatch):
    limite._eventos.clear()
    agora = [2000.0]
    monkeypatch.setattr(limite.time, "time", lambda: agora[0])

    app = create_app()
    app.config["TESTING"] = True

    mock_resposta = MagicMock()
    mock_resposta.candidates = []
    mock_resposta.text = "Resposta educativa"
    mock_client = MagicMock()
    mock_client.models.generate_content.return_value = mock_resposta

    dev1 = "11111111-1111-4111-8111-111111111111"
    dev2 = "22222222-2222-4222-8222-222222222222"

    with app.test_client() as client, patch("api.assistente._get_client", return_value=mock_client):
        res_inv = client.post("/api/assistente", json={"pergunta": "Oi", "device_id": "nao-uuid"})
        assert res_inv.status_code == 400

        for i in range(6):
            agora[0] += 1.0
            res = client.post(
                "/api/assistente",
                json={"pergunta": f"P{i}", "device_id": dev1},
                environ_base={"REMOTE_ADDR": "10.0.0.1"},
            )
            assert res.status_code == 200

        res7 = client.post(
            "/api/assistente",
            json={"pergunta": "P7", "device_id": dev1},
            environ_base={"REMOTE_ADDR": "10.0.0.1"},
        )
        assert res7.status_code == 429

        res_dev2 = client.post(
            "/api/assistente",
            json={"pergunta": "Outro device", "device_id": dev2},
            environ_base={"REMOTE_ADDR": "10.0.0.1"},
        )
        assert res_dev2.status_code == 200

