"""
Sinais de alarme de AVC que NÃO pertencem ao BE-FAST.

O BE-FAST é enviesado para isquemia. Hemorragia subaracnóidea e hemorragias
intraparenquimatosas costumam se apresentar com cefaleia súbita e intensa,
perda de consciência ou convulsão, muitas vezes sem déficit focal - e passam
o BE-FAST inteiro. Por isso estes três campos são regra determinística de
disparo, não feature do modelo.

Ressalva documentada: convulsão e perda de consciência são imitadores de AVC
(epilepsia, síncope). Na triagem o falso-positivo é aceitável.
"""

CAMPOS_ALARME = (
    "cefaleia_subita_intensa",
    "perda_consciencia",
    "convulsao",
)

ROTULOS = {
    "cefaleia_subita_intensa": "cefaleia súbita e intensa",
    "perda_consciencia": "perda de consciência",
    "convulsao": "convulsão",
}

NOTA_HEMORRAGICA = (
    "Cefaleia súbita e intensa levanta suspeita de AVC hemorrágico - "
    "não é excluída por BE-FAST negativo."
)


def alarme_positivo(dados: dict) -> bool:
    return any(dados.get(campo) is True for campo in CAMPOS_ALARME)


def explicar_alarme(dados: dict) -> list[str]:
    return [ROTULOS[c] for c in CAMPOS_ALARME if dados.get(c) is True]


def nota_hemorragica(dados: dict) -> str | None:
    if dados.get("cefaleia_subita_intensa") is True:
        return NOTA_HEMORRAGICA
    return None

