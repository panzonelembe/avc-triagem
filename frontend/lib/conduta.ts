import type { RiskLevel } from "@/lib/avc"

export const ORDEM_RISCO: RiskLevel[] = ["baixo", "moderado", "alto", "emergencia_fast"]

export function aplicarPiso(resultado: RiskLevel, pisoVal: "alto" | "moderado" | null): RiskLevel {
  if (pisoVal === null) return resultado
  if (ORDEM_RISCO.indexOf(pisoVal) > ORDEM_RISCO.indexOf(resultado)) return pisoVal
  return resultado
}

export function montarTags(
  cefaleiaSubita: boolean,
  anticoagulante: boolean,
  sangramentoAtivo: boolean,
  janelaEstado?: string | null,
  age?: number | null,
): string[] {
  const tags: string[] = []
  // Só a cefaleia súbita e intensa sugere hemorragia. Convulsão e perda de
  // consciência isoladas disparam a emergência, mas não esta etiqueta.
  if (cefaleiaSubita) tags.push("suspeita_hemorragica")
  if (anticoagulante) tags.push("anticoagulacao")
  if (sangramentoAtivo) tags.push("sangramento_ativo")
  if (janelaEstado === "suporte") tags.push("fora_da_janela")
  if (age != null && age < 16) tags.push("pediatrico")
  return tags
}

export function avisoPediatrico(age: number | null): string | null {
  if (age === null || age >= 16) return null
  return (
    "Idade pediátrica: o modelo foi treinado em população adulta, então a " +
    "probabilidade é aproximada. Os sinais de alarme, o BE-FAST e o risco " +
    "basal continuam válidos."
  )
}

export function ajustarMensagem(mensagem: string, janelaEstado: string): string {
  if (janelaEstado !== "suporte") return mensagem
  return mensagem.replace(
    "Cada minuto conta.",
    "Já passaram mais de 24 h: a janela de reperfusão fechou, mas a " +
      "avaliação médica continua necessária para investigar a causa e " +
      "prevenir recorrência.",
  )
}

export function narrativaAlarme(presentes: string[]): string {
  const sinais = presentes.join("; ")
  return (
    "Este resultado foi classificado como EMERGÊNCIA por sinais de alarme " +
    `que não pertencem ao BE-FAST: ${sinais}. Estes sinais são reconhecidos ` +
    "em AVC, sobretudo hemorrágico, e não são excluídos por BE-FAST negativo."
  )
}

export function avisoTerapeutico(anticoagulante: boolean, sangramentoAtivo: boolean): string | null {
  if (sangramentoAtivo && anticoagulante) {
    return (
      "Sangramento ativo em uso de anticoagulante: a trombólise " +
      "provavelmente está contraindicada. Informe o fármaco e a última dose."
    )
  }
  if (sangramentoAtivo) {
    return "Sangramento ativo: a trombólise pode estar contraindicada."
  }
  if (anticoagulante) {
    return (
      "Uso de anticoagulante: a trombólise pode estar contraindicada. " +
      "Informe o fármaco e a última dose."
    )
  }
  return null
}

