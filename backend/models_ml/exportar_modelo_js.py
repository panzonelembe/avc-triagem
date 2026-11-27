"""
Exporta o modelo XGBoost já treinado (modelo_final.pkl) para uma função
JavaScript pura, capaz de correr directamente no browser/telemóvel, sem
precisar de nenhum servidor.

IMPORTANTE: o m2cgen exporta só o MODELO em si (XGBoost), não o
pré-processador (StandardScaler da idade). Por isso este script também
imprime a média e o desvio-padrão usados no treino - vais precisar deles
no código JS/TypeScript para normalizares a idade manualmente antes de
chamares a função exportada (ver prever-local.ts).

Além disso, o script pós-processa a saída do m2cgen para envolver todas as
comparações com `input[N]` em `Math.fround(...)` e adicionar `export { score };`,
garantindo paridade com as comparações float32 internas do XGBoost.

Corre com: python3 exportar_modelo_js.py [CAMINHO_SAIDA] [--intermediario CAMINHO]
"""

import argparse
from pathlib import Path
import re
import joblib
import m2cgen as m2c

BASE_DIR = Path(__file__).resolve().parent
REPO_ROOT = BASE_DIR.parent.parent
MODEL_PATH = BASE_DIR / "modelo_final.pkl"
DEFAULT_OUTPUT_PATH = REPO_ROOT / "frontend" / "lib" / "stroke-model-export-f32.js"
DEFAULT_INTERMEDIARIO_PATH = BASE_DIR / "stroke_model_export.js"

_PADRAO_COMPARACAO = re.compile(
    r"(input\[\d+\])\s*(<=|>=|===|!==|==|!=|<|>)\s*(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)"
)


def aplicar_pos_processamento_f32(codigo_js: str) -> str:
    """Envolve comparações com input[N] em Math.fround(...) e exporta score."""
    codigo_f32 = _PADRAO_COMPARACAO.sub(
        r"Math.fround(\1) \2 Math.fround(\3)",
        codigo_js,
    )
    codigo_f32 = codigo_f32.rstrip()
    if not codigo_f32.endswith("export { score };"):
        codigo_f32 += "\n\nexport { score };"
    return codigo_f32


def exportar(
    output_path: Path | str = DEFAULT_OUTPUT_PATH,
    intermediario_path: Path | str | None = None,
) -> Path:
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
    print("\nParâmetros de normalização da idade (guarda estes valores):")
    print(f"  MEDIA_IDADE = {media_idade}")
    print(f"  DESVIO_IDADE = {desvio_idade}")
    print("  (fórmula: idade_normalizada = (idade - MEDIA_IDADE) / DESVIO_IDADE)")

    # Exporta o modelo em si para JS (m2cgen cru)
    codigo_cru = m2c.export_to_javascript(modelo)

    if intermediario_path is not None:
        inter_p = Path(intermediario_path)
        inter_p.parent.mkdir(parents=True, exist_ok=True)
        inter_p.write_text(codigo_cru, encoding="utf-8")
        print(f"\nIntermediário cru gravado em: {inter_p}")

    # Pós-processamento: Math.fround(...) + export { score }
    codigo_final = aplicar_pos_processamento_f32(codigo_cru)
    out_p = Path(output_path)
    out_p.parent.mkdir(parents=True, exist_ok=True)
    out_p.write_text(codigo_final, encoding="utf-8")

    print(f"\nModelo exportado com Math.fround para: {out_p}")
    print(
        "\nAVISO: Sem Math.fround(...) nas comparações, a divergência entre "
        "Python (XGBoost float32) e JS (float64) volta a 0,58+!"
    )
    return out_p


def main():
    parser = argparse.ArgumentParser(description="Exporta modelo_final.pkl para JS (float32).")
    parser.add_argument(
        "output",
        nargs="?",
        default=str(DEFAULT_OUTPUT_PATH),
        help="Caminho de saída do JS final (padrão: frontend/lib/stroke-model-export-f32.js)",
    )
    parser.add_argument(
        "--intermediario",
        nargs="?",
        const=str(DEFAULT_INTERMEDIARIO_PATH),
        default=None,
        help="Opcional: grava também o JS cru do m2cgen (padrão: backend/models_ml/stroke_model_export.js)",
    )
    args = parser.parse_args()
    exportar(output_path=args.output, intermediario_path=args.intermediario)


if __name__ == "__main__":
    main()
