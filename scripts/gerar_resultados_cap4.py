#!/usr/bin/env python3
"""Gera tabelas, figuras e validações empíricas do Capítulo IV."""

from __future__ import annotations

import argparse
import hashlib
import importlib
import importlib.metadata
import json
import math
import os
import platform
import re
import shutil
import statistics
import subprocess
import sys
import tempfile
import time
import traceback
from pathlib import Path
from typing import Any, Callable

import joblib
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import shap
from imblearn.over_sampling import SMOTE
from sklearn.metrics import (
    accuracy_score,
    average_precision_score,
    brier_score_loss,
    confusion_matrix,
    f1_score,
    precision_score,
    precision_recall_curve,
    recall_score,
    roc_auc_score,
    roc_curve,
)
from sklearn.model_selection import train_test_split
from sklearn.tree import DecisionTreeClassifier, export_text


ROOT = Path(__file__).resolve().parents[1]
BACKEND = ROOT / "backend"
DEFAULT_CSV = BACKEND / "data" / "stroke_risk_dataset.csv"
DEFAULT_OUTPUT = ROOT / "docs" / "resultados_cap4"
MODEL_PATH = BACKEND / "models_ml" / "modelo_final.pkl"
FRONTEND_MODEL = ROOT / "frontend" / "lib" / "stroke-model-export.js"
BACKEND_MODEL_JS = BACKEND / "models_ml" / "stroke_model_export.js"

sys.path.insert(0, str(BACKEND))

from models_ml.preprocessing import (  # noqa: E402
    COLUMN_RENAME_MAP,
    FEATURE_COLUMNS,
    TARGET_COLUMN,
)
from models_ml.train_model import build_preprocessor, get_models  # noqa: E402


LABELS = {
    "age": "Idade",
    "chest_pain": "Dor no peito",
    "shortness_of_breath": "Falta de ar",
    "irregular_heartbeat": "Batimento cardíaco irregular",
    "fatigue_weakness": "Fadiga e fraqueza",
    "dizziness": "Tontura",
    "swelling_edema": "Inchaço (edema)",
    "pain_neck_jaw_shoulder_back": "Dor no pescoço/mandíbula/ombro/costas",
    "excessive_sweating": "Sudorese excessiva",
    "persistent_cough": "Tosse persistente",
    "nausea_vomiting": "Náusea/vómito",
    "high_blood_pressure": "Pressão arterial elevada",
    "chest_discomfort_activity": "Desconforto no peito durante actividade",
    "cold_hands_feet": "Mãos/pés frios",
    "snoring_sleep_apnea": "Ronco/apneia do sono",
    "anxiety_feeling_of_doom": "Ansiedade/sensação de perigo iminente",
}
SYMPTOMS = [column for column in FEATURE_COLUMNS if column != "age"]
MODEL_NAMES = {
    "logistic_regression": "Regressão Logística",
    "random_forest": "Floresta Aleatória",
    "xgboost_pickle": "XGBoost do sistema (pickle)",
    "xgboost_memoria": "XGBoost (treino em memória)",
}
TRANSFORMED_COLUMNS = ["age"] + [c for c in FEATURE_COLUMNS if c != "age"]
TRANSFORMED_LABELS = [LABELS[c] for c in TRANSFORMED_COLUMNS]
EXTERNAL_NOTES: list[str] = []
TASK_ERRORS: list[tuple[str, str]] = []
ANOMALIES: list[str] = []
TABLES: dict[str, pd.DataFrame] = {}
METRICS: dict[str, dict[str, float]] = {}
PROBABILITIES: dict[str, np.ndarray] = {}
FIGURE_DATA: dict[str, Any] = {}
PICKLE_COPY: dict[str, Any] = {}
PICKLE_HASH_BEFORE = ""
PICKLE_HASH_AFTER = ""


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def version(distribution: str) -> str:
    try:
        return importlib.metadata.version(distribution)
    except importlib.metadata.PackageNotFoundError:
        return "NÃO ENCONTRADO"


def csv_write(output: Path, name: str, rows: list[dict[str, Any]]) -> None:
    frame = pd.DataFrame(rows)
    frame.to_csv(output / f"{name}.csv", index=False, encoding="utf-8-sig")
    TABLES[name] = frame


def record_failure(name: str, error: BaseException) -> None:
    message = f"{type(error).__name__}: {error}"
    TASK_ERRORS.append((name, message))
    ANOMALIES.append(f"{name}: FALHOU — {message}")
    print(f"FALHOU [{name}]: {message}", file=sys.stderr)


def make_error_figure(output: Path, name: str, error: BaseException) -> None:
    fig, axis = plt.subplots(figsize=(6.5, 3.5))
    axis.axis("off")
    axis.text(
        0.02,
        0.95,
        f"FALHOU: {name}\n{type(error).__name__}: {error}",
        va="top",
        wrap=True,
        fontsize=10,
    )
    fig.savefig(output / f"{name}.png", dpi=300)
    plt.close(fig)


def translated_frame(frame: pd.DataFrame) -> pd.DataFrame:
    return frame.rename(columns={column: LABELS.get(column, column) for column in frame.columns})


def predictions(model: Any, x: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    probability = np.asarray(model.predict_proba(x))[:, 1]
    label = (probability >= 0.5).astype(int)
    return label, probability


def metric_row(name: str, truth: pd.Series | np.ndarray, probability: np.ndarray) -> dict[str, Any]:
    truth_array = np.asarray(truth, dtype=int)
    predicted = (probability >= 0.5).astype(int)
    tn, fp, fn, tp = confusion_matrix(truth_array, predicted, labels=[0, 1]).ravel()
    specificity = float(tn / (tn + fp)) if tn + fp else float("nan")
    return {
        "Modelo": name,
        "Exatidão": float(accuracy_score(truth_array, predicted)),
        "Precisão": float(precision_score(truth_array, predicted, zero_division=0)),
        "Sensibilidade": float(recall_score(truth_array, predicted, zero_division=0)),
        "Especificidade": specificity,
        "F1": float(f1_score(truth_array, predicted, zero_division=0)),
        "AUC-ROC": float(roc_auc_score(truth_array, probability)),
        "AUC-PR": float(average_precision_score(truth_array, probability)),
        "Brier score": float(brier_score_loss(truth_array, probability)),
        "n": int(len(truth_array)),
    }


def confusion_row(name: str, truth: pd.Series | np.ndarray, probability: np.ndarray) -> dict[str, Any]:
    predicted = (probability >= 0.5).astype(int)
    tn, fp, fn, tp = confusion_matrix(truth, predicted, labels=[0, 1]).ravel()
    return {"Modelo": name, "VP": int(tp), "VN": int(tn), "FP": int(fp), "FN": int(fn)}


def timing_summary(function: Callable[[], Any], repetitions: int = 1000) -> dict[str, float]:
    for _ in range(100):
        function()
    values = np.empty(repetitions, dtype=float)
    for index in range(repetitions):
        started = time.perf_counter_ns()
        function()
        values[index] = (time.perf_counter_ns() - started) / 1_000_000
    return {
        "Média (ms)": float(np.mean(values)),
        "Mediana (ms)": float(np.median(values)),
        "Percentil 95 (ms)": float(np.percentile(values, 95)),
        "Percentil 99 (ms)": float(np.percentile(values, 99)),
        "Chamadas medidas": repetitions,
        "Aquecimento descartado": 100,
    }


def hardware() -> dict[str, str]:
    cpu = platform.processor() or "Não identificado"
    try:
        for line in Path("/proc/cpuinfo").read_text(encoding="utf-8").splitlines():
            if line.lower().startswith("model name"):
                cpu = line.split(":", 1)[1].strip()
                break
    except OSError:
        pass
    memory = "Não identificado"
    try:
        for line in Path("/proc/meminfo").read_text(encoding="utf-8").splitlines():
            if line.startswith("MemTotal:"):
                memory = f"{int(line.split()[1]) / 1024 / 1024:.2f} GiB"
                break
    except OSError:
        pass
    return {"CPU": cpu, "RAM": memory, "Sistema operativo": platform.platform()}


def write_font_settings() -> None:
    matplotlib.rcParams.update(
        {
            "font.family": "Liberation Serif",
            "font.size": 9,
            "axes.titlesize": 10,
            "axes.labelsize": 9,
            "legend.fontsize": 8,
            "figure.dpi": 100,
            "savefig.dpi": 300,
            "axes.edgecolor": "black",
            "text.color": "black",
            "axes.labelcolor": "black",
            "xtick.color": "black",
            "ytick.color": "black",
        }
    )


def figure_f41(output: Path, df: pd.DataFrame) -> None:
    fig, axis = plt.subplots(figsize=(6.5, 4.0))
    values = [df.loc[df[TARGET_COLUMN] == group, "age"].to_numpy() for group in (0, 1)]
    boxes = axis.boxplot(
        values,
        tick_labels=["Classe 0", "Classe 1"],
        patch_artist=True,
        medianprops={"color": "black", "linewidth": 1.5},
        whiskerprops={"color": "black"},
        capprops={"color": "black"},
        flierprops={"marker": ".", "markersize": 2, "markerfacecolor": "black"},
    )
    for box, hatch in zip(boxes["boxes"], ("///", "xxx")):
        box.set(facecolor="white", edgecolor="black", hatch=hatch)
    axis.set(title="Distribuição da idade por classe", xlabel="Classe do alvo", ylabel="Idade (anos)")
    axis.grid(axis="y", color="0.85", linewidth=0.5)
    fig.tight_layout()
    fig.savefig(output / "F4.1.png", dpi=300)
    plt.close(fig)


def figure_f42(output: Path, truth: np.ndarray, model_probabilities: dict[str, np.ndarray]) -> None:
    fig, axes = plt.subplots(1, 2, figsize=(6.5, 3.1))
    styles = ["-", "--", ":"]
    colors = ["black", "0.35", "0.65"]
    for (name, probability), style, color in zip(model_probabilities.items(), styles, colors):
        auc_roc = roc_auc_score(truth, probability)
        false_positive, true_positive, _ = roc_curve(truth, probability)
        axes[0].plot(false_positive, true_positive, linestyle=style, color=color, linewidth=1.2, label=f"{name} (AUC={auc_roc:.3f})")
        precision, recall, _ = precision_recall_curve(truth, probability)
        auc_pr = average_precision_score(truth, probability)
        axes[1].plot(recall, precision, linestyle=style, color=color, linewidth=1.2, label=f"{name} (AUC={auc_pr:.3f})")
    axes[0].plot([0, 1], [0, 1], color="0.6", linestyle="-.", linewidth=0.7)
    axes[0].set(title="Curva ROC", xlabel="Taxa de falsos positivos", ylabel="Sensibilidade")
    axes[1].set(title="Precisão–sensibilidade", xlabel="Sensibilidade", ylabel="Precisão")
    for axis in axes:
        axis.grid(color="0.85", linewidth=0.5)
        axis.legend(frameon=False, loc="best")
    fig.tight_layout()
    fig.savefig(output / "F4.2.png", dpi=300)
    plt.close(fig)


def figure_f43(output: Path, shap_values: np.ndarray, sample: pd.DataFrame, top_features: list[str]) -> None:
    indices = [TRANSFORMED_COLUMNS.index(column) for column in top_features]
    values = shap_values[:, indices]
    labelled = translated_frame(sample[ [TRANSFORMED_COLUMNS[index] for index in indices] ])
    plt.figure(figsize=(6.5, 5.0))
    shap.summary_plot(
        values,
        labelled,
        feature_names=list(labelled.columns),
        max_display=10,
        plot_type="dot",
        cmap=plt.get_cmap("gray"),
        show=False,
        plot_size=None,
    )
    plt.gcf().set_size_inches(6.5, 5.0)
    colorbar_axis = plt.gcf().axes[-1]
    colorbar_axis.set_ylabel("Valor da variável")
    colorbar_axis.set_yticks([0, 1])
    colorbar_axis.set_yticklabels(["Baixo", "Alto"])
    plt.xlabel("Valor SHAP (impacto na saída do modelo)")
    plt.title("Resumo SHAP das dez variáveis mais importantes")
    plt.tight_layout()
    plt.savefig(output / "F4.3.png", dpi=300)
    plt.close("all")


def figure_f44(output: Path, probability: np.ndarray) -> None:
    fig, axis = plt.subplots(figsize=(6.5, 3.8))
    axis.hist(probability, bins=30, color="white", edgecolor="black", hatch="///", linewidth=0.7)
    axis.axvline(0.10, color="black", linestyle="--", linewidth=1.2, label="Limiar 0,10")
    axis.axvline(0.90, color="0.35", linestyle=":", linewidth=1.5, label="Limiar 0,90")
    axis.set(title="Distribuição das probabilidades previstas no teste", xlabel="Probabilidade prevista", ylabel="Número de registos")
    axis.legend(frameon=False)
    axis.grid(axis="y", color="0.85", linewidth=0.5)
    fig.tight_layout()
    fig.savefig(output / "F4.4.png", dpi=300)
    plt.close(fig)


def node_eval(js_path: Path, inputs: list[list[float]], timed: bool = False) -> dict[str, Any]:
    source = js_path.read_text(encoding="utf-8")
    source = re.sub(r"\bexport\s*\{\s*score\s*\};?", "", source)
    with tempfile.TemporaryDirectory(prefix="cuidaavc-node-") as temporary:
        module_path = Path(temporary) / "modelo.cjs"
        module_path.write_text(source + "\nmodule.exports = { score };\n", encoding="utf-8")
        if timed:
            payload = json.dumps(inputs[0])
            script = (
                "const {score}=require(process.argv[1]);"
                "const x=JSON.parse(require('fs').readFileSync(0,'utf8'));"
                "for(let i=0;i<100;i++)score(x);"
                "const t=[];for(let i=0;i<1000;i++){const a=process.hrtime.bigint();score(x);"
                "t.push(Number(process.hrtime.bigint()-a)/1e6)}"
                "t.sort((a,b)=>a-b);const sum=t.reduce((a,b)=>a+b,0);"
                "console.log(JSON.stringify({mean:sum/t.length,median:(t[499]+t[500])/2,"
                "p95:t[Math.ceil(.95*t.length)-1],p99:t[Math.ceil(.99*t.length)-1],"
                "calls:t.length,warmup:100}));"
            )
            result = subprocess.run(
                ["node", "-e", script, str(module_path)],
                input=payload,
                text=True,
                capture_output=True,
                check=True,
            )
            return json.loads(result.stdout)
        script = (
            "const {score}=require(process.argv[1]);"
            "const data=JSON.parse(require('fs').readFileSync(0,'utf8'));"
            "console.log(JSON.stringify(data.map(x=>score(x)[1])));"
        )
        result = subprocess.run(
            ["node", "-e", script, str(module_path)],
            input=json.dumps(inputs),
            text=True,
            capture_output=True,
            check=True,
        )
        return {"probabilities": json.loads(result.stdout)}


def load_api_app(bundle: dict[str, Any]) -> tuple[Any, Any]:
    old_cwd = Path.cwd()
    os.chdir(BACKEND)
    predict_module_name = "models_ml.predict"
    if predict_module_name in sys.modules:
        del sys.modules[predict_module_name]
    original_load = joblib.load

    def load_temporary_pickle(path: Any, *args: Any, **kwargs: Any) -> Any:
        if Path(path).name == MODEL_PATH.name:
            return bundle
        return original_load(path, *args, **kwargs)

    joblib.load = load_temporary_pickle
    try:
        app_module = importlib.import_module("app")
    finally:
        joblib.load = original_load
        os.chdir(old_cwd)
    routes_module = importlib.import_module("api.routes")
    explain_module = importlib.import_module("models_ml.explain")
    explain_module._bundle = bundle
    explain_module._explainer = shap.TreeExplainer(bundle["model"])
    return app_module.create_app(), routes_module


class FakeConnection:
    def close(self) -> None:
        return None


def base_payload() -> dict[str, Any]:
    payload: dict[str, Any] = {
        "face_caida": False,
        "braco_fraco": False,
        "fala_alterada": False,
        "equilibrio_alterado": False,
        "visao_alterada": False,
        "age": 50,
        "sexo": "prefiro_nao_dizer",
        "tempo_inicio_sintomas": "",
    }
    payload.update({column: False for column in SYMPTOMS})
    return payload


def endpoint_tests_and_latency(bundle: dict[str, Any]) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    app, routes = load_api_app(bundle)
    routes.get_connection = lambda: FakeConnection()
    routes.inserir_avaliacao = lambda connection, data: 1
    routes.listar_historico = lambda connection, limite=50: []
    client = app.test_client()
    ordinary = base_payload()
    positive = dict(ordinary, equilibrio_alterado=True)
    invalid_age = dict(ordinary, age=0)
    missing = dict(ordinary)
    missing.pop("chest_pain")
    invalid_sex = dict(ordinary, sexo="inválido")

    cases = [
        ("GET /health", "GET", "/health", None, 200, lambda response: response.get_json()),
        ("POST BE-FAST negativo", "POST", "/api/avaliar", ordinary, 201, lambda response: {"probabilidade_presente": response.get_json().get("probabilidade") is not None, "resultado": response.get_json().get("resultado_risco")}),
        ("POST BE-FAST positivo", "POST", "/api/avaliar", positive, 201, lambda response: {"emergência": response.get_json().get("resultado_risco") == "emergencia_fast", "probabilidade_nula": response.get_json().get("probabilidade") is None}),
        ("POST idade inválida", "POST", "/api/avaliar", invalid_age, 400, lambda response: response.get_json()),
        ("POST campo em falta", "POST", "/api/avaliar", missing, 400, lambda response: response.get_json()),
        ("POST sexo inválido", "POST", "/api/avaliar", invalid_sex, 400, lambda response: response.get_json()),
        ("GET /api/historico com BD falsa", "GET", "/api/historico", None, 200, lambda response: {"registos": len(response.get_json())}),
        ("POST /api/assistente pergunta vazia", "POST", "/api/assistente", {"pergunta": " "}, 400, lambda response: response.get_json()),
    ]
    rows: list[dict[str, Any]] = []
    for name, method, path, body, expected, inspect in cases:
        try:
            response = client.open(path, method=method, json=body)
            detail = inspect(response)
            rows.append(
                {
                    "Caso": name,
                    "HTTP esperado": expected,
                    "HTTP obtido": response.status_code,
                    "Passou": response.status_code == expected,
                    "Detalhe": json.dumps(detail, ensure_ascii=False),
                }
            )
        except Exception as error:
            rows.append(
                {
                    "Caso": name,
                    "HTTP esperado": expected,
                    "HTTP obtido": "FALHOU",
                    "Passou": False,
                    "Detalhe": f"{type(error).__name__}: {error}",
                }
            )

    online = client.get("/health").status_code == 200
    rows.append(
        {
            "Caso": "Offline e sincronização no navegador",
            "HTTP esperado": "NÃO EXECUTADO",
            "HTTP obtido": "NÃO EXECUTADO",
            "Passou": "NÃO EXECUTADO",
            "Detalhe": "NÃO EXECUTADO: requer navegador. Verificar: iniciar avaliação sem rede e confirmar regra BE-FAST local; confirmar probabilidade XGBoost local e apresentação do resultado; confirmar gravação no IndexedDB e estado pendente; recuperar rede e confirmar tentativa POST; verificar resposta bem-sucedida, marcação synced e ausência de duplicados; testar falha de sincronização e nova tentativa.",
        }
    )

    latency_rows: list[dict[str, Any]] = []
    predict_module = importlib.import_module("models_ml.predict")
    predictor = predict_module.prever_risco
    prediction_payload = base_payload()
    try:
        summary = timing_summary(lambda: predictor(prediction_payload))
        latency_rows.append({"Medição": "Predição backend em processo", **summary})
    except Exception as error:
        latency_rows.append({"Medição": "Predição backend em processo", "Estado": f"FALHOU: {type(error).__name__}: {error}"})

    if FRONTEND_MODEL.is_file() and shutil.which("node"):
        try:
            x = [0.0] * 16
            node_timing = node_eval(FRONTEND_MODEL, [x], timed=True)
            latency_rows.append(
                {
                    "Medição": "Modelo JavaScript no Node.js",
                    "Média (ms)": node_timing["mean"],
                    "Mediana (ms)": node_timing["median"],
                    "Percentil 95 (ms)": node_timing["p95"],
                    "Percentil 99 (ms)": node_timing["p99"],
                    "Chamadas medidas": node_timing["calls"],
                    "Aquecimento descartado": node_timing["warmup"],
                }
            )
        except Exception as error:
            latency_rows.append({"Medição": "Modelo JavaScript no Node.js", "Estado": f"FALHOU: {type(error).__name__}: {error}"})
    else:
        latency_rows.append({"Medição": "Modelo JavaScript no Node.js", "Estado": "NÃO EXECUTADO: Node.js ou ficheiro JS ausente"})

    try:
        def post_fake() -> None:
            response = client.post("/api/avaliar", json=ordinary)
            if response.status_code != 201:
                raise RuntimeError(f"HTTP inesperado: {response.status_code}")

        latency_rows.append({"Medição": "POST /api/avaliar via Flask test client (BD falsa)", **timing_summary(post_fake)})
    except Exception as error:
        latency_rows.append({"Medição": "POST /api/avaliar via Flask test client (BD falsa)", "Estado": f"FALHOU: {type(error).__name__}: {error}"})

    latency_rows.append(
        {
            "Medição": "POST HTTP a servidor local",
            "Estado": "NÃO MEDIDO: não foi verificado um servidor local ligado a uma base de testes; uma avaliação POST poderia gravar na base real.",
        }
    )
    return rows, latency_rows


def markdown_report(
    output: Path,
    csv_path: Path,
    split_counts: dict[str, dict[str, int]],
    smote_fractionals: int | None,
    target_cut: dict[str, Any] | None,
    pickle_comparison: dict[str, Any] | None,
    parity: dict[str, Any] | None,
    base_score: Any,
    api_rows: list[dict[str, Any]],
    latency_rows: list[dict[str, Any]],
    hardware_info: dict[str, str],
    tree_rules: str | None,
) -> None:
    lines = [
        "# Resultados do Capítulo IV — CuidaAVC",
        "",
        "Resultados gerados por execução do script; nenhum valor foi estimado ou preenchido manualmente.",
        f"",
        f"- Dataset: `{csv_path}`",
        f"- Execução: {time.strftime('%Y-%m-%d %H:%M:%S %z')}",
        f"- Semente de split/SMOTE/amostragem: 42; split estratificado 80/20.",
        f"- Python: {platform.python_version()}",
        f"- Tamanho treino/teste observado: {sum(split_counts.get('Treino', {}).values())} / {sum(split_counts.get('Teste', {}).values())}",
        "",
        "## Tabelas e figuras",
        "",
        "| Ficheiro | Conteúdo |",
        "|---|---|",
        "| `T4.2.csv` | Dimensão e classes por conjunto |",
        "| `T4.3.csv` | Prevalência dos sintomas por classe |",
        "| `F4.1.png` | Distribuição da idade por classe |",
        "| `T4.4.csv` | Métricas do teste ao limiar 0,50 |",
        "| `T4.5.csv` | Matrizes de confusão |",
        "| `F4.2.png` | Curvas ROC e precisão–sensibilidade |",
        "| `T4.6.csv` | Métricas sem cópia exacta no treino |",
        "| `T4.7.csv` | Sensibilidade/especificidade por limiar |",
        "| `T4.8.csv` | Ganho e SHAP médio absoluto |",
        "| `F4.3.png` | Resumo SHAP das dez variáveis principais |",
        "| `T4.9.csv` | Percentis da probabilidade prevista |",
        "| `T4.10.csv` | Proporções por nível de risco |",
        "| `F4.4.png` | Histograma das probabilidades |",
        "| `T4.11_paridade.csv`, `T4.11_latencia.csv`, `T4.11_testes_api.csv` | Validação do sistema |",
        "| `V1.csv`–`V4.csv` | Verificações adicionais |",
        "",
        "As imagens foram produzidas a 300 dpi, largura 6,5 polegadas, fonte Liberation Serif e paleta monocromática.",
        "Em T4.8, os dez registos apresentados são os maiores por ganho; a normalização percentual do ganho usa o total das 16 variáveis.",
        "",
        "## Reprodutibilidade e validação",
        "",
        f"- O modelo foi carregado de uma cópia temporária do pickle. SHA-256 original antes: `{PICKLE_HASH_BEFORE}`; depois: `{PICKLE_HASH_AFTER}`; inalterado: **{PICKLE_HASH_BEFORE == PICKLE_HASH_AFTER}**.",
        f"- Contagens pós-SMOTE nas 15 colunas sintomáticas que não são 0/1: **{smote_fractionals if smote_fractionals is not None else 'FALHOU'}**.",
        f"- Verificação de corte entre Stroke Risk (%) e o alvo: `{json.dumps(target_cut, ensure_ascii=False) if target_cut else 'FALHOU'}`.",
        f"- Base score efectivo do booster pickle: `{json.dumps(base_score, ensure_ascii=False) if base_score is not None else 'FALHOU/NÃO DISPONÍVEL'}`; é exactamente 0,5: **{base_score.get('é 0,5') if isinstance(base_score, dict) else 'NÃO DETERMINADO'}**.",
        f"- Comparação XGBoost pickle vs treino em memória: `{json.dumps(pickle_comparison, ensure_ascii=False) if pickle_comparison else 'FALHOU'}`.",
        f"- Paridade JavaScript: `{json.dumps(parity, ensure_ascii=False) if parity else 'FALHOU/NÃO EXECUTADA'}`.",
        f"- Hardware das medições: CPU {hardware_info['CPU']}; RAM {hardware_info['RAM']}; SO {hardware_info['Sistema operativo']}.",
        "- Chamadas de latência: 1 000 medidas por caminho, após 100 chamadas de aquecimento descartadas (salvo falha explicitada na tabela).",
        "- O endpoint foi testado via Flask test client com conexão, inserção e listagem de histórico substituídas por objectos/funções falsos; Gemini não foi chamado.",
        "- HTTP real: não medido, porque não foi confirmada uma instância com base de testes isolada.",
        "",
        "## Testes funcionais API",
        "",
        "| Caso | Esperado | Obtido | Passou |",
        "|---|---:|---:|---|",
    ]
    for row in api_rows:
        lines.append(f"| {row['Caso']} | {row['HTTP esperado']} | {row['HTTP obtido']} | {row['Passou']} |")
    lines.extend(["", "## Latência medida", "", "| Caminho | Média ms | Mediana ms | P95 ms | P99 ms | Estado |", "|---|---:|---:|---:|---:|---|"])
    for row in latency_rows:
        lines.append(
            f"| {row['Medição']} | {row.get('Média (ms)', 'NÃO MEDIDO')} | {row.get('Mediana (ms)', 'NÃO MEDIDO')} | {row.get('Percentil 95 (ms)', 'NÃO MEDIDO')} | {row.get('Percentil 99 (ms)', 'NÃO MEDIDO')} | {row.get('Estado', 'MEDIDO')} |"
        )
    lines.extend(["", "## Árvore de decisão — max_depth=3", "", "```text", tree_rules or "FALHOU: regras não disponíveis", "```", ""])
    lines.append("## ANOMALIAS")
    lines.append("")
    if not ANOMALIES:
        lines.append("Não foi detectada anomalia pelas verificações implementadas; isto não constitui validação clínica.")
    else:
        lines.extend(f"- {item}" for item in dict.fromkeys(ANOMALIES))
    if EXTERNAL_NOTES:
        lines.append("")
        lines.extend(f"- Validação de ambiente: {note}" for note in EXTERNAL_NOTES)
    lines.append("")
    (output / "RESULTADOS_CAP4.md").write_text("\n".join(lines), encoding="utf-8")


def run(csv_path: Path, output: Path, external_notes: list[str]) -> None:
    global PICKLE_HASH_BEFORE, PICKLE_HASH_AFTER, PICKLE_COPY
    EXTERNAL_NOTES.extend(external_notes)
    output.mkdir(parents=True, exist_ok=True)
    write_font_settings()

    if not csv_path.is_file():
        raise FileNotFoundError(f"Dataset não encontrado: {csv_path}")
    if not MODEL_PATH.is_file():
        raise FileNotFoundError(f"Modelo pickle não encontrado: {MODEL_PATH}")

    PICKLE_HASH_BEFORE = sha256(MODEL_PATH)
    temporary = tempfile.TemporaryDirectory(prefix="cuidaavc-pickle-")
    copied_model_path = Path(temporary.name) / "modelo_final.pkl"
    shutil.copy2(MODEL_PATH, copied_model_path)
    PICKLE_COPY = joblib.load(copied_model_path)

    try:
        original = pd.read_csv(csv_path)
        dataframe = original.rename(columns=COLUMN_RENAME_MAP)
        missing_columns = [column for column in FEATURE_COLUMNS + [TARGET_COLUMN] if column not in dataframe]
        if missing_columns:
            raise ValueError(f"Colunas em falta no CSV: {missing_columns}")
        x = dataframe[FEATURE_COLUMNS].copy()
        y = dataframe[TARGET_COLUMN].astype(int).copy()
        x_train, x_test, y_train, y_test = train_test_split(
            x, y, test_size=0.2, random_state=42, stratify=y
        )
        smote = SMOTE(random_state=42)
        x_train_resampled, y_train_resampled = smote.fit_resample(x_train, y_train)
        x_train_resampled = pd.DataFrame(x_train_resampled, columns=FEATURE_COLUMNS)
        y_train_resampled = pd.Series(y_train_resampled, name=TARGET_COLUMN)
        preprocessor = build_preprocessor()
        x_train_scaled = np.asarray(preprocessor.fit_transform(x_train_resampled))
        x_test_scaled = np.asarray(preprocessor.transform(x_test))
        system_preprocessor = PICKLE_COPY["preprocessor"]
        system_model = PICKLE_COPY["model"]
        system_test_scaled = np.asarray(system_preprocessor.transform(x_test))
        truth = y_test.to_numpy(dtype=int)

        split_counts: dict[str, dict[str, int]] = {}
        rows_t42 = []
        for label, target in (("Treino", y_train), ("Treino após SMOTE", y_train_resampled), ("Teste", y_test)):
            counts = {str(int(k)): int(v) for k, v in target.value_counts().sort_index().items()}
            split_counts[label] = counts
            rows_t42.append({"Conjunto": label, "n": len(target), "Classe 0": counts.get("0", 0), "Classe 1": counts.get("1", 0)})
        csv_write(output, "T4.2", rows_t42)

        rows_t43 = []
        for column in SYMPTOMS:
            for class_value in (0, 1):
                subset = dataframe.loc[dataframe[TARGET_COLUMN] == class_value, column]
                rows_t43.append({"Sintoma": LABELS[column], "Classe": class_value, "n classe": int(len(subset)), "Prevalência (%)": float(subset.mean() * 100)})
        csv_write(output, "T4.3", rows_t43)

        try:
            figure_f41(output, dataframe)
        except Exception as error:
            record_failure("F4.1", error)
            make_error_figure(output, "F4.1", error)

        models = get_models()
        trained: dict[str, Any] = {}
        for key in ("logistic_regression", "random_forest", "xgboost"):
            models[key].fit(x_train_scaled, y_train_resampled)
            trained[key] = models[key]

        predicted_models = {
            "Regressão Logística": predictions(trained["logistic_regression"], x_test_scaled)[1],
            "Floresta Aleatória": predictions(trained["random_forest"], x_test_scaled)[1],
            "XGBoost do sistema": predictions(system_model, system_test_scaled)[1],
        }
        memory_xgb_probability = predictions(trained["xgboost"], x_test_scaled)[1]
        PROBABILITIES.update(predicted_models)
        PROBABILITIES["XGBoost (treino em memória)"] = memory_xgb_probability

        metrics_rows = []
        for name, probability in predicted_models.items():
            row = metric_row(name, truth, probability)
            METRICS[name] = row
            metrics_rows.append(row)
        csv_write(output, "T4.4", metrics_rows)

        confusion_rows = [confusion_row(name, truth, probability) for name, probability in predicted_models.items()]
        csv_write(output, "T4.5", confusion_rows)

        try:
            figure_f42(output, truth, predicted_models)
        except Exception as error:
            record_failure("F4.2", error)
            make_error_figure(output, "F4.2", error)

        original_test = dataframe.loc[x_test.index]
        original_train = dataframe.loc[x_train.index]
        train_rows = original_train.drop_duplicates()
        test_copy_mask = original_test.merge(train_rows, how="left", on=list(dataframe.columns), indicator=True)["_merge"].eq("both").to_numpy()
        keep = ~test_copy_mask
        x_test_nocopy = x_test.iloc[np.flatnonzero(keep)]
        y_test_nocopy = y_test.iloc[np.flatnonzero(keep)]
        rows_t46 = []
        for name, model, transform in (
            ("Regressão Logística", trained["logistic_regression"], preprocessor),
            ("Floresta Aleatória", trained["random_forest"], preprocessor),
            ("XGBoost do sistema (pickle)", system_model, system_preprocessor),
        ):
            if len(x_test_nocopy):
                probability = predictions(model, np.asarray(transform.transform(x_test_nocopy)))[1]
                rows_t46.append(metric_row(name, y_test_nocopy, probability))
            else:
                rows_t46.append({"Modelo": name, "n": 0, "Estado": "NÃO EXECUTADO: subconjunto sem registos"})
        for row in rows_t46:
            row["Cópias exactas teste/treino"] = int(test_copy_mask.sum())
            row["n teste sem cópia"] = int(keep.sum())
        csv_write(output, "T4.6", rows_t46)

        xgb_prob = predicted_models["XGBoost do sistema"]
        rows_t47 = []
        for threshold in (0.10, 0.50, 0.90):
            pred = xgb_prob >= threshold
            tn, fp, fn, tp = confusion_matrix(truth, pred, labels=[0, 1]).ravel()
            rows_t47.append({"Limiar": threshold, "Sensibilidade (%)": float(tp / (tp + fn) * 100) if tp + fn else float("nan"), "Especificidade (%)": float(tn / (tn + fp) * 100) if tn + fp else float("nan"), "VP": int(tp), "VN": int(tn), "FP": int(fp), "FN": int(fn)})
        csv_write(output, "T4.7", rows_t47)

        sample = x_test.sample(n=min(1000, len(x_test)), random_state=42)
        sample_scaled = np.asarray(system_preprocessor.transform(sample))
        explainer = shap.TreeExplainer(system_model)
        shap_raw = explainer.shap_values(sample_scaled)
        if isinstance(shap_raw, list):
            shap_matrix = np.asarray(shap_raw[-1])
        else:
            shap_matrix = np.asarray(shap_raw)
            if shap_matrix.ndim == 3:
                shap_matrix = shap_matrix[:, :, -1]
        gain_map = system_model.get_booster().get_score(importance_type="gain")
        gains = np.array([float(gain_map.get(f"f{index}", 0.0)) for index in range(len(TRANSFORMED_COLUMNS))])
        gain_percent = gains / gains.sum() * 100 if gains.sum() else np.zeros_like(gains)
        shap_mean_abs = np.mean(np.abs(shap_matrix), axis=0)
        ranked = sorted(range(len(TRANSFORMED_COLUMNS)), key=lambda index: (gain_percent[index], shap_mean_abs[index]), reverse=True)
        selected = ranked[:10]
        rows_t48 = [
            {
                "Posição": position,
                "Variável": LABELS[TRANSFORMED_COLUMNS[index]],
                "Importância por ganho (%)": float(gain_percent[index]),
                "Média |SHAP|": float(shap_mean_abs[index]),
            }
            for position, index in enumerate(selected, start=1)
        ]
        csv_write(output, "T4.8", rows_t48)
        shap_sample_frame = pd.DataFrame(sample_scaled, columns=TRANSFORMED_COLUMNS)
        try:
            figure_f43(output, shap_matrix, shap_sample_frame, [TRANSFORMED_COLUMNS[index] for index in selected])
        except Exception as error:
            record_failure("F4.3", error)
            make_error_figure(output, "F4.3", error)

        percentile_values = np.percentile(xgb_prob, [5, 10, 25, 50, 75, 90, 95])
        csv_write(output, "T4.9", [{"Percentil": p, "Probabilidade (%)": float(value * 100)} for p, value in zip([5, 10, 25, 50, 75, 90, 95], percentile_values)])

        rows_t410 = []
        for scheme, low, high in (("Sistema (0,10/0,90)", 0.10, 0.90), ("Alternativa (0,40/0,70)", 0.40, 0.70)):
            levels = np.where(xgb_prob >= high, "alto", np.where(xgb_prob >= low, "moderado", "baixo"))
            for level in ("baixo", "moderado", "alto"):
                count = int(np.sum(levels == level))
                rows_t410.append({"Regra": scheme, "Nível": level, "n": count, "Proporção (%)": float(count / len(xgb_prob) * 100)})
        csv_write(output, "T4.10", rows_t410)
        try:
            figure_f44(output, xgb_prob)
        except Exception as error:
            record_failure("F4.4", error)
            make_error_figure(output, "F4.4", error)

        rows_v1: list[dict[str, Any]] = []
        synthetic = x_train_resampled.iloc[len(x_train) :][SYMPTOMS].to_numpy(dtype=float)
        fractional_count = int((~(np.isclose(synthetic, 0) | np.isclose(synthetic, 1))).sum())
        rows_v1.append({"Verificação": "Valores sintéticos SMOTE não binários nas 15 colunas sintomáticas", "n valores": fractional_count, "n linhas sintéticas": len(synthetic)})
        if fractional_count:
            ANOMALIES.append(f"SMOTE produziu {fractional_count} valores não binários nas colunas sintomáticas.")
        csv_write(output, "V1", rows_v1)

        class_one = dataframe.loc[y == 1, "stroke_risk_percent"] if "stroke_risk_percent" in dataframe else pd.Series(dtype=float)
        class_zero = dataframe.loc[y == 0, "stroke_risk_percent"] if "stroke_risk_percent" in dataframe else pd.Series(dtype=float)
        if len(class_one) and len(class_zero):
            minimum_one = float(class_one.min())
            maximum_zero = float(class_zero.max())
            maximum_one = float(class_one.max())
            minimum_zero = float(class_zero.min())
            cut_exists = maximum_zero < minimum_one or maximum_one < minimum_zero
            cut_rule = "classe 1 se percentagem >= ponto de corte" if maximum_zero < minimum_one else ("classe 1 se percentagem <= ponto de corte" if maximum_one < minimum_zero else "sem corte perfeito unidireccional")
            target_cut = {"mínimo classe 1": minimum_one, "máximo classe 0": maximum_zero, "máximo classe 1": maximum_one, "mínimo classe 0": minimum_zero, "alvo é corte perfeito": cut_exists, "regra": cut_rule}
        else:
            target_cut = None
        csv_write(output, "V2", [{"Verificação": "Relação Stroke Risk (%) / At Risk (Binary)", **(target_cut or {"Estado": "FALHOU: coluna de percentagem ausente ou classe vazia"})}])
        if target_cut and target_cut["alvo é corte perfeito"]:
            ANOMALIES.append(f"O alvo é separável por corte perfeito em Stroke Risk (%): {target_cut['regra']}.")

        decision_tree = DecisionTreeClassifier(max_depth=3, random_state=42)
        decision_tree.fit(x_train_scaled, y_train_resampled)
        tree_accuracy = float(accuracy_score(y_test, decision_tree.predict(x_test_scaled)))
        tree_rules = export_text(decision_tree, feature_names=TRANSFORMED_LABELS, decimals=4)
        csv_write(output, "V3", [{"max_depth": 3, "Exatidão no teste": tree_accuracy, "n treino após SMOTE": len(y_train_resampled), "n teste": len(y_test), "Regras": tree_rules}])

        library_rows = []
        for label, distribution in (("Python", None), ("pandas", "pandas"), ("numpy", "numpy"), ("scikit-learn", "scikit-learn"), ("xgboost", "xgboost"), ("imbalanced-learn", "imbalanced-learn"), ("shap", "shap"), ("matplotlib", "matplotlib")):
            library_rows.append({"Biblioteca": label, "Versão": platform.python_version() if distribution is None else version(distribution)})
        csv_write(output, "V4", library_rows)

        comparison = {
            "diferença absoluta máxima probabilidade": float(np.max(np.abs(xgb_prob - memory_xgb_probability))),
            "diferença absoluta média probabilidade": float(np.mean(np.abs(xgb_prob - memory_xgb_probability))),
            "igual até tolerância 1e-7": bool(np.allclose(xgb_prob, memory_xgb_probability, atol=1e-7, rtol=0)),
        }
        stored_metrics = PICKLE_COPY.get("metrics", {})
        comparison["métricas pickle guardadas"] = stored_metrics
        if not comparison["igual até tolerância 1e-7"]:
            ANOMALIES.append("As probabilidades do XGBoost do pickle diferem do XGBoost treinado em memória.")
        metric_differences = {}
        recomputed = metric_row("XGBoost do sistema", truth, xgb_prob)
        stored_map = {"accuracy": "Exatidão", "precision": "Precisão", "recall": "Sensibilidade", "f1": "F1", "auc": "AUC-ROC"}
        for source_key, result_key in stored_map.items():
            if source_key in stored_metrics and result_key in recomputed:
                metric_differences[source_key] = float(recomputed[result_key] - stored_metrics[source_key])
        comparison["diferença métricas teste vs guardadas"] = metric_differences
        if any(abs(value) > 1e-7 for value in metric_differences.values()):
            ANOMALIES.append("Métricas reavaliadas no teste diferem das métricas guardadas no pickle.")
        csv_write(output, "comparacao_xgboost", [{"Item": key, "Valor": json.dumps(value, ensure_ascii=False) if isinstance(value, (dict, list)) else value} for key, value in comparison.items()])

        base_score = None
        base_score_number = None
        try:
            config = json.loads(system_model.get_booster().save_config())
            def find_base_score(value: Any) -> Any:
                if isinstance(value, dict):
                    for key, child in value.items():
                        if key == "base_score":
                            return child
                        found = find_base_score(child)
                        if found is not None:
                            return found
                elif isinstance(value, list):
                    for child in value:
                        found = find_base_score(child)
                        if found is not None:
                            return found
                return None
            base_score = find_base_score(config)
            if isinstance(base_score, str):
                numbers = re.findall(r"[-+]?(?:\d*\.\d+|\d+\.?\d*)(?:[eE][-+]?\d+)?", base_score)
                if numbers:
                    base_score_number = float(numbers[0])
            elif isinstance(base_score, (int, float)):
                base_score_number = float(base_score)
        except Exception as error:
            record_failure("base_score", error)
        if base_score_number is not None:
            base_score = {"valor efectivo": base_score, "valor numérico": base_score_number, "é 0,5": bool(np.isclose(base_score_number, 0.5))}

        parity: dict[str, Any] | None = None
        if FRONTEND_MODEL.is_file() and shutil.which("node"):
            sample_indices = x_test.sample(n=min(200, len(x_test)), random_state=42).index
            parity_input = x_test.loc[sample_indices]
            normalized_age_mean = 50.03900426351258
            normalized_age_std = 21.019447081291176
            node_matrix = []
            for _, row in parity_input.iterrows():
                node_matrix.append([(float(row["age"]) - normalized_age_mean) / normalized_age_std] + [float(row[column]) for column in SYMPTOMS])
            node_probs = np.asarray(node_eval(FRONTEND_MODEL, node_matrix)["probabilities"], dtype=float)
            pickle_probs = predictions(system_model, np.asarray(system_preprocessor.transform(parity_input)))[1]
            differences = np.abs(node_probs - pickle_probs)
            parity = {"n": len(node_probs), "diferença absoluta máxima": float(differences.max()), "diferença absoluta média": float(differences.mean())}
            if differences.max() > 1e-5:
                ANOMALIES.append("A paridade entre pickle e modelo JavaScript falhou (diferença máxima superior a 1e-5).")
        else:
            parity = {"estado": "NÃO EXECUTADO: frontend JS ou Node.js ausente"}
        frontend_hash = sha256(FRONTEND_MODEL) if FRONTEND_MODEL.is_file() else "AUSENTE"
        backend_hash = sha256(BACKEND_MODEL_JS) if BACKEND_MODEL_JS.is_file() else "AUSENTE"
        parity["SHA-256 frontend/lib/stroke-model-export.js"] = frontend_hash
        parity["SHA-256 backend/models_ml/stroke_model_export.js"] = backend_hash
        parity["hashes iguais"] = frontend_hash == backend_hash if backend_hash != "AUSENTE" else "NÃO COMPARÁVEL: artefacto backend ausente"
        if backend_hash == "AUSENTE":
            ANOMALIES.append("O artefacto backend/models_ml/stroke_model_export.js não existe; comparação SHA-256 indisponível.")
        csv_write(output, "T4.11_paridade", [{"Métrica": key, "Valor": json.dumps(value, ensure_ascii=False) if isinstance(value, (dict, list)) else value} for key, value in parity.items()])

        hardware_info = hardware()
        sample_payload = base_payload()
        api_rows, latency_rows = endpoint_tests_and_latency(PICKLE_COPY)
        for row in api_rows:
            if row.get("Passou") is False:
                ANOMALIES.append(f"Teste funcional {row['Caso']}: esperado HTTP {row['HTTP esperado']}, obtido {row['HTTP obtido']} ({row['Detalhe']}).")
        for row in latency_rows:
            if str(row.get("Estado", "")).startswith("FALHOU"):
                ANOMALIES.append(f"Medição {row['Medição']}: {row['Estado']}.")
        csv_write(output, "T4.11_testes_api", api_rows)
        csv_write(output, "T4.11_latencia", latency_rows + [{"Medição": f"Hardware — {key}", "Estado": value} for key, value in hardware_info.items()])

        for row in metrics_rows:
            if row["AUC-ROC"] >= 0.999999:
                ANOMALIES.append(f"AUC-ROC de {row['Modelo']} igual ou praticamente igual a 1,0 no dataset sintético.")
        if target_cut and target_cut["alvo é corte perfeito"]:
            ANOMALIES.append("O alvo binário apresenta corte perfeito em Stroke Risk (%); interpretar desempenho do modelo com cautela.")

        rows_t411 = [
            {"Validação": "Paridade pickle/JavaScript", "Resultado": json.dumps(parity, ensure_ascii=False)},
            {"Validação": "Integridade SHA-256 pickle", "Resultado": f"antes={PICKLE_HASH_BEFORE}; depois={PICKLE_HASH_AFTER}; inalterado={PICKLE_HASH_BEFORE == PICKLE_HASH_AFTER}"},
        ]
        csv_write(output, "T4.11", rows_t411)
        PICKLE_HASH_AFTER = sha256(MODEL_PATH)
        if PICKLE_HASH_BEFORE != PICKLE_HASH_AFTER:
            ANOMALIES.append("O SHA-256 do pickle original mudou durante a execução.")

        markdown_report(output, csv_path, split_counts, fractional_count, target_cut, comparison, parity, base_score, api_rows, latency_rows, hardware_info, tree_rules)
    except Exception as error:
        record_failure("execução principal", error)
        (output / "RESULTADOS_CAP4.md").write_text(
            "# Resultados do Capítulo IV — CuidaAVC\n\n"
            f"FALHOU: {type(error).__name__}: {error}\n\n"
            "## ANOMALIAS\n\n"
            + "\n".join(f"- {name}: {message}" for name, message in TASK_ERRORS)
            + "\n",
            encoding="utf-8",
        )
        raise
    finally:
        PICKLE_HASH_AFTER = sha256(MODEL_PATH)
        temporary.cleanup()
        if PICKLE_HASH_BEFORE != PICKLE_HASH_AFTER:
            ANOMALIES.append("O SHA-256 do pickle original mudou durante a execução.")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--csv", type=Path, default=DEFAULT_CSV, help="Caminho para o dataset CSV (também aceita dados reais).")
    parser.add_argument("--output-dir", type=Path, default=DEFAULT_OUTPUT, help="Pasta para os resultados gerados.")
    parser.add_argument("--environment-note", action="append", default=[], help="Nota de validação de ambiente a incluir no relatório; repetível.")
    return parser.parse_args()


if __name__ == "__main__":
    arguments = parse_args()
    run(arguments.csv.resolve(), arguments.output_dir.resolve(), arguments.environment_note)