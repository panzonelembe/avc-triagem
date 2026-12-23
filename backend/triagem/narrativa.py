"""Narrativa explicativa: o que empurrou o resultado e por qual motor."""

ABERTURA_MOTOR = {
    "regra_alarme": "O resultado veio de uma regra de alarme, que tem precedência sobre o modelo.",
    "regra_fast": "O resultado veio do critério clínico BE-FAST, que tem precedência sobre o modelo.",
    "modelo_ml": "O BE-FAST e os sinais de alarme foram negativos, então o resultado veio do modelo estatístico.",
}

DIRECAO = {
    "acima": "a favor de evento cerebrovascular",
    "abaixo": "contra evento cerebrovascular",
}

FAIXA_PROB = (
    (0.90, "muito alta"),
    (0.50, "alta"),
    (0.10, "intermediária"),
    (0.0, "baixa"),
)

ROTULO_JANELA = {
    "critico": "dentro da janela de trombólise",
    "trombectomia_ideal": "na janela de trombectomia, fora da trombólise",
    "trombectomia_limite": "no limite da janela clássica de trombectomia",
    "janela_estendida": "na janela estendida, dependente de imagem",
    "indeterminado": "com início indeterminado, dependente de imagem",
    "suporte": "fora das janelas de reperfusão",
}


# Baixo/moderado só acontecem com BE-FAST e alarme negativos: falar em
# trombólise ou trombectomia aqui contradiz o resultado.
RESULTADOS_SEM_SINAIS_AGUDOS = ("baixo", "moderado")
JANELA_NEUTRA = (
    "sem sinais BE-FAST nem de alarme, as janelas de tratamento de emergência "
    "não se aplicam a esta triagem"
)


def _pontos(n: int) -> str:
    return f"{n} ponto" if n == 1 else f"{n} pontos"


def _faixa(p: float) -> str:
    for limite, rotulo in FAIXA_PROB:
        if p >= limite:
            return rotulo
    return "baixa"


def narrativa(
    fonte: str,
    resultado: str,
    fatores: list[str],
    direcoes: dict[str, str] | None,
    probabilidade: float | None,
    janela: dict,
    basal_fatores: list[str],
    basal_pontos: int,
) -> str:
    partes = [ABERTURA_MOTOR[fonte]]

    if fonte == "modelo_ml" and probabilidade is not None:
        partes.append(
            f"O modelo devolveu probabilidade {probabilidade:.4f} ({_faixa(probabilidade)})."
        )
        if 0.10 <= probabilidade < 0.90:
            partes.append(
                "Este valor está na zona intermediária: o modelo não é conclusivo, e a "
                "decisão clínica deve pesar mais do que a probabilidade."
            )
        if fatores and direcoes:
            acima = [f for f in fatores if direcoes.get(f) == "acima"]
            abaixo = [f for f in fatores if direcoes.get(f) == "abaixo"]
            if acima:
                partes.append("Puxaram para cima: " + "; ".join(acima) + ".")
            if abaixo:
                partes.append("Puxaram para baixo: " + "; ".join(abaixo) + ".")
        elif fatores:
            partes.append("Fatores que mais pesaram: " + "; ".join(fatores) + ".")

    if basal_fatores:
        partes.append(
            f"O histórico somou {_pontos(basal_pontos)} de risco basal ({'; '.join(basal_fatores)}), "
            "que só eleva o piso e nunca reduz."
        )

    if resultado in RESULTADOS_SEM_SINAIS_AGUDOS:
        partes.append(f"Quanto à janela: {JANELA_NEUTRA}.")
    else:
        partes.append(f"Quanto à janela: {ROTULO_JANELA[janela['estado']]}.")
    if janela.get("aviso"):
        partes.append(janela["aviso"])

    if resultado == "baixo":
        partes.append(
            "Risco baixo não exclui AVC: se os sintomas piorarem ou surgirem novos sinais, repetir a triagem."
        )
    return " ".join(partes)

