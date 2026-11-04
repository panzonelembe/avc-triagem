"""
Carrega o dataset de risco de AVC, normaliza os nomes de colunas para
o mesmo padrão usado na API/base de dados (snake_case), separa
features do alvo, e faz o split treino/teste.
"""

import pandas as pd
from sklearn.model_selection import train_test_split

DATASET_PATH = "data/stroke_risk_dataset.csv"

# Nomes originais do CSV -> nomes usados no resto do projecto (mesmos da tabela `avaliacoes`)
COLUMN_RENAME_MAP = {
    "Chest Pain": "chest_pain",
    "Shortness of Breath": "shortness_of_breath",
    "Irregular Heartbeat": "irregular_heartbeat",
    "Fatigue & Weakness": "fatigue_weakness",
    "Dizziness": "dizziness",
    "Swelling (Edema)": "swelling_edema",
    "Pain in Neck/Jaw/Shoulder/Back": "pain_neck_jaw_shoulder_back",
    "Excessive Sweating": "excessive_sweating",
    "Persistent Cough": "persistent_cough",
    "Nausea/Vomiting": "nausea_vomiting",
    "High Blood Pressure": "high_blood_pressure",
    "Chest Discomfort (Activity)": "chest_discomfort_activity",
    "Cold Hands/Feet": "cold_hands_feet",
    "Snoring/Sleep Apnea": "snoring_sleep_apnea",
    "Anxiety/Feeling of Doom": "anxiety_feeling_of_doom",
    "Age": "age",
    "Stroke Risk (%)": "stroke_risk_percent",  # NÃO entra como feature - ver aviso abaixo
    "At Risk (Binary)": "at_risk",
}

# Estas são exactamente as colunas que o formulário/API vai enviar (ver SYMPTOM_COLUMNS
# em database/queries.py + "age"). A ORDEM importa: tem de ser sempre a mesma entre
# treino e previsão, senão o modelo interpreta os valores errados.
FEATURE_COLUMNS = [
    "chest_pain",
    "shortness_of_breath",
    "irregular_heartbeat",
    "fatigue_weakness",
    "dizziness",
    "swelling_edema",
    "pain_neck_jaw_shoulder_back",
    "excessive_sweating",
    "persistent_cough",
    "nausea_vomiting",
    "high_blood_pressure",
    "chest_discomfort_activity",
    "cold_hands_feet",
    "snoring_sleep_apnea",
    "anxiety_feeling_of_doom",
    "age",
]

TARGET_COLUMN = "at_risk"

# IMPORTANTE: "stroke_risk_percent" (Stroke Risk %) fica de fora de FEATURE_COLUMNS
# de propósito. Está fortemente correlacionada com o alvo (provavelmente foi usada
# para DERIVAR o "At Risk (Binary)"), então usá-la como feature seria vazamento de
# dados (data leakage) - o modelo pareceria excelente no teste mas não aprenderia
# nada generalizável sobre os sintomas reais.


def load_dataset(path: str = DATASET_PATH) -> pd.DataFrame:
    df = pd.read_csv(path)
    df = df.rename(columns=COLUMN_RENAME_MAP)
    return df


def split_features_target(df: pd.DataFrame) -> tuple[pd.DataFrame, pd.Series]:
    X = df[FEATURE_COLUMNS].copy()
    y = df[TARGET_COLUMN].copy()
    return X, y


def load_and_split(
    path: str = DATASET_PATH, test_size: float = 0.2, random_state: int = 42
):
    """
    Devolve X_train, X_test, y_train, y_test já prontos para treino.
    stratify=y garante que a proporção de casos "em risco" é igual no
    treino e no teste (importante mesmo o dataset sendo ~balanceado).
    """
    df = load_dataset(path)
    X, y = split_features_target(df)
    return train_test_split(
        X, y, test_size=test_size, random_state=random_state, stratify=y
    )


if __name__ == "__main__":
    X_train, X_test, y_train, y_test = load_and_split()

    print(f"Total de linhas no dataset: {len(X_train) + len(X_test)}")
    print(f"Treino: {X_train.shape[0]} linhas | Teste: {X_test.shape[0]} linhas")
    print(f"Nº de features: {X_train.shape[1]} -> {list(X_train.columns)}")
    print("\nDistribuição do alvo no treino (proporção):")
    print(y_train.value_counts(normalize=True))
    print("\nDistribuição do alvo no teste (proporção):")
    print(y_test.value_counts(normalize=True))
    print("\nPrimeiras linhas de X_train:")
    print(X_train.head())