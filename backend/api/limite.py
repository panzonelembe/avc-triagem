"""Limitador em memória por IP. Suficiente para uma instância única."""
import time
from collections import defaultdict, deque

JANELA_SEG = 60
MAX_POR_JANELA = 6
MAX_POR_DIA = 80

_eventos: dict[str, deque] = defaultdict(deque)


def permitir(ip: str) -> tuple[bool, str | None]:
    agora = time.time()
    fila = _eventos[ip]
    while fila and agora - fila[0] > 86400:
        fila.popleft()
    recentes = sum(1 for t in fila if agora - t <= JANELA_SEG)
    if recentes >= MAX_POR_JANELA:
        return False, "Muitas perguntas em pouco tempo. Aguarde um minuto."
    if len(fila) >= MAX_POR_DIA:
        return False, "Limite diário de perguntas atingido. Consulte as perguntas frequentes."
    fila.append(agora)
    return True, None

