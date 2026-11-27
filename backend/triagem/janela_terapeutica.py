"""
Classifica o tempo desde o início dos sintomas em nível de prioridade e
elegibilidade terapêutica.

Base clínica:
  - Trombólise intravenosa: janela padrão de 4,5 h (270 min).
  - Trombectomia mecânica: janela padrão de 6 h (360 min); janela estendida
    até 24 h (1440 min) somente com imagem de perfusão, em oclusão de grande
    vaso.
  - AVC do sono (wake-up): o relógio conta a partir da ÚLTIMA VEZ VISTO BEM.
    Com esse dado o caso é classificado normalmente - wake-up dentro de 4,5 h
    da última vez visto bem permanece elegível a trombólise. Sem esse dado o
    caso NÃO é rebaixado: vira indeterminado-elegível, porque só a imagem
    decide.

Aritmética pura: sem banco, sem rede, sem estado. Exige espelho idêntico em
TypeScript para o caminho offline (frontend/lib/janela-terapeutica.ts).
"""

from datetime import datetime, timezone

LIMIAR_TROMBOLISE_MIN = 270     # 4,5 h
LIMIAR_TROMBECTOMIA_MIN = 360   # 6 h
LIMIAR_ESTENDIDO_MIN = 1440     # 24 h

MARCOS_MIN = (
    (270, "4h30 — limite da trombólise venosa"),
    (360, "6h — limite clássico da trombectomia"),
    (480, "8h — limite de protocolos antigos de trombectomia"),
    (1440, "24h — limite da janela estendida, só com imagem de perfusão"),
)


def marcos(minutos: int | None) -> dict:
    """Marcos já cruzados e o próximo marco. minutos None => todos pendentes."""
    cruzados, proximo = [], None
    for limite, rotulo in MARCOS_MIN:
        if minutos is not None and minutos >= limite:
            cruzados.append({"minuto": limite, "rotulo": rotulo})
        elif proximo is None:
            proximo = {
                "minuto": limite,
                "rotulo": rotulo,
                "faltam": None if minutos is None else limite - minutos,
            }
    return {"cruzados": cruzados, "proximo": proximo}

TIPO_EXATO = "exato"
TIPO_ACORDOU_ASSIM = "acordou_assim"
TIPO_DESCONHECIDO = "desconhecido"
TIPOS_VALIDOS = {TIPO_EXATO, TIPO_ACORDOU_ASSIM, TIPO_DESCONHECIDO}

MENSAGENS = {
    "critico": (
        "Início há 4,5 h ou menos. Elegível a trombólise intravenosa e a "
        "trombectomia. Diga à equipa a hora exata em que os sintomas começaram."
    ),
    "trombectomia_ideal": (
        "Início entre 4,5 h e 6 h. A janela de trombólise venosa passou, mas "
        "ainda está na janela ideal de trombectomia mecânica. Vá agora."
    ),
    "janela_estendida": (
        "Início entre 6 h e 24 h. Ainda há janela estendida de trombectomia "
        "para oclusão de grande vaso, dependente de exame de imagem. Procure "
        "atendimento agora."
    ),
    "indeterminado": (
        "Hora de início desconhecida. Só o exame de imagem decide a conduta, "
        "então o caso continua urgente. Informe a última vez em que a pessoa "
        "foi vista bem - isso permite calcular a janela."
    ),
    "suporte": (
        "Início há mais de 24 h. Fora das janelas de reperfusão. Ainda assim "
        "exige avaliação médica, para investigação da causa e prevenção de "
        "recorrência."
    ),
}


def _parse_iso(valor: str) -> datetime:
    """Converte ISO-8601 em datetime com fuso. Levanta ValueError se inválido."""
    if valor.endswith("Z"):
        valor = valor[:-1] + "+00:00"
    momento = datetime.fromisoformat(valor)
    if momento.tzinfo is None:
        momento = momento.replace(tzinfo=timezone.utc)
    return momento


def _resultado(estado, minutos, base, prioridade, aviso=None) -> dict:
    return {
        "estado": estado,
        "nivel": {
            "critico": 1,
            "trombectomia_ideal": 2,
            "janela_estendida": 3,
            "indeterminado": 3,
            "suporte": 4,
        }[estado],
        "prioridade": prioridade,
        "minutos_desde_inicio": minutos,
        "base_calculo": base,
        "trombolise_possivel": estado == "critico",
        "trombectomia_possivel": estado in (
            "critico",
            "trombectomia_ideal",
            "janela_estendida",
            "indeterminado",
        ),
        "mensagem": MENSAGENS[estado],
        "aviso": aviso,
        "marcos": marcos(minutos),
    }


def classificar(
    tipo: str,
    inicio_iso: str | None = None,
    ultima_vez_visto_bem_iso: str | None = None,
    agora: datetime | None = None,
) -> dict:
    """
    Devolve a classificação da janela terapêutica.

    tipo:
      "exato"          -> exige inicio_iso
      "acordou_assim"  -> usa ultima_vez_visto_bem_iso se houver; senão indeterminado
      "desconhecido"   -> sempre indeterminado
    """
    if tipo not in TIPOS_VALIDOS:
        raise ValueError(f"tipo inválido: {tipo!r} — use um de {sorted(TIPOS_VALIDOS)}")

    agora = agora or datetime.now(timezone.utc)

    referencia = None
    base = "desconhecido"

    if tipo == TIPO_EXATO:
        if not inicio_iso:
            raise ValueError("tipo 'exato' exige inicio_iso")
        referencia, base = _parse_iso(inicio_iso), "inicio_exato"
    elif tipo == TIPO_ACORDOU_ASSIM and ultima_vez_visto_bem_iso:
        referencia, base = _parse_iso(ultima_vez_visto_bem_iso), "ultima_vez_visto_bem"

    if referencia is None:
        return _resultado("indeterminado", None, "desconhecido", "alta")

    minutos = int((agora - referencia).total_seconds() // 60)

    aviso = None
    if minutos < 0:
        aviso = "Início no futuro - verifique o relógio do dispositivo."
        minutos = 0

    if minutos <= LIMIAR_TROMBOLISE_MIN:
        return _resultado("critico", minutos, base, "critica", aviso)
    if minutos <= LIMIAR_TROMBECTOMIA_MIN:
        return _resultado("trombectomia_ideal", minutos, base, "alta", aviso)
    if minutos <= LIMIAR_ESTENDIDO_MIN:
        return _resultado("janela_estendida", minutos, base, "media", aviso)
    return _resultado("suporte", minutos, base, "investigacao", aviso)

