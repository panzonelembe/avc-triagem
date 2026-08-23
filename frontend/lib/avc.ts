export const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:5000"


export type Screen = "welcome" | "wizard" | "loading" | "result" | "history" | "dashboard" | "informacao"

export type RiskLevel = "emergencia_fast" | "alto" | "moderado" | "baixo"
export type AlertSource = "regra_fast" | "modelo_ml"

export type BooleanField =
  // Step 1 - BE-FAST
  | "face_caida"
  | "braco_fraco"
  | "fala_alterada"
  | "equilibrio_alterado"
  | "visao_alterada"
  // Step 2 - heart & circulation
  | "chest_pain"
  | "irregular_heartbeat"
  | "high_blood_pressure"
  | "chest_discomfort_activity"
  | "cold_hands_feet"
  // Step 3 - breathing & energy
  | "shortness_of_breath"
  | "fatigue_weakness"
  | "snoring_sleep_apnea"
  | "persistent_cough"
  | "excessive_sweating"
  // Step 4 - other signs
  | "dizziness"
  | "swelling_edema"
  | "pain_neck_jaw_shoulder_back"
  | "nausea_vomiting"
  | "anxiety_feeling_of_doom"

export type Sexo = "masculino" | "feminino" | "prefiro_nao_dizer"

export const SEXO_OPTIONS: { value: Sexo; label: string }[] = [
  { value: "masculino", label: "Masculino" },
  { value: "feminino", label: "Feminino" },
  { value: "prefiro_nao_dizer", label: "Prefiro não dizer" },
]

export type WizardState = Record<BooleanField, boolean> & {
  tempo_inicio_sintomas: string
  age: number | ""
  sexo: Sexo | ""
}

export const BEFAST_FIELDS: BooleanField[] = [
  "face_caida",
  "braco_fraco",
  "fala_alterada",
  "equilibrio_alterado",
  "visao_alterada",
]

// Backwards-compatible alias.
export const FAST_FIELDS = BEFAST_FIELDS

export const TEMPO_OPTIONS = [
  "Menos de 1 hora",
  "1-3 horas",
  "3-6 horas",
  "Mais de 6 horas",
  "Não sei",
] as const

export function createInitialWizardState(): WizardState {
  return {
    face_caida: false,
    braco_fraco: false,
    fala_alterada: false,
    equilibrio_alterado: false,
    visao_alterada: false,
    chest_pain: false,
    irregular_heartbeat: false,
    high_blood_pressure: false,
    chest_discomfort_activity: false,
    cold_hands_feet: false,
    shortness_of_breath: false,
    fatigue_weakness: false,
    snoring_sleep_apnea: false,
    persistent_cough: false,
    excessive_sweating: false,
    dizziness: false,
    swelling_edema: false,
    pain_neck_jaw_shoulder_back: false,
    nausea_vomiting: false,
    anxiety_feeling_of_doom: false,
    tempo_inicio_sintomas: "",
    age: "",
    sexo: "",
  }
}

export interface EmergenciaContacto {
  numero: "111" | "112" | string
  servico: "CISP" | "INEMA" | string
  motivo: string
  prioridade: "critica" | "alta" | "media"
}

export interface AssessmentResult {
  id?: number | string
  resultado_risco: RiskLevel
  mensagem: string
  probabilidade: number | null
  fonte_alerta: AlertSource
  disclaimer: string
  fatores_contribuintes: string[]
  sintomas_adicionais: string[]
  explicacao_narrativa: string
  emergencia_contacto: EmergenciaContacto | null
  // When computed locally (no network) this flag will be set to true.
  calculado_offline?: boolean
}

export interface HistoryEntry extends AssessmentResult {
  id?: number | string
  created_at: string
  age: number
  sexo?: Sexo | string | null
}

export interface RiskConfig {
  level: RiskLevel
  label: string
  short: string
  color: string // css variable token name (without var())
  soft: string
  fg: string
}

export const RISK_CONFIG: Record<RiskLevel, RiskConfig> = {
  emergencia_fast: {
    level: "emergencia_fast",
    label: "Emergência",
    short: "Emergência",
    color: "var(--risk-emergency)",
    soft: "var(--risk-emergency-soft)",
    fg: "var(--risk-emergency-foreground)",
  },
  alto: {
    level: "alto",
    label: "Risco Alto",
    short: "Alto",
    color: "var(--risk-high)",
    soft: "var(--risk-high-soft)",
    fg: "var(--risk-high-foreground)",
  },
  moderado: {
    level: "moderado",
    label: "Risco Moderado",
    short: "Moderado",
    color: "var(--risk-moderate)",
    soft: "var(--risk-moderate-soft)",
    fg: "var(--risk-moderate-foreground)",
  },
  baixo: {
    level: "baixo",
    label: "Risco Baixo",
    short: "Baixo",
    color: "var(--risk-low)",
    soft: "var(--risk-low-soft)",
    fg: "var(--risk-low-foreground)",
  },
}

export function getRiskConfig(level: RiskLevel | string): RiskConfig {
  return RISK_CONFIG[level as RiskLevel] ?? RISK_CONFIG.baixo
}

export function buildPayload(state: WizardState) {
  const { age, ...rest } = state
  return {
    ...rest,
    age: typeof age === "number" ? age : Number(age),
  }
}

// Attempt to submit to network with a short timeout and fall back to the
// local predictor. The function also persists every completed assessment to
// local IndexedDB (see `local-history.ts`) and marks whether the result was
// calculated offline using `calculado_offline`.
export async function submitAssessment(state: WizardState): Promise<AssessmentResult> {
  const payload = buildPayload(state)

  // If browser knows it's offline, skip network attempt early.
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    const { preverRiscoLocal } = await import("@/lib/prever-local")
    const resultado = (await preverRiscoLocal(payload)) as AssessmentResult
    resultado.calculado_offline = true
    // Save locally as not yet synced.
    const { saveAssessment } = await import("@/lib/local-history")
    await saveAssessment(resultado, payload, false)
    return resultado
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 5000)
  try {
    const res = await fetch(`${API_BASE}/api/avaliar`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    })

    if (!res.ok) {
      throw new Error(`Erro do servidor (${res.status})`)
    }

    const result = (await res.json()) as AssessmentResult
    // Persist server result as already synced.
    const { saveAssessment } = await import("@/lib/local-history")
    await saveAssessment(result, payload, true)
    return result
  } catch (err) {
    // Network failed or timed out — fall back to local predictor (lazy import).
    try {
      const { preverRiscoLocal } = await import("@/lib/prever-local")
      const resultado = (await preverRiscoLocal(payload)) as AssessmentResult
      resultado.calculado_offline = true
      const { saveAssessment } = await import("@/lib/local-history")
      await saveAssessment(resultado, payload, false)
      return resultado
    } catch (inner) {
      throw err instanceof Error ? err : new Error(String(err))
    }
  } finally {
    clearTimeout(timer)
  }
}

export async function fetchHistory(): Promise<HistoryEntry[]> {
  const res = await fetch(`${API_BASE}/api/historico`)
  if (!res.ok) {
    throw new Error(`Erro do servidor (${res.status})`)
  }
  const data = await res.json()
  return Array.isArray(data) ? (data as HistoryEntry[]) : []
}

export interface AssistantResponse {
  resposta?: string
  erro?: string
}

/**
 * Asks the backend assistant a question. Rejects on offline, timeout (~20s),
 * non-200 responses, or a payload without a usable "resposta" — callers should
 * treat any rejection as "assistant unavailable" and fall back to the FAQ.
 */
export async function askAssistant(pergunta: string, timeoutMs = 20000): Promise<string> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    throw new Error("offline")
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(`${API_BASE}/api/assistente`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pergunta }),
      signal: controller.signal,
    })
    if (!res.ok) throw new Error(`assistant unavailable (${res.status})`)
    const data = (await res.json()) as AssistantResponse
    if (!data.resposta) throw new Error(data.erro || "assistant unavailable")
    return data.resposta
  } finally {
    clearTimeout(timer)
  }
}

export function formatDate(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return new Intl.DateTimeFormat("pt-PT", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d)
}
