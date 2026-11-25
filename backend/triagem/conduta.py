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


def montar_tags(alarme: bool, anticoagulante: bool, sangramento_ativo: bool) -> list[str]:
    tags = []
    if alarme:
        tags.append("suspeita_hemorragica")
    if anticoagulante:
        tags.append("anticoagulacao")
    if sangramento_ativo:
        tags.append("sangramento_ativo")
    return tags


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

