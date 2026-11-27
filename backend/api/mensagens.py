"""
Mapeia cada categoria de resultado_risco para uma mensagem accionável e,
quando aplicável, para o número de emergência nacional recomendado.

Lógica dos números (Angola):
- CISP (111): resposta mais rápida - reservado para a situação mais
  extrema (emergência FAST positiva).
- INEMA (112): recomendado para os casos que "tendem" para a emergência
  (alto e moderado), mas não são o caso mais crítico/imediato.

NOTA: confirmar estes números e esta lógica de atribuição com a
orientadora do projecto - foi a interpretação da mensagem dela, não uma
fonte oficial verificada.
"""

MENSAGENS_RISCO = {
    "emergencia_fast": (
        "Sinais compatíveis com AVC detectados (critério BE-FAST positivo). "
        "Procure atendimento médico de EMERGÊNCIA imediatamente — ligue para "
        "os serviços de emergência ou dirija-se à unidade hospitalar mais "
        "próxima. Cada minuto conta."
    ),
    "alto": (
        "Risco elevado de AVC identificado pelo sistema. Recomenda-se procurar "
        "avaliação médica com urgência, mesmo que os sintomas pareçam leves."
    ),
    "moderado": (
        "Risco moderado identificado. Recomenda-se agendar consulta médica nos "
        "próximos dias e continuar a observar a evolução dos sintomas."
    ),
    "baixo": (
        "Risco baixo no momento desta avaliação. Continue a monitorizar sintomas "
        "e a manter hábitos saudáveis: pratique exercício regular, evite "
        "tabaco e excesso de sal, e controle a pressão arterial e o açúcar "
        "no sangue - estes são os principais factores de risco modificáveis "
        "de AVC."
    ),
}

DISCLAIMER_PADRAO = (
    "Esta é uma ferramenta de apoio à triagem inicial e não substitui "
    "avaliação, diagnóstico ou tratamento por um médico ou neurologista."
)

# Números de emergência recomendados por nível de risco.
# "baixo" não tem número - não faz sentido accionar emergência nesse caso.
NUMEROS_EMERGENCIA = {
    "emergencia_fast": {
        "numero": "111",
        "servico": "CISP",
        "motivo": "Resposta mais rápida - situação de emergência extrema.",
        "prioridade": "critica",
    },
    "alto": {
        "numero": "112",
        "servico": "INEMA",
        "motivo": "Situação a tender para emergência - contacto recomendado.",
        "prioridade": "alta",
    },
    "moderado": {
        "numero": "112",
        "servico": "INEMA",
        "motivo": "Situação a tender para emergência - contacto recomendado.",
        "prioridade": "media",
    },
}


def obter_mensagem(resultado_risco: str) -> str:
    return MENSAGENS_RISCO.get(
        resultado_risco,
        "Não foi possível determinar uma recomendação. Procure um profissional de saúde.",
    )


def obter_numero_emergencia(resultado_risco: str) -> dict | None:
    """Devolve o número de emergência recomendado, ou None (ex: risco baixo)."""
    return NUMEROS_EMERGENCIA.get(resultado_risco)