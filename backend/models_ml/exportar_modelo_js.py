"""
Exporta o modelo XGBoost já treinado (modelo_final.pkl) para uma função
JavaScript pura, capaz de correr directamente no browser/telemóvel, sem
precisar de nenhum servidor.

IMPORTANTE: o m2cgen exporta só o MODELO em si (XGBoost), não o
pré-processador (StandardScaler da idade). Por isso este script também
imprime a média e o desvio-padrão usados no treino - vais precisar deles
no código JS/TypeScript para normalizares a idade manualmente antes de
chamares a função exportada (ver prever-local.ts).

Corre com: python3 exportar_modelo_js.py
"""

import joblib
import m2cgen as m2c

MODEL_PATH = "models_ml/modelo_final.pkl"
OUTPUT_PATH = "models_ml/stroke_model_export.js"


def main():
    bundle = joblib.load(MODEL_PATH)
    modelo = bundle["model"]
    preprocessor = bundle["preprocessor"]
    feature_columns = bundle["feature_columns"]

    # Correcção de compatibilidade: o m2cgen precisa que 'base_score' esteja
    # definido explicitamente no modelo. O XGBoost usa 0.5 como padrão
    # interno para classificação binária quando não é especificado - aqui
    # só tornamos isso explícito, não muda o comportamento do modelo (as
    # árvores já treinadas continuam exactamente as mesmas).
    if getattr(modelo, "base_score", None) is None:
        print("Corrigindo base_score (None -> 0.5, padrão do XGBoost para classificação binária)...")
        modelo.base_score = 0.5

    print(f"Modelo carregado: {bundle['model_name']}")
    print(f"Colunas (ordem original): {feature_columns}\n")

    # A ordem que o JS TEM de respeitar (igual à usada em feature_importance.py
    # e explain.py): 'age' primeiro (o ColumnTransformer move-a para a frente),
    # depois o resto na ordem original.
    colunas_transformadas = ["age"] + [c for c in feature_columns if c != "age"]
    print("ORDEM EXACTA que o array de entrada em JS tem de seguir:")
    for i, c in enumerate(colunas_transformadas):
        print(f"  [{i}] {c}")

    # Parâmetros do StandardScaler da idade - precisas destes no JS
    scaler = preprocessor.named_transformers_["age_scaler"]
    media_idade = float(scaler.mean_[0])
    desvio_idade = float(scaler.scale_[0])
    print(f"\nParâmetros de normalização da idade (guarda estes valores):")
    print(f"  MEDIA_IDADE = {media_idade}")
    print(f"  DESVIO_IDADE = {desvio_idade}")
    print("  (fórmula: idade_normalizada = (idade - MEDIA_IDADE) / DESVIO_IDADE)")

    # Exporta o modelo em si para JS
    codigo_js = m2c.export_to_javascript(modelo)

    with open(OUTPUT_PATH, "w") as f:
        f.write(codigo_js)

    print(f"\nModelo exportado para: {OUTPUT_PATH}")
    print(
        "\nPRÓXIMO PASSO: copia o conteúdo deste ficheiro .js para dentro do "
        "teu projecto frontend (ver prever-local.ts), e usa os valores de "
        "MEDIA_IDADE/DESVIO_IDADE + a ordem de colunas impressa acima."
    )


if __name__ == "__main__":
    main()