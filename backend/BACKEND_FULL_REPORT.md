# Relatório Completo do Backend

Este documento reúne todo o código-fonte do backend do projeto `avc-triagem`, incluindo config, rotas, banco de dados, modelo de ML e dependências.

> Observação: o relatório não inclui o conteúdo do diretório `venv/` (ambiente virtual), que não faz parte do código-fonte autoral.

---

## 1. `backend/app.py`

```python
from flask import Flask
from flask_cors import CORS
from dotenv import load_dotenv

load_dotenv()  # lê o .env antes de qualquer outra coisa (DATABASE_URL, etc.)

from api import api_bp  # noqa: E402 (import depois do load_dotenv de propósito)


def create_app() -> Flask:
    app = Flask(__name__)
    CORS(app)  # permite que o frontend React (outra origem) chame esta API

    app.register_blueprint(api_bp)

    @app.route("/health")
    def health():
        return {"status": "ok"}, 200

    return app


app = create_app()

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
```

---

## 2. `backend/config.py`

```python
# Arquivo vazio
```

---

## 3. `backend/requirements.txt`

```text
# --- Backend web ---
Flask==3.0.3
flask-cors==4.0.1
python-dotenv==1.0.1

# --- Banco de dados (Postgres, SQL puro) ---
psycopg2-binary==2.9.9
yoyo-migrations==8.2.0

# --- Machine Learning ---
pandas==2.2.2
numpy==1.26.4
scikit-learn==1.5.1
xgboost==2.1.0
imbalanced-learn==0.12.3
joblib==1.4.2

# --- Análise exploratória (opcional, mas útil no relatório) ---
matplotlib==3.9.0
seaborn==0.13.2
```

---

## 4. `backend/Dockerfile`

```dockerfile
FROM python:3.11-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

EXPOSE 5000
CMD ["flask", "run", "--host=0.0.0.0", "--port=5000"]
```

---

## 5. `backend/yoyo.ini`

```ini
[DEFAULT]
sources = ./backend/database/migrations
database = postgresql://avc_user:avc_pass@localhost:5432/avc_triagem
migration_table = _yoyo_migration
batch_mode = off
verbosity = 0
```

---

## 6. `backend/database/db.py`

```python
import os
import psycopg2
from psycopg2.extras import RealDictCursor


def get_connection():
    """
    Abre e devolve uma nova conexão com o Postgres.
    Usa a variável DATABASE_URL definida no .env / docker-compose.
    RealDictCursor faz com que cada linha devolvida seja um dict
    (ex: {"id": 1, "age": 54}) em vez de uma tupla posicional.
    """
    database_url = os.environ.get("DATABASE_URL")
    if not database_url:
        raise RuntimeError(
            "DATABASE_URL não definida. Confirma que o .env está a ser carregado "
            "(load_dotenv() no app.py) e que a variável existe no docker-compose."
        )
    return psycopg2.connect(database_url, cursor_factory=RealDictCursor)
```

---

## 7. `backend/database/queries.py`

```python
# Colunas de sintomas que vêm do formulário e batem com o dataset de treino.
# Mantidas numa lista para não repetir os nomes em vários sítios do código.
SYMPTOM_COLUMNS = [
    "chest_pain",
    "shortness_of_breath",
    "irregular_heartbeat",
    "fatigue_weakness",
    "dizziness",
    "swelling_edema",
    "pain_neck_jaw_shoulder_back",
    "excessive_sweating",
    "persistent_cough",
    "nausea_vomiting",
    "high_blood_pressure",
    "chest_discomfort_activity",
    "cold_hands_feet",
    "snoring_sleep_apnea",
    "anxiety_feeling_of_doom",
]


def inserir_avaliacao(conn, dados: dict) -> int:
    """
    Insere uma nova avaliação na tabela `avaliacoes`.

    `dados` deve conter:
      - face_caida, braco_fraco, fala_alterada (bool)
      - tempo_inicio_sintomas (str)
      - todas as colunas em SYMPTOM_COLUMNS (bool)
      - age (int)
      - resultado_risco, fonte_alerta (str)
      - probabilidade (float | None)

    Devolve o id da linha criada.
    """
    colunas_sintomas = ", ".join(SYMPTOM_COLUMNS)
    placeholders_sintomas = ", ".join(["%s"] * len(SYMPTOM_COLUMNS))
    valores_sintomas = [dados[col] for col in SYMPTOM_COLUMNS]

    sql = f"""
        INSERT INTO avaliacoes (
            face_caida, braco_fraco, fala_alterada, tempo_inicio_sintomas,
            {colunas_sintomas},
            age, resultado_risco, probabilidade, fonte_alerta
        )
        VALUES (
            %s, %s, %s, %s,
            {placeholders_sintomas},
            %s, %s, %s, %s
        )
        RETURNING id
    """

    valores = (
        [
            dados["face_caida"],
            dados["braco_fraco"],
            dados["fala_alterada"],
            dados.get("tempo_inicio_sintomas"),
        ]
        + valores_sintomas
        + [
            dados["age"],
            dados["resultado_risco"],
            dados.get("probabilidade"),
            dados["fonte_alerta"],
        ]
    )

    with conn.cursor() as cur:
        cur.execute(sql, valores)
        novo_id = cur.fetchone()["id"]
    conn.commit()
    return novo_id


def listar_historico(conn, limite: int = 50) -> list[dict]:
    """
    Devolve as últimas `limite` avaliações, mais recentes primeiro.
    """
    sql = """
        SELECT id, face_caida, braco_fraco, fala_alterada, tempo_inicio_sintomas,
               age, resultado_risco, probabilidade, fonte_alerta, created_at
        FROM avaliacoes
        ORDER BY created_at DESC
        LIMIT %s
    """
    with conn.cursor() as cur:
        cur.execute(sql, (limite,))
        return cur.fetchall()
```

---

## 8. `backend/api/__init__.py`

```python
from flask import Blueprint

api_bp = Blueprint("api", __name__, url_prefix="/api")

# Import no final para evitar import circular (routes.py importa api_bp deste ficheiro)
from . import routes  # noqa: E402,F401
```

---

## 9. `backend/api/mensagens.py`

```python
"""
Mapeia cada categoria de resultado_risco para uma mensagem clara e
accionável, que é o que efectivamente incentiva o encaminhamento rápido
para uma unidade hospitalar (o próprio objectivo declarado do projecto).
"""

MENSAGENS_RISCO = {
    "emergencia_fast": (
        "Sinais compatíveis com AVC detectados (critério FAST positivo). "
        "Procure atendimento médico de EMERGÊNCIA imediatamente — ligue para "
        "os serviços de emergência ou dirija-se à unidade hospitalar mais próxima. "
        "Cada minuto conta."
    ),
    "alto": (
        "Risco elevado de AVC identificado pelo sistema. Recomenda-se procurar "
        "avaliação médica com urgência, mesmo que os sintomas pareçam leves."
    ),
    "moderado": (
        "Risco moderado identificado. Recomenda-se agendar consulta médica nos "
        "próximos dias e continuar a observar a evolução dos sintomas."
    ),
    "baixo": (
        "Risco baixo no momento desta avaliação. Continue a monitorizar sintomas "
        "e procure um profissional de saúde se algo mudar ou piorar."
    ),
}

DISCLAIMER_PADRAO = (
    "Esta é uma ferramenta de apoio à triagem inicial e não substitui "
    "avaliação, diagnóstico ou tratamento por um médico ou neurologista."
)


def obter_mensagem(resultado_risco: str) -> str:
    return MENSAGENS_RISCO.get(
        resultado_risco,
        "Não foi possível determinar uma recomendação. Procure um profissional de saúde.",
    )
```

---

## 10. `backend/api/routes.py`

```python
from flask import request, jsonify

from . import api_bp
from .mensagens import obter_mensagem, DISCLAIMER_PADRAO
from database.db import get_connection
from database.queries import inserir_avaliacao, listar_historico, SYMPTOM_COLUMNS
from models_ml.predict import prever_risco

CAMPOS_OBRIGATORIOS = (
    ["face_caida", "braco_fraco", "fala_alterada", "age"] + SYMPTOM_COLUMNS
)


def _validar_payload(dados: dict) -> str | None:
    """Devolve uma mensagem de erro se algo estiver em falta/errado, ou None se tudo ok."""
    faltando = [campo for campo in CAMPOS_OBRIGATORIOS if campo not in dados]
    if faltando:
        return f"Campos em falta: {', '.join(faltando)}"

    if not isinstance(dados["age"], int) or not (0 < dados["age"] < 130):
        return "Campo 'age' inválido — precisa ser um inteiro entre 1 e 129"

    return None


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

## 11. `backend/models_ml/predict.py`

```python
"""
Carrega o modelo treinado (models_ml/modelo_final.pkl) e expõe a função
prever_risco(dados), usada pela rota /api/avaliar quando o FAST é negativo.

O artefacto salvo por train_model.py já contém tudo o que precisamos:
  - model: o classificador vencedor (XGBoost)
  - preprocessor: o ColumnTransformer ajustado no treino (StandardScaler do 'age')
  - feature_columns: a ORDEM exacta das colunas esperadas
"""

import joblib
import pandas as pd

MODEL_PATH = "models_ml/modelo_final.pkl"

# Carregado uma única vez, no import do módulo (não a cada request)
_artefacto = joblib.load(MODEL_PATH)
_model = _artefacto["model"]
_preprocessor = _artefacto["preprocessor"]
_feature_columns = _artefacto["feature_columns"]
_model_name = _artefacto["model_name"]

# Faixas de decisão sobre a probabilidade devolvida pelo modelo.
# Ajustáveis conforme validação clínica/orientação do orientador do projecto.
LIMIAR_ALTO = 0.90
LIMIAR_MODERADO = 0.10


def _classificar(probabilidade: float) -> str:
    if probabilidade >= LIMIAR_ALTO:
        return "alto"
    if probabilidade >= LIMIAR_MODERADO:
        return "moderado"
    return "baixo"


def prever_risco(dados: dict) -> tuple[str, float]:
    """
    Recebe o payload já validado da rota /api/avaliar (mesmas chaves de
    SYMPTOM_COLUMNS + 'age') e devolve (resultado_risco, probabilidade).
    """
    linha = {coluna: dados[coluna] for coluna in _feature_columns}
    X = pd.DataFrame([linha], columns=_feature_columns)

    X_transformado = _preprocessor.transform(X)
    probabilidade = float(_model.predict_proba(X_transformado)[0, 1])

    resultado_risco = _classificar(probabilidade)
    return resultado_risco, round(probabilidade, 4)


if __name__ == "__main__":
    casos_teste = [
        {"nome": "Poucos sintomas, idade moderada", "age": 55, "dizziness": 1, "high_blood_pressure": 1},
        {"nome": "Nenhum sintoma, jovem", "age": 25},
        {"nome": "Muitos sintomas, idoso", "age": 75, "chest_pain": 1, "shortness_of_breath": 1,
         "irregular_heartbeat": 1, "dizziness": 1, "high_blood_pressure": 1, "fatigue_weakness": 1},
        {"nome": "Metade dos sintomas, meia-idade", "age": 50, "chest_pain": 1, "dizziness": 1,
         "nausea_vomiting": 1, "excessive_sweating": 1},
    ]

    for caso in casos_teste:
        exemplo = {col: 0 for col in _feature_columns}
        exemplo.update({k: v for k, v in caso.items() if k != "nome"})
        risco, prob = prever_risco(exemplo)
        print(f"{caso['nome']:<40} -> {risco:<10} (probabilidade={prob})")
```

---

## 12. `backend/models_ml/preprocessing.py`

```python
"""
Carrega o dataset de risco de AVC, normaliza os nomes de colunas para
o mesmo padrão usado na API/base de dados (snake_case), separa
features do alvo, e faz o split treino/teste.
"""

import pandas as pd
from sklearn.model_selection import train_test_split

DATASET_PATH = "data/stroke_risk_dataset.csv"

# Nomes originais do CSV -> nomes usados no resto do projecto (mesmos da tabela `avaliacoes`)
COLUMN_RENAME_MAP = {
    "Chest Pain": "chest_pain",
    "Shortness of Breath": "shortness_of_breath",
    "Irregular Heartbeat": "irregular_heartbeat",
    "Fatigue & Weakness": "fatigue_weakness",
    "Dizziness": "dizziness",
    "Swelling (Edema)": "swelling_edema",
    "Pain in Neck/Jaw/Shoulder/Back": "pain_neck_jaw_shoulder_back",
    "Excessive Sweating": "excessive_sweating",
    "Persistent Cough": "persistent_cough",
    "Nausea/Vomiting": "nausea_vomiting",
    "High Blood Pressure": "high_blood_pressure",
    "Chest Discomfort (Activity)": "chest_discomfort_activity",
    "Cold Hands/Feet": "cold_hands_feet",
    "Snoring/Sleep Apnea": "snoring_sleep_apnea",
    "Anxiety/Feeling of Doom": "anxiety_feeling_of_doom",
    "Age": "age",
    "Stroke Risk (%)": "stroke_risk_percent",  # NÃO entra como feature - ver aviso abaixo
    "At Risk (Binary)": "at_risk",
}

# Estas são exactamente as colunas que o formulário/API vai enviar (ver SYMPTOM_COLUMNS
# em database/queries.py + "age"). A ORDEM importa: tem de ser sempre a mesma entre
# treino e previsão, senão o modelo interpreta os valores errados.
FEATURE_COLUMNS = [
    "chest_pain",
    "shortness_of_breath",
    "irregular_heartbeat",
    "fatigue_weakness",
    "dizziness",
    "swelling_edema",
    "pain_neck_jaw_shoulder_back",
    "excessive_sweating",
    "persistent_cough",
    "nausea_vomiting",
    "high_blood_pressure",
    "chest_discomfort_activity",
    "cold_hands_feet",
    "snoring_sleep_apnea",
    "anxiety_feeling_of_doom",
    "age",
]

TARGET_COLUMN = "at_risk"

# IMPORTANTE: "stroke_risk_percent" (Stroke Risk %) fica de fora de FEATURE_COLUMNS
# de propósito. Está fortemente correlacionada com o alvo (provavelmente foi usada
# para DERIVAR o "At Risk (Binary)"), então usá-la como feature seria vazamento de
# dados (data leakage) - o modelo pareceria excelente no teste mas não aprenderia
# nada generalizável sobre os sintomas reais.


def load_dataset(path: str = DATASET_PATH) -> pd.DataFrame:
    df = pd.read_csv(path)
    df = df.rename(columns=COLUMN_RENAME_MAP)
    return df


def split_features_target(df: pd.DataFrame) -> tuple[pd.DataFrame, pd.Series]:
    X = df[FEATURE_COLUMNS].copy()
    y = df[TARGET_COLUMN].copy()
    return X, y


def load_and_split(
    path: str = DATASET_PATH, test_size: float = 0.2, random_state: int = 42
):
    """
    Devolve X_train, X_test, y_train, y_test já prontos para treino.
    stratify=y garante que a proporção de casos "em risco" é igual no
    treino e no teste (importante mesmo o dataset sendo ~balanceado).
    """
    df = load_dataset(path)
    X, y = split_features_target(df)
    return train_test_split(
        X, y, test_size=test_size, random_state=random_state, stratify=y
    )


if __name__ == "__main__":
    X_train, X_test, y_train, y_test = load_and_split()

    print(f"Total de linhas no dataset: {len(X_train) + len(X_test)}")
    print(f"Treino: {X_train.shape[0]} linhas | Teste: {X_test.shape[0]} linhas")
    print(f"Nº de features: {X_train.shape[1]} -> {list(X_train.columns)}")
    print("\nDistribuição do alvo no treino (proporção):")
    print(y_train.value_counts(normalize=True))
    print("\nDistribuição do alvo no teste (proporção):")
    print(y_test.value_counts(normalize=True))
    print("\nPrimeiras linhas de X_train:")
    print(X_train.head())
```

---

## 13. `backend/models_ml/train_model.py`

```python
"""
Treina 3 modelos (Logistic Regression, Random Forest, XGBoost) no dataset
de risco de AVC, com SMOTE aplicado só no treino, compara-os por recall/AUC/F1,
e guarda o modelo principal em models_ml/modelo_final.pkl.
"""

import joblib
from imblearn.over_sampling import SMOTE
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
from xgboost import XGBClassifier

from models_ml.evaluate import compare_models, evaluate_model
from models_ml.preprocessing import FEATURE_COLUMNS, load_and_split

MODEL_OUTPUT_PATH = "models_ml/modelo_final.pkl"


def build_preprocessor() -> ColumnTransformer:
    """
    Só 'age' precisa de escala (varia de ~0 a 100); os outros 15 campos
    já são binários (0/1), não precisam de standardização.
    """
    return ColumnTransformer(
        transformers=[("age_scaler", StandardScaler(), ["age"])],
        remainder="passthrough",
    )


def get_models() -> dict:
    return {
        "logistic_regression": LogisticRegression(
            max_iter=1000, class_weight="balanced", random_state=42
        ),
        "random_forest": RandomForestClassifier(
            n_estimators=300,
            class_weight="balanced",
            random_state=42,
            n_jobs=-1,
        ),
        "xgboost": XGBClassifier(
            n_estimators=300,
            max_depth=5,
            learning_rate=0.1,
            eval_metric="logloss",
            random_state=42,
            n_jobs=-1,
        ),
    }


def main():
    print("Carregando e dividindo o dataset...")
    X_train, X_test, y_train, y_test = load_and_split()

    print("Aplicando SMOTE no conjunto de treino (só no treino, nunca no teste)...")
    smote = SMOTE(random_state=42)
    X_train_res, y_train_res = smote.fit_resample(X_train, y_train)
    print(
        f"Treino original: {len(X_train)} linhas "
        f"(risco={y_train.mean():.1%}) -> após SMOTE: {len(X_train_res)} linhas "
        f"(risco={y_train_res.mean():.1%})"
    )

    preprocessor = build_preprocessor()
    X_train_scaled = preprocessor.fit_transform(X_train_res)
    X_test_scaled = preprocessor.transform(X_test)

    resultados = {}
    modelos_treinados = {}

    for nome, modelo in get_models().items():
        print(f"\nTreinando {nome}...")
        modelo.fit(X_train_scaled, y_train_res)
        modelos_treinados[nome] = modelo
        resultados[nome] = evaluate_model(modelo, X_test_scaled, y_test)
        print(f"  Recall: {resultados[nome]['recall']:.4f} | AUC: {resultados[nome]['auc']:.4f}")

    compare_models(resultados)

    # --- Critério de escolha do modelo final ---
    #
    # NOTA IMPORTANTE (ver docs/objetivos.md / secção de limitações do relatório):
    # O dataset utilizado (Stroke Risk Prediction Dataset Based on Symptoms,
    # Mahatir Ahmed Tusher, Kaggle) é SINTÉTICO — construído por modelagem
    # estatística a partir de literatura médica, não por registos reais de
    # pacientes. Isso faz com que o rótulo (at_risk) siga uma regra
    # praticamente determinística sobre os sintomas, o que explica a
    # Logistic Regression ter atingido recall/AUC = 1.0000: um modelo
    # linear está a reconstruir a fórmula geradora dos dados, não a
    # aprender um padrão clínico generalizável.
    #
    # Por isso, NÃO escolhemos o modelo com melhor métrica bruta.
    # Fixamos XGBoost como modelo principal porque:
    #   1) é robusto a esse tipo de separabilidade artificial/perfeita;
    #   2) oferece explicabilidade útil (feature importance / SHAP);
    #   3) mantém desempenho quase equivalente ao "vencedor" técnico,
    #      sem o sinal de alerta de recall=1.0 num problema clínico.
    # Logistic Regression e Random Forest ficam apenas como baseline de
    # comparação, reportados no relatório para discutir esse comportamento.
    modelo_principal_nome = "xgboost"
    vencedor_modelo = modelos_treinados[modelo_principal_nome]
    vencedor_nome = modelo_principal_nome

    print(f"\n>>> Modelo principal (fixado): {vencedor_nome} <<<")
    print(f"    Recall: {resultados[vencedor_nome]['recall']:.4f}")
    print(f"    AUC:    {resultados[vencedor_nome]['auc']:.4f}")
    print(f"    F1:     {resultados[vencedor_nome]['f1']:.4f}")
    print(
        "\n    (Nota: Logistic Regression obteve recall/AUC=1.0000 neste "
        "dataset sintético — ver comentário no código sobre o motivo de "
        "não ter sido escolhida como modelo principal.)"
    )

    joblib.dump(
        {
            "model": vencedor_modelo,
            "preprocessor": preprocessor,
            "feature_columns": FEATURE_COLUMNS,
            "model_name": vencedor_nome,
            "metrics": resultados[vencedor_nome],
            "todos_os_resultados": resultados,  # guarda LR/RF também, útil pro relatório
        },
        MODEL_OUTPUT_PATH,
    )
    print(f"\nModelo salvo em: {MODEL_OUTPUT_PATH}")


if __name__ == "__main__":
    main()
```

---

## 14. `backend/models_ml/feature_importance.py`

```python
"""
Analisa a importância de cada feature (sintoma/idade) no modelo XGBoost
já treinado e salvo em modelo_final.pkl. Útil para:
  - explicar casos "inesperados" (ex: poucos sintomas de baixo peso -> risco baixo)
  - gerar o gráfico/tabela de explicabilidade para o relatório
"""

import joblib
import pandas as pd

MODEL_PATH = "models_ml/modelo_final.pkl"


def main():
    artefacto = joblib.load(MODEL_PATH)
    model = artefacto["model"]
    feature_columns = artefacto["feature_columns"]
    model_name = artefacto["model_name"]

    if not hasattr(model, "feature_importances_"):
        print(f"O modelo '{model_name}' não expõe feature_importances_ directamente.")
        return

    # A ordem das colunas após o ColumnTransformer é: ['age', <resto das colunas na ordem original>]
    # porque 'age' foi movida para o início pelo age_scaler, e o remainder="passthrough"
    # mantém a ordem original das restantes.
    colunas_transformadas = ["age"] + [c for c in feature_columns if c != "age"]

    importancias = pd.DataFrame(
        {
            "feature": colunas_transformadas,
            "importancia": model.feature_importances_,
        }
    ).sort_values("importancia", ascending=False)

    importancias["importancia_pct"] = (
        importancias["importancia"] / importancias["importancia"].sum() * 100
    )

    print(f"Importância das features - modelo: {model_name}\n")
    print(f"{'Feature':<32}{'Importância':<14}{'% do total'}")
    print("-" * 60)
    for _, row in importancias.iterrows():
        print(f"{row['feature']:<32}{row['importancia']:<14.4f}{row['importancia_pct']:.2f}%")

    print("\nTop 5 sintomas/factores que mais pesam na decisão do modelo:")
    for _, row in importancias.head(5).iterrows():
        print(f"  - {row['feature']} ({row['importancia_pct']:.1f}%)")


if __name__ == "__main__":
    main()
```

---

## 15. `backend/models_ml/analyze_thresholds.py`

```python
"""
Analisa a distribuição das probabilidades que o modelo XGBoost gera no
conjunto de teste, para verificar se os limiares fixos (0.40 / 0.70)
fazem sentido ou se precisam de ajuste.
"""

import joblib
import numpy as np

from models_ml.preprocessing import load_and_split

MODEL_PATH = "models_ml/modelo_final.pkl"


def main():
    artefacto = joblib.load(MODEL_PATH)
    model = artefacto["model"]
    preprocessor = artefacto["preprocessor"]

    _, X_test, _, y_test = load_and_split()
    X_test_transformado = preprocessor.transform(X_test)
    probabilidades = model.predict_proba(X_test_transformado)[:, 1]

    print(f"Total de casos no teste: {len(probabilidades)}\n")

    print("Estatísticas gerais:")
    print(f"  Mínimo:  {probabilidades.min():.4f}")
    print(f"  Máximo:  {probabilidades.max():.4f}")
    print(f"  Média:   {probabilidades.mean():.4f}")
    print(f"  Mediana: {np.median(probabilidades):.4f}")

    print("\nQuantos casos caem em cada faixa (com os limiares actuais 0.40/0.70):")
    baixo = (probabilidades < 0.40).sum()
    moderado = ((probabilidades >= 0.40) & (probabilidades < 0.70)).sum()
    alto = (probabilidades >= 0.70).sum()
    total = len(probabilidades)
    print(f"  Baixo    (< 0.40):        {baixo:>6} ({baixo/total:.1%})")
    print(f"  Moderado (0.40 - 0.70):   {moderado:>6} ({moderado/total:.1%})")
    print(f"  Alto     (>= 0.70):       {alto:>6} ({alto/total:.1%})")

    print("\nDistribuição por decis (10% dos casos em cada faixa de probabilidade):")
    percentis = np.percentile(probabilidades, np.arange(0, 101, 10))
    for i, p in enumerate(percentis):
        print(f"  {i*10:>3}º percentil: {p:.4f}")

    print(
        "\nSe 'Moderado' tiver poucos casos (%), os limiares actuais não refletem "
        "bem a distribuição real do modelo - considerar redefinir com base nestes "
        "percentis, em vez de valores arbitrários."
    )


if __name__ == "__main__":
    main()
```

---

## 16. `backend/models_ml/evaluate.py`

```python
"""
Funções para avaliar e comparar modelos de classificação de risco de AVC.
Prioridade: recall (sensibilidade) > AUC > F1 > accuracy, porque num
sistema de alerta clínico é pior deixar passar um caso de risco real
que gerar um falso alarme.
"""

from sklearn.metrics import (
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    roc_auc_score,
    confusion_matrix,
)


def evaluate_model(model, X_test, y_test) -> dict:
    y_pred = model.predict(X_test)
    y_proba = (
        model.predict_proba(X_test)[:, 1] if hasattr(model, "predict_proba") else None
    )

    metrics = {
        "accuracy": accuracy_score(y_test, y_pred),
        "precision": precision_score(y_test, y_pred),
        "recall": recall_score(y_test, y_pred),
        "f1": f1_score(y_test, y_pred),
    }
    if y_proba is not None:
        metrics["auc"] = roc_auc_score(y_test, y_proba)
    else:
        metrics["auc"] = float("nan")

    tn, fp, fn, tp = confusion_matrix(y_test, y_pred).ravel()
    metrics["confusion_matrix"] = {"tn": int(tn), "fp": int(fp), "fn": int(fn), "tp": int(tp)}

    return metrics


def compare_models(resultados: dict) -> None:
    """Imprime uma tabela comparativa lado a lado de todos os modelos treinados."""
    print("\n" + "=" * 78)
    print(f"{'Modelo':<20}{'Accuracy':<10}{'Precision':<11}{'Recall':<9}{'F1':<8}{'AUC':<8}")
    print("=" * 78)
    for nome, m in resultados.items():
        print(
            f"{nome:<20}{m['accuracy']:<10.4f}{m['precision']:<11.4f}"
            f"{m['recall']:<9.4f}{m['f1']:<8.4f}{m['auc']:<8.4f}"
        )
    print("=" * 78)

    print("\nMatrizes de confusão (tn=verd.negativo, fp=falso alarme, fn=risco não detectado, tp=verd.positivo):")
    for nome, m in resultados.items():
        cm = m["confusion_matrix"]
        print(f"  {nome}: {cm}")
```

---

## 17. `backend/tests/test_api.py`

```python
# Arquivo de testes vazio
```
