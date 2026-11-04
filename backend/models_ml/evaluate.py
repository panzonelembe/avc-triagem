"""
Funções para avaliar e comparar modelos de classificação de risco de AVC.
Prioridade: recall (sensibilidade) > AUC > F1 > accuracy, porque num
sistema de alerta clínico é pior deixar passar um caso de risco real
do que gerar um falso alarme.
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