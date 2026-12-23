"""
Compõe tags e avisos terapêuticos que acompanham o resultado. Não substitui a
mensagem base de mensagens.py - acrescenta informação.
"""

ORDEM_RISCO = ["baixo", "moderado", "alto", "emergencia_fast"]


def aplicar_piso(resultado: str, piso: str | None) -> str:
    """Eleva o resultado ao piso, se o piso for maior. Nunca reduz."""
    if piso is None:
        return resultado
    if ORDEM_RISCO.index(piso) > ORDEM_RISCO.index(resultado):
        return piso
    return resultado


def montar_tags(
    cefaleia_subita: bool,
    anticoagulante: bool,
    sangramento_ativo: bool,
    janela_estado: str | None = None,
    age: int | None = None,
) -> list[str]:
    tags = []
    # Só a cefaleia súbita e intensa sugere hemorragia. Convulsão e perda de
    # consciência isoladas disparam a emergência, mas não esta etiqueta.
    if cefaleia_subita:
        tags.append("suspeita_hemorragica")
    if anticoagulante:
        tags.append("anticoagulacao")
    if sangramento_ativo:
        tags.append("sangramento_ativo")
    if janela_estado == "suporte":
        tags.append("fora_da_janela")
    if age is not None and age < 16:
        tags.append("pediatrico")
    return tags


def aviso_pediatrico(age: int | None) -> str | None:
    if age is None or age >= 16:
        return None
    return (
        "Idade pediátrica: o modelo foi treinado em população adulta, então a "
        "probabilidade é aproximada. Os sinais de alarme, o BE-FAST e o risco "
        "basal continuam válidos."
    )


def ajustar_mensagem(mensagem: str, janela_estado: str) -> str:
    """Fora das janelas de reperfusão não há 'minuto a contar'."""
    if janela_estado != "suporte":
        return mensagem
    return mensagem.replace(
        "Cada minuto conta.",
        "Já passaram mais de 24 h: a janela de reperfusão fechou, mas a "
        "avaliação médica continua necessária para investigar a causa e "
        "prevenir recorrência.",
    )


def narrativa_alarme(presentes: list[str]) -> str:
    sinais = "; ".join(presentes)
    return (
        "Este resultado foi classificado como EMERGÊNCIA por sinais de alarme "
        f"que não pertencem ao BE-FAST: {sinais}. Estes sinais são reconhecidos "
        "em AVC, sobretudo hemorrágico, e não são excluídos por BE-FAST negativo."
    )


def aviso_terapeutico(anticoagulante: bool, sangramento_ativo: bool) -> str | None:
    if sangramento_ativo and anticoagulante:
        return (
            "Sangramento ativo em uso de anticoagulante: a trombólise "
            "provavelmente está contraindicada. Informe o fármaco e a última dose."
        )
    if sangramento_ativo:
        return "Sangramento ativo: a trombólise pode estar contraindicada."
    if anticoagulante:
        return (
            "Uso de anticoagulante: a trombólise pode estar contraindicada. "
            "Informe o fármaco e a última dose."
        )
    return None

