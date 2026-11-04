SYMPTOM_COLUMNS = [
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
]


def inserir_avaliacao(conn, dados: dict) -> int:
    colunas_sintomas = ", ".join(SYMPTOM_COLUMNS)
    placeholders_sintomas = ", ".join(["%s"] * len(SYMPTOM_COLUMNS))
    valores_sintomas = [dados[col] for col in SYMPTOM_COLUMNS]

    sql = f"""
        INSERT INTO avaliacoes (
            face_caida, braco_fraco, fala_alterada, equilibrio_alterado,
            visao_alterada, tempo_inicio_sintomas, sexo,
            {colunas_sintomas},
            age, resultado_risco, probabilidade, fonte_alerta
        )
        VALUES (
            %s, %s, %s, %s, %s, %s, %s,
            {placeholders_sintomas},
            %s, %s, %s, %s
        )
        RETURNING id
    """

    valores = (
        [
            dados["face_caida"],
            dados["braco_fraco"],
            dados["fala_alterada"],
            dados["equilibrio_alterado"],
            dados["visao_alterada"],
            dados.get("tempo_inicio_sintomas"),
            dados.get("sexo"),
        ]
        + valores_sintomas
        + [
            dados["age"],
            dados["resultado_risco"],
            dados.get("probabilidade"),
            dados["fonte_alerta"],
        ]
    )

    with conn.cursor() as cur:
        cur.execute(sql, valores)
        novo_id = cur.fetchone()["id"]
    conn.commit()
    return novo_id


def listar_historico(conn, limite: int = 50) -> list[dict]:
    sql = """
        SELECT id, face_caida, braco_fraco, fala_alterada, equilibrio_alterado,
               visao_alterada, tempo_inicio_sintomas, sexo, age,
               resultado_risco, probabilidade, fonte_alerta, created_at
        FROM avaliacoes
        ORDER BY created_at DESC
        LIMIT %s
    """
    with conn.cursor() as cur:
        cur.execute(sql, (limite,))
        return cur.fetchall()