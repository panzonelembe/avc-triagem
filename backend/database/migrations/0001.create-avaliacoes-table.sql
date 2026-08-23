-- Tabela principal: guarda cada avaliação de triagem submetida via formulário
CREATE TABLE avaliacoes (
    id SERIAL PRIMARY KEY,

    -- Critérios FAST (regra clínica, não entra no modelo de ML)
    face_caida BOOLEAN NOT NULL DEFAULT FALSE,
    braco_fraco BOOLEAN NOT NULL DEFAULT FALSE,
    fala_alterada BOOLEAN NOT NULL DEFAULT FALSE,
    tempo_inicio_sintomas VARCHAR(50),  -- ex: "menos de 1h", "1-3h", "mais de 3h"

    -- Sintomas usados como features do modelo (nomes batem com o dataset)
    chest_pain BOOLEAN NOT NULL DEFAULT FALSE,
    shortness_of_breath BOOLEAN NOT NULL DEFAULT FALSE,
    irregular_heartbeat BOOLEAN NOT NULL DEFAULT FALSE,
    fatigue_weakness BOOLEAN NOT NULL DEFAULT FALSE,
    dizziness BOOLEAN NOT NULL DEFAULT FALSE,
    swelling_edema BOOLEAN NOT NULL DEFAULT FALSE,
    pain_neck_jaw_shoulder_back BOOLEAN NOT NULL DEFAULT FALSE,
    excessive_sweating BOOLEAN NOT NULL DEFAULT FALSE,
    persistent_cough BOOLEAN NOT NULL DEFAULT FALSE,
    nausea_vomiting BOOLEAN NOT NULL DEFAULT FALSE,
    high_blood_pressure BOOLEAN NOT NULL DEFAULT FALSE,
    chest_discomfort_activity BOOLEAN NOT NULL DEFAULT FALSE,
    cold_hands_feet BOOLEAN NOT NULL DEFAULT FALSE,
    snoring_sleep_apnea BOOLEAN NOT NULL DEFAULT FALSE,
    anxiety_feeling_of_doom BOOLEAN NOT NULL DEFAULT FALSE,
    age INTEGER NOT NULL,

    -- Resultado gerado pelo nosso sistema (não é input do utilizador)
    resultado_risco VARCHAR(20) NOT NULL,   -- 'baixo' | 'moderado' | 'alto' | 'emergencia_fast'
    probabilidade FLOAT,                     -- probabilidade dada pelo modelo (0.0 a 1.0)
    fonte_alerta VARCHAR(20) NOT NULL,       -- 'modelo_ml' | 'regra_fast'

    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);