"""
Teste de caso-ouro do modelo de predição de AVC.

Data: 2026-11-24
SHA-256 do artefato (.pkl): d3c5c3e7e0b2be10e45639d5e57e7c6df86363eeed0127b99ccb26dbd3f98e5a
Interpretador da linha de base: Python 3.10.12 (Linux x86_64)

Caso clínico fixo:
  - Idade: 67 anos
  - Sintomas presentes: tontura (dizziness), hipertensão (high_blood_pressure), fadiga/fraqueza (fatigue_weakness)
  - Demais 12 sintomas ausentes (False)
"""

import pytest
from models_ml.predict import prever_risco

PROBABILIDADE_ESPERADA = 0.0014
RISCO_ESPERADO = "baixo"
TOLERANCIA = 1e-6


def test_caso_ouro_predicao():
    payload = {
        "age": 67,
        "dizziness": True,
        "high_blood_pressure": True,
        "fatigue_weakness": True,
        "chest_pain": False,
        "shortness_of_breath": False,
        "irregular_heartbeat": False,
        "swelling_edema": False,
        "pain_neck_jaw_shoulder_back": False,
        "excessive_sweating": False,
        "persistent_cough": False,
        "nausea_vomiting": False,
        "chest_discomfort_activity": False,
        "cold_hands_feet": False,
        "snoring_sleep_apnea": False,
        "anxiety_feeling_of_doom": False,
    }

    resultado_risco, prob = prever_risco(payload)

    assert resultado_risco == RISCO_ESPERADO
    assert abs(prob - PROBABILIDADE_ESPERADA) <= TOLERANCIA

