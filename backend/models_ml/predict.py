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