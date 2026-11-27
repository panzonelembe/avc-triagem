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

COLUNAS_TABELA = frozenset({
    "face_caida", "braco_fraco", "fala_alterada", "equilibrio_alterado",
    "visao_alterada", "tempo_inicio_sintomas", "sexo", "age",
    "resultado_risco", "probabilidade", "fonte_alerta", "versao_modelo",
    "risco_basal_pontos", "anticoagulante", "sangramento_ativo",
    "cefaleia_subita_intensa", "perda_consciencia", "convulsao",
    "historico_outros", "farmacos_quais", "drogas_quais", "alcool",
    "tabagismo", "sedentarismo", "excesso_sal", "drogas", "estresse",
    "fam_avc_ait", "fam_hta", "fam_dm", "fam_anemia_falciforme",
    "fam_trombopatia", "fam_malformacao_vascular",
    "pes_avc_ait", "pes_hta", "pes_dm", "pes_anemia_falciforme",
    "pes_trombopatia", "pes_hiv", "pes_vdrl", "pes_dislipidemia",
    "pes_estenose_carotidea", "pes_cardiopatia_isquemica",
    "pes_fibrilacao_atrial", "pes_estenose_renal", "pes_uso_farmacos",
    "tempo_inicio_tipo", "inicio_em", "ultima_vez_visto_bem_em",
    "janela_estado", "janela_minutos", "device_id",
} | frozenset(SYMPTOM_COLUMNS))


def _achatar(dados: dict) -> dict:
    plano = {}
    for chave, valor in dados.items():
        if isinstance(valor, dict):
            plano.update(valor)
        else:
            plano[chave] = valor
    return plano


def inserir_avaliacao(conn, dados: dict) -> int:
    registro = {
        k: v for k, v in _achatar(dados).items() if k in COLUNAS_TABELA
    }
    if not registro:
        raise ValueError("nenhuma coluna reconhecida no payload")

    colunas = list(registro)
    placeholders = ", ".join(["%s"] * len(colunas))
    sql = (
        f"INSERT INTO avaliacoes ({', '.join(colunas)}) "
        f"VALUES ({placeholders}) RETURNING id"
    )

    with conn.cursor() as cur:
        cur.execute(sql, [registro[c] for c in colunas])
        novo_id = cur.fetchone()["id"]
    conn.commit()
    return novo_id


def listar_historico(conn, device_id: str, limite: int = 50) -> list[dict]:
    sql = """
        SELECT id, face_caida, braco_fraco, fala_alterada, equilibrio_alterado,
               visao_alterada, tempo_inicio_sintomas, sexo, age,
               resultado_risco, probabilidade, fonte_alerta,
               to_char(created_at, 'YYYY-MM-DD"T"HH24:MI:SSOF') AS created_at,
               tempo_inicio_tipo, janela_estado, janela_minutos,
               NULLIF(to_char(inicio_em, 'YYYY-MM-DD"T"HH24:MI:SSOF'), '') AS inicio_em,
               risco_basal_pontos,
               anticoagulante, sangramento_ativo, cefaleia_subita_intensa,
               perda_consciencia, convulsao
        FROM avaliacoes
        WHERE device_id = %s
        ORDER BY created_at DESC
        LIMIT %s
    """
    with conn.cursor() as cur:
        cur.execute(sql, (device_id, limite))
        return cur.fetchall()
