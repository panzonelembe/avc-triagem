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