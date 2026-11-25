"""
Carrega o modelo treinado (models_ml/modelo_final.pkl) e expõe a função
prever_risco(dados), usada pela rota /api/avaliar quando o FAST é negativo.

O artefacto salvo por train_model.py já contém tudo o que precisamos:
  - model: o classificador vencedor (XGBoost)
  - preprocessor: o ColumnTransformer ajustado no treino (StandardScaler do 'age')
  - feature_columns: a ORDEM exacta das colunas esperadas
"""

from pathlib import Path
import joblib
import pandas as pd


class ModeloIndisponivel(RuntimeError):
    """Exceção levantada quando o modelo preditivo não pôde ser carregado."""
    pass


MODEL_PATH = Path(__file__).resolve().parent / "modelo_final.pkl"

_artefacto = None
_model = None
_preprocessor = None
_feature_columns = None
_model_name = None
_erro_carga: str | None = None

# Carregado uma única vez, no import do módulo (não a cada request) com proteção contra falha
try:
    _artefacto = joblib.load(MODEL_PATH)
    _model = _artefacto["model"]
    _preprocessor = _artefacto["preprocessor"]
    _feature_columns = _artefacto["feature_columns"]
    _model_name = _artefacto["model_name"]
except Exception as e:
    _erro_carga = str(e)


def modelo_disponivel() -> bool:
    """Indica se o modelo foi carregado com sucesso."""
    return _artefacto is not None


def erro_carga() -> str | None:
    """Retorna a mensagem de erro ocorrida na carga do artefato, se houver."""
    return _erro_carga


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
    if not modelo_disponivel():
        raise ModeloIndisponivel(f"Modelo não carregado: {_erro_carga}")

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
