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