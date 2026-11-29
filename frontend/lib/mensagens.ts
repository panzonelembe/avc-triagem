import type { EmergenciaContacto } from "@/lib/avc"

export const MENSAGENS_RISCO: Record<string, string> = {
  emergencia_fast:
    "Sinais compatíveis com AVC detectados (critério BE-FAST positivo). " +
    "Procure atendimento médico de EMERGÊNCIA imediatamente — ligue para " +
    "os serviços de emergência ou dirija-se à unidade hospitalar mais " +
    "próxima. Cada minuto conta.",
  alto:
    "Risco elevado de AVC identificado pelo sistema. Recomenda-se procurar " +
    "avaliação médica com urgência, mesmo que os sintomas pareçam leves.",
  moderado:
    "Risco moderado identificado. Recomenda-se agendar consulta médica nos " +
    "próximos dias e continuar a observar a evolução dos sintomas.",
  baixo:
    "Risco baixo no momento desta avaliação. Continue a monitorizar sintomas " +
    "e a manter hábitos saudáveis: pratique exercício regular, evite " +
    "tabaco e excesso de sal, e controle a pressão arterial e o açúcar " +
    "no sangue - estes são os principais factores de risco modificáveis " +
    "de AVC.",
}

export const DISCLAIMER_PADRAO =
  "Esta é uma ferramenta de apoio à triagem inicial e não substitui " +
  "avaliação, diagnóstico ou tratamento por um médico ou neurologista."

export const NUMEROS_EMERGENCIA: Record<string, EmergenciaContacto> = {
  emergencia_fast: {
    numero: "111",
    servico: "CISP",
    motivo: "Resposta mais rápida - situação de emergência extrema.",
    prioridade: "critica",
  },
  alto: {
    numero: "112",
    servico: "INEMA",
    motivo: "Situação a tender para emergência - contacto recomendado.",
    prioridade: "alta",
  },
  moderado: {
    numero: "112",
    servico: "INEMA",
    motivo: "Situação a tender para emergência - contacto recomendado.",
    prioridade: "media",
  },
}

export function obterMensagem(resultadoRisco: string): string {
  return (
    MENSAGENS_RISCO[resultadoRisco] ??
    "Não foi possível determinar uma recomendação. Procure um profissional de saúde."
  )
}

export function obterNumeroEmergencia(resultadoRisco: string): EmergenciaContacto | null {
  return NUMEROS_EMERGENCIA[resultadoRisco] ?? null
}

