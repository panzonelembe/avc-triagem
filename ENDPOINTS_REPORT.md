# Relatório de Endpoints do Backend

Este relatório lista os endpoints disponíveis no backend do projeto `avc-triagem`, seus métodos HTTP, rotas e trechos de código correspondentes.

## 1. Endpoint de Health Check

- Rota: `/health`
- Método: `GET`
- Arquivo: `backend/app.py`
- Descrição: Verifica se o servidor está ativo.

### Código

```python
@app.route("/health")
def health():
    return {"status": "ok"}, 200
```

---

## 2. Blueprint da API Principal

- Prefixo base: `/api`
- Arquivo: `backend/api/__init__.py`
- Descrição: Define o blueprint `api_bp` e registra as rotas definidas em `routes.py`.

### Código

```python
from flask import Blueprint

api_bp = Blueprint("api", __name__, url_prefix="/api")

# Import no final para evitar import circular (routes.py importa api_bp deste ficheiro)
from . import routes  # noqa: E402,F401
```

---

## 3. Endpoint de Avaliação

- Rota: `/api/avaliar`
- Método: `POST`
- Arquivo: `backend/api/routes.py`
- Descrição: Recebe os dados do paciente, valida o payload, aplica a regra clínica FAST e/ou faz previsão de risco com modelo de ML, grava a avaliação na base de dados e retorna o resultado.

### Parâmetros obrigatórios do payload

- `face_caida`
- `braco_fraco`
- `fala_alterada`
- `age`
- Campos de sintomas adicionais a partir de `SYMPTOM_COLUMNS` definidos em `backend/database/queries.py`

### Código

```python
@api_bp.route("/avaliar", methods=["POST"])
def avaliar():
    dados = request.get_json(silent=True)
    if dados is None:
        return jsonify({"erro": "JSON inválido ou ausente no corpo do pedido"}), 400

    erro = _validar_payload(dados)
    if erro:
        return jsonify({"erro": erro}), 400

    # --- Regra clínica FAST: tem prioridade sobre o modelo de ML ---
    fast_positivo = dados["face_caida"] or dados["braco_fraco"] or dados["fala_alterada"]

    if fast_positivo:
        resultado_risco = "emergencia_fast"
        probabilidade = None
        fonte_alerta = "regra_fast"
    else:
        resultado_risco, probabilidade = prever_risco(dados)
        fonte_alerta = "modelo_ml"

    dados_para_gravar = {
        **dados,
        "resultado_risco": resultado_risco,
        "probabilidade": probabilidade,
        "fonte_alerta": fonte_alerta,
    }

    conn = get_connection()
    try:
        novo_id = inserir_avaliacao(conn, dados_para_gravar)
    finally:
        conn.close()

    return (
        jsonify(
            {
                "id": novo_id,
                "resultado_risco": resultado_risco,
                "probabilidade": probabilidade,
                "fonte_alerta": fonte_alerta,
                "mensagem": obter_mensagem(resultado_risco),
                "disclaimer": DISCLAIMER_PADRAO,
            }
        ),
        201,
    )
```

---

## 4. Endpoint de Histórico

- Rota: `/api/historico`
- Método: `GET`
- Arquivo: `backend/api/routes.py`
- Descrição: Retorna o histórico de avaliações, com um limite opcional de registros.
- Parâmetro de query opcional:
  - `limite` (inteiro, padrão `50`)

### Código

```python
@api_bp.route("/historico", methods=["GET"])
def historico():
    limite = request.args.get("limite", default=50, type=int)

    conn = get_connection()
    try:
        registros = listar_historico(conn, limite=limite)
    finally:
        conn.close()

    for registro in registros:
        registro["mensagem"] = obter_mensagem(registro["resultado_risco"])

    return jsonify(registros), 200
```

---

## 5. Validação de Payload

- Arquivo: `backend/api/routes.py`
- Função auxiliar: `_validar_payload`
- Descrição: Valida presença e tipo de campos obrigatórios antes de processar a avaliação.

### Código

```python
def _validar_payload(dados: dict) -> str | None:
    """Devolve uma mensagem de erro se algo estiver em falta/errado, ou None se tudo ok."""
    faltando = [campo for campo in CAMPOS_OBRIGATORIOS if campo not in dados]
    if faltando:
        return f"Campos em falta: {', '.join(faltando)}"

    if not isinstance(dados["age"], int) or not (0 < dados["age"] < 130):
        return "Campo 'age' inválido — precisa ser um inteiro entre 1 e 129"

    return None
```

---

## Observações

- O backend usa Flask com CORS habilitado em `backend/app.py`.
- A API principal está registrada com prefixo `/api`, por isso os endpoints de avaliação e histórico são acessíveis como `/api/avaliar` e `/api/historico`.
- O endpoint `/health` está disponível fora do blueprint e pode ser usado para monitorização simples.
