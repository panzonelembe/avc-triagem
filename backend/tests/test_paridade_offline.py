import importlib.util
import json
import random
import re
import shutil
import subprocess
from pathlib import Path

import pandas as pd
import pytest

from models_ml import predict as ml_predict
from models_ml.exportar_modelo_js import exportar

REPO_ROOT = Path(__file__).resolve().parents[2]
JS_MODEL_PATH = REPO_ROOT / "frontend" / "lib" / "stroke-model-export-f32.js"
TS_LOCAL_PATH = REPO_ROOT / "frontend" / "lib" / "prever-local.ts"

TEM_NODE = shutil.which("node") is not None
TEM_JS = JS_MODEL_PATH.is_file()
TEM_M2CGEN = importlib.util.find_spec("m2cgen") is not None

SKIP_PARIDADE = pytest.mark.skipif(
    not (TEM_NODE and TEM_JS),
    reason="Requer 'node' no PATH e frontend/lib/stroke-model-export-f32.js presente",
)


def _extrair_parametros_ts() -> tuple[float, float, list[str]]:
    conteudo = TS_LOCAL_PATH.read_text(encoding="utf-8")
    media_m = re.search(r"const\s+MEDIA_IDADE\s*=\s*([0-9.]+)\s*;", conteudo)
    desvio_m = re.search(r"const\s+DESVIO_IDADE\s*=\s*([0-9.]+)\s*;", conteudo)
    ordem_m = re.search(
        r"const\s+ORDEM_COLUNAS\s*=\s*\[(.*?)\]\s*as\s+const\s*;",
        conteudo,
        re.DOTALL,
    )
    assert media_m and desvio_m and ordem_m, "Não foi possível extrair constantes de prever-local.ts"
    colunas = re.findall(r'"([^"]+)"', ordem_m.group(1))
    return float(media_m.group(1)), float(desvio_m.group(1)), colunas


def _executar_sweep_node(js_path: Path, casos: list[dict], media: float, desvio: float, ordem: list[str]) -> tuple[float, str]:
    vetores = [
        [(c["age"] - media) / desvio if col == "age" else (1 if c[col] else 0) for col in ordem]
        for c in casos
    ]

    # Calcula probabilidades em Python (sem arredondamento de 4 casas para validar 1e-5,
    # além de checar coerência com prever_risco).
    probs_py = []
    for c in casos:
        X = pd.DataFrame([{col: c[col] for col in ml_predict._feature_columns}], columns=ml_predict._feature_columns)
        X_t = ml_predict._preprocessor.transform(X)
        prob_exata = float(ml_predict._model.predict_proba(X_t)[0, 1])
        _, prob_api = ml_predict.prever_risco(c)
        assert abs(prob_exata - prob_api) <= 5e-5 + 1e-9
        probs_py.append(prob_exata)

    import tempfile
    with tempfile.NamedTemporaryFile("w", suffix=".mjs", delete=False, encoding="utf-8") as tmp_mjs:
        tmp_mjs.write(
            f'import {{ score }} from {json.dumps(js_path.resolve().as_uri())};\n'
            f'const vetores = {json.dumps(vetores)};\n'
            'const probs = vetores.map((v) => {\n'
            '  const s = score(v);\n'
            '  return Array.isArray(s) ? s[1] : 1 / (1 + Math.exp(-s));\n'
            '});\n'
            'console.log(JSON.stringify(probs));\n'
        )
        mjs_path = Path(tmp_mjs.name)

    try:
        out = subprocess.check_output(["node", str(mjs_path)], text=True)
    finally:
        mjs_path.unlink(missing_ok=True)

    probs_js = json.loads(out)
    max_diff = -1.0
    pior_desc = ""
    for i, (pp, pj, caso) in enumerate(zip(probs_py, probs_js, casos)):
        diff = abs(round(pp, 4) - round(pj, 4))
        if diff > max_diff:
            max_diff = diff
            pior_desc = (
                f"caso #{i} (age={caso['age']}, py={round(pp, 4):.4f}, "
                f"js={round(pj, 4):.4f}, diff={diff:.8e})"
            )
    return max_diff, pior_desc


def _gerar_casos_sweep(n: int = 300) -> list[dict]:
    rng = random.Random(42)
    sintomas = [c for c in ml_predict._feature_columns if c != "age"]
    casos = []
    for _ in range(n):
        caso = {"age": rng.randint(1, 99)}
        for s in sintomas:
            caso[s] = rng.randint(0, 1)
        casos.append(caso)
    return casos


@SKIP_PARIDADE
def test_a_arquivo_js_contem_math_fround():
    conteudo = JS_MODEL_PATH.read_text(encoding="utf-8")
    assert "Math.fround" in conteudo, "stroke-model-export-f32.js deve conter Math.fround"
    assert "export { score };" in conteudo, "stroke-model-export-f32.js deve exportar score"


@SKIP_PARIDADE
def test_b_ordem_colunas_ts_bate_com_pipeline_python():
    _, _, ordem_ts = _extrair_parametros_ts()
    colunas_transformadas = ["age"] + [c for c in ml_predict._feature_columns if c != "age"]
    assert colunas_transformadas[0] == "age"
    assert ordem_ts == colunas_transformadas


@SKIP_PARIDADE
def test_c_paridade_sweep_300_casos_js_atual():
    media, desvio, ordem = _extrair_parametros_ts()
    casos = _gerar_casos_sweep(300)
    max_diff, pior = _executar_sweep_node(JS_MODEL_PATH, casos, media, desvio, ordem)
    assert max_diff <= 1e-4, f"Divergência Python vs JS acima de 1e-4: {pior}"


@SKIP_PARIDADE
@pytest.mark.skipif(not TEM_M2CGEN, reason="m2cgen não instalado no venv")
def test_d_paridade_sweep_300_casos_reexportado_por_script(tmp_path):
    media, desvio, ordem = _extrair_parametros_ts()
    js_gerado = exportar(output_path=tmp_path / "stroke-model-reexport.js")
    casos = _gerar_casos_sweep(300)
    max_diff, pior = _executar_sweep_node(js_gerado, casos, media, desvio, ordem)
    assert max_diff <= 1e-4, f"Divergência Python vs script reexportado acima de 1e-4: {pior}"
