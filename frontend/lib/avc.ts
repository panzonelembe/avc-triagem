import { obterDeviceId } from "@/lib/device-id"
import type { Janela, TipoInicio } from "@/lib/janela-terapeutica"
import { CAMPOS_ALARME, type CampoAlarme } from "@/lib/sinais-alarme"

export const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? ""

export type Screen = "welcome" | "wizard" | "loading" | "result" | "history" | "dashboard" | "informacao"

export type RiskLevel = "emergencia_fast" | "alto" | "moderado" | "baixo"
export type AlertSource = "regra_fast" | "regra_alarme" | "modelo_ml"

export const CAMPOS_BEFAST = [
  "equilibrio_alterado",
  "visao_alterada",
  "face_caida",
  "braco_fraco",
  "fala_alterada",
] as const

export const CAMPOS_SINTOMA = [
  "chest_pain",
  "shortness_of_breath",
  "irregular_heartbeat",
  "fatigue_weakness",
  "dizziness",
  "swelling_edema",
  "pain_neck_jaw_shoulder_back",
  "excessive_sweating",
  "persistent_cough",
  "nausea_vomiting",
  "chest_discomfort_activity",
  "cold_hands_feet",
  "snoring_sleep_apnea",
  "anxiety_feeling_of_doom",
] as const

export { CAMPOS_ALARME, type CampoAlarme }

export type CampoBefast = (typeof CAMPOS_BEFAST)[number]
export type CampoSintoma = (typeof CAMPOS_SINTOMA)[number]

export type Befast = Record<CampoBefast, boolean>
export type Sintomas = Record<CampoSintoma, boolean>

export type Historico = {
  pes_hta?: boolean
  pes_avc_ait?: boolean
  pes_fibrilacao_atrial?: boolean
  pes_estenose_carotidea?: boolean
  pes_anemia_falciforme?: boolean
  pes_trombopatia?: boolean
  pes_cardiopatia_isquemica?: boolean
  pes_dislipidemia?: boolean
  pes_dm?: boolean
  pes_hiv?: boolean
  pes_vdrl?: boolean
  pes_estenose_renal?: boolean
  pes_uso_farmacos?: boolean
  fam_avc_ait?: boolean
  fam_malformacao_vascular?: boolean
  tabagismo?: boolean
  sedentarismo?: boolean
  excesso_sal?: boolean
  drogas?: boolean
  estresse?: boolean
  alcool?: "baixo" | "medio" | "alto"
}

export interface TempoInicio {
  tipo: TipoInicio
  inicio_iso: string | null
  ultima_vez_visto_bem_iso: string | null
}

export type Sexo = "masculino" | "feminino" | "prefiro_nao_dizer"

export const SEXO_OPTIONS: { value: Sexo; label: string }[] = [
  { value: "masculino", label: "Masculino" },
  { value: "feminino", label: "Feminino" },
  { value: "prefiro_nao_dizer", label: "Prefiro não dizer" },
]

/**
 * Na emergência rápida (algum sinal BE-FAST ou de alarme = Sim) o contexto é
 * opcional: tempo_inicio, age e sexo podem ir a null. Na triagem completa
 * continuam obrigatórios (a API devolve 400 se faltarem).
 */
export interface Payload {
  modo: "rapida" | "completa"
  device_id: string
  befast: Befast
  tempo_inicio: TempoInicio | null
  age: number | null
  sexo: Sexo | null
  anticoagulante: boolean
  sangramento_ativo: boolean
  cefaleia_subita_intensa: boolean
  perda_consciencia: boolean
  convulsao: boolean
  sintomas?: Sintomas
  historico?: Historico
}

export function temSinalUrgente(p: Pick<Payload, "befast" | CampoAlarme>): boolean {
  return CAMPOS_BEFAST.some((c) => p.befast?.[c] === true) || CAMPOS_ALARME.some((c) => p[c] === true)
}

export interface EmergenciaContacto {
  numero: "111" | "112" | string
  servico: "CISP" | "INEMA" | string
  motivo: string
  prioridade: "critica" | "alta" | "media"
}

export interface RiscoBasal {
  pontos: number
  fatores: string[]
  piso_aplicado: "alto" | "moderado" | null
}

export interface SinaisAlarmeResult {
  positivo: boolean
  presentes: string[]
  nota: string | null
}

export interface AssessmentResult {
  id?: number | string | null
  resultado_risco: RiskLevel
  mensagem: string
  probabilidade: number | null
  fonte_alerta: AlertSource
  disclaimer: string
  fatores_contribuintes: string[]
  sintomas_adicionais: string[]
  explicacao_narrativa: string
  emergencia_contacto: EmergenciaContacto | null
  janela_terapeutica: Janela
  risco_basal: RiscoBasal
  sinais_alarme: SinaisAlarmeResult
  tags: string[]
  aviso_terapeutico: string | null
  aviso_pediatrico: string | null
  // When computed locally (no network) this flag will be set to true.
  calculado_offline?: boolean
}

export interface HistoryEntry extends AssessmentResult {
  id?: number | string | null
  created_at: string
  age: number | null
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

/**
 * O servidor recusou os dados (HTTP 4xx, ex.: 400/422 de validação). Não é
 * falha de rede: não se calcula offline, para o bug não ficar escondido.
 */
export class AvaliacaoRejeitadaError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.name = "AvaliacaoRejeitadaError"
    this.status = status
  }
}

async function calcularOffline(body: Payload): Promise<AssessmentResult> {
  const { preverLocal } = await import("@/lib/prever-local")
  const resultado = await preverLocal(body)
  const { saveAssessment } = await import("@/lib/local-history")
  await saveAssessment(resultado, body, false)
  return resultado
}

function temResultado(data: unknown): data is AssessmentResult {
  return typeof data === "object" && data !== null && "resultado_risco" in data
}

/**
 * Envia a avaliação. O cálculo local (prever-local) só entra quando o
 * servidor não responde de forma útil: sem rede, timeout (5 s) ou erro 5xx
 * sem resultado no corpo. Erros 4xx lançam AvaliacaoRejeitadaError.
 */
export async function submitAssessment(payload: Payload): Promise<AssessmentResult> {
  const body: Payload = {
    ...payload,
    device_id: payload.device_id || obterDeviceId(),
  }

  // If browser knows it's offline, skip network attempt early.
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return calcularOffline(body)
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 5000)
  let res: Response
  let data: unknown
  try {
    res = await fetch(`${API_BASE}/api/avaliar`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    })
    data = await res.json().catch(() => null)
  } catch (err) {
    // Falha de rede ou timeout: cálculo local.
    try {
      return await calcularOffline(body)
    } catch {
      throw err instanceof Error ? err : new Error(String(err))
    }
  } finally {
    clearTimeout(timer)
  }

  if (res.status >= 400 && res.status < 500) {
    const erro =
      typeof data === "object" && data !== null && "erro" in data && typeof data.erro === "string"
        ? data.erro
        : null
    throw new AvaliacaoRejeitadaError(
      erro ? `O servidor recusou os dados da avaliação: ${erro}` : `O servidor recusou os dados da avaliação (HTTP ${res.status}).`,
      res.status,
    )
  }

  if (res.ok && temResultado(data)) {
    const { saveAssessment } = await import("@/lib/local-history")
    await saveAssessment(data, body, true)
    return data
  }

  // 503 com resultado no corpo: a avaliação foi feita, só a BD falhou.
  if (res.status === 503 && temResultado(data)) {
    const result503 = { ...data, id: null }
    const { saveAssessment } = await import("@/lib/local-history")
    await saveAssessment(result503, body, false)
    return result503
  }

  // 5xx sem resultado válido (ou resposta ilegível): cálculo local.
  try {
    return await calcularOffline(body)
  } catch {
    throw new Error(`Erro do servidor (${res.status})`)
  }
}

export async function fetchHistory(): Promise<HistoryEntry[]> {
  const res = await fetch(`${API_BASE}/api/historico?device_id=${encodeURIComponent(obterDeviceId())}`)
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

/** Uma mensagem anterior da conversa, enviada para dar contexto às perguntas de seguimento. */
export interface MensagemConversa {
  papel: "utilizador" | "assistente"
  texto: string
}

export class AssistantRateLimitError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "AssistantRateLimitError"
  }
}

/**
 * Asks the backend assistant a question. Rejects on offline, timeout (~25s),
 * non-200 responses, or a payload without a usable "resposta" — callers should
 * treat any rejection as "assistant unavailable" and fall back to the FAQ.
 * O backend responde sempre em menos de ~20 s (cadeia de modelos com prazo).
 */
export async function askAssistant(
  pergunta: string,
  historico: MensagemConversa[] = [],
  timeoutMs = 25000,
): Promise<string> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    throw new Error("offline")
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(`${API_BASE}/api/assistente`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pergunta, historico, device_id: obterDeviceId() }),
      signal: controller.signal,
    })
    if (res.status === 429) {
      const errData = (await res.json().catch(() => ({}))) as AssistantResponse
      throw new AssistantRateLimitError(
        errData.erro || "Limite de perguntas atingido. Aguarde um minuto e tente novamente.",
      )
    }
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
