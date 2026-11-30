"""
Ferramenta de análise da distribuição de probabilidades do modelo XGBoost sobre
todo o dataset de treino/teste (70 000 linhas). Mantida no repositório para
auditoria e calibração dos limiares de decisão.
"""

import joblib
import numpy as np
import pandas as pd

from models_ml.preprocessing import COLUMN_RENAME_MAP, DATASET_PATH, FEATURE_COLUMNS

artefacto = joblib.load("models_ml/modelo_final.pkl")
model = artefacto["model"]
preprocessor = artefacto["preprocessor"]

df = pd.read_csv(DATASET_PATH).rename(columns=COLUMN_RENAME_MAP)
X = df[FEATURE_COLUMNS]
probs = model.predict_proba(preprocessor.transform(X))[:, 1]

print(f"Total de linhas no CSV: {len(probs)}")
print(f"Mínimo: {probs.min():.6f}")
print(f"Máximo: {probs.max():.6f}")
for p in [10, 25, 50, 60, 70, 75, 80, 85, 90, 95, 99]:
    print(f"Percentil {p:>2}: {np.percentile(probs, p):.6f}")

for lim in [0.10, 0.50, 0.90]:
    prop = (probs > lim).mean()
    print(f"Proporção > {lim:.2f}: {prop:.4%} ({int((probs > lim).sum())}/{len(probs)})")

