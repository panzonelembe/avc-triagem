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