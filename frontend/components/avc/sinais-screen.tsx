"use client"

import { useEffect, useRef, useState } from "react"
import { useReducedMotion } from "framer-motion"
import {
  Accessibility,
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BatteryLow,
  Brain,
  Check,
  CloudLightning,
  Droplets,
  Dumbbell,
  Eye,
  Footprints,
  Frown,
  type LucideIcon,
  Moon,
  Orbit,
  PersonStanding,
  ShieldAlert,
  Smile,
  Snowflake,
  Speech,
  Stethoscope,
  Wind,
} from "lucide-react"
import {
  type Befast,
  type CampoAlarme,
  type CampoBefast,
  type CampoSintoma,
  CAMPOS_ALARME,
  CAMPOS_BEFAST,
  CAMPOS_SINTOMA,
  type Historico,
  type Payload,
  SEXO_OPTIONS,
  type Sexo,
  type Sintomas,
  type TempoInicio,
} from "@/lib/avc"
import { obterDeviceId } from "@/lib/device-id"
import { ROTULOS as ROTULOS_HISTORICO } from "@/lib/historico"
import type { TipoInicio } from "@/lib/janela-terapeutica"
import { guardarRascunhoTriagem, lerRascunhoTriagem, limparRascunhoTriagem } from "@/lib/rascunho-triagem"
import { Button } from "@/components/ui/button"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

type TriState = boolean | null

const BEFAST_DEFS: { field: CampoBefast; label: string; desc: string; icon: LucideIcon }[] = [
  { field: "equilibrio_alterado", label: "Equilíbrio", desc: "Perda súbita de equilíbrio ou coordenação", icon: Accessibility },
  { field: "visao_alterada", label: "Visão", desc: "Perda de visão súbita ou visão turva/dupla", icon: Eye },
  { field: "face_caida", label: "Face", desc: "Rosto caído ou assimétrico de um lado", icon: Smile },
  { field: "braco_fraco", label: "Braço", desc: "Fraqueza ou dormência num braço", icon: Dumbbell },
  { field: "fala_alterada", label: "Fala", desc: "Fala enrolada, arrastada ou incompreensível", icon: Speech },
]

const ALARME_DEFS: { field: CampoAlarme; label: string; icon: LucideIcon }[] = [
  { field: "cefaleia_subita_intensa", label: "Dor de cabeça súbita e intensa", icon: CloudLightning },
  { field: "perda_consciencia", label: "Perdeu a consciência", icon: Brain },
  { field: "convulsao", label: "Convulsão", icon: ShieldAlert },
]

const SINTOMA_DEFS: { field: CampoSintoma; label: string; icon: LucideIcon }[] = [
  { field: "chest_pain", label: "Dor no peito", icon: Activity },
  { field: "irregular_heartbeat", label: "Batimento cardíaco irregular", icon: Activity },
  { field: "chest_discomfort_activity", label: "Desconforto no peito durante atividade", icon: Footprints },
  { field: "cold_hands_feet", label: "Mãos ou pés frios", icon: Snowflake },
  { field: "shortness_of_breath", label: "Falta de ar", icon: Wind },
  { field: "fatigue_weakness", label: "Fadiga e fraqueza", icon: BatteryLow },
  { field: "snoring_sleep_apnea", label: "Ronco ou apneia do sono", icon: Moon },
  { field: "persistent_cough", label: "Tosse persistente", icon: Stethoscope },
  { field: "excessive_sweating", label: "Sudorese excessiva", icon: Droplets },
  { field: "dizziness", label: "Tontura ou vertigem", icon: Orbit },
  { field: "swelling_edema", label: "Inchaço (edema)", icon: PersonStanding },
  { field: "pain_neck_jaw_shoulder_back", label: "Dor no pescoço, mandíbula, ombro ou costas", icon: AlertTriangle },
  { field: "nausea_vomiting", label: "Náuseas ou vômitos", icon: Frown },
  { field: "anxiety_feeling_of_doom", label: "Ansiedade intensa ou sensação de morte iminente", icon: ShieldAlert },
]

const HISTORICO_CAMPOS: (keyof Omit<Historico, "alcool">)[] = [
  "pes_hta",
  "pes_avc_ait",
  "pes_fibrilacao_atrial",
  "pes_estenose_carotidea",
  "pes_anemia_falciforme",
  "pes_trombopatia",
  "pes_cardiopatia_isquemica",
  "pes_dislipidemia",
  "pes_dm",
  "pes_hiv",
  "pes_vdrl",
  "pes_estenose_renal",
  "pes_uso_farmacos",
  "fam_avc_ait",
  "fam_malformacao_vascular",
  "tabagismo",
  "sedentarismo",
  "excesso_sal",
  "drogas",
  "estresse",
]

function toggleTri(current: TriState): boolean {
  if (current === null) return true
  return !current
}

function TriCard({
  icon: Icon,
  label,
  desc,
  badge,
  value,
  alarmStyle,
  onToggle,
  onSelect,
}: {
  icon: LucideIcon
  label: string
  desc?: string
  badge?: string
  value: TriState
  alarmStyle?: boolean
  onToggle: () => void
  onSelect: (val: boolean) => void
}) {
  const isYes = value === true
  const isNo = value === false

  return (
    <div
      onClick={onToggle}
      className={cn(
        "flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border p-4 text-left transition-all",
        isYes
          ? "border-[var(--brand-alert)] bg-[var(--brand-alert)]/10 text-foreground shadow-sm"
          : isNo
            ? alarmStyle
              ? "border-[var(--brand-alert)]/50 bg-card text-foreground hover:bg-secondary/50"
              : "border-border bg-card text-foreground hover:bg-secondary/50"
            : alarmStyle
              ? "border-dashed border-[var(--brand-alert)]/60 bg-card text-foreground hover:bg-secondary/50"
              : "border-dashed border-border bg-card text-foreground hover:bg-secondary/50",
      )}
    >
      <div className="flex items-start gap-3">
        <div
          className={cn(
            "mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl",
            isYes || alarmStyle
              ? "bg-[var(--brand-alert)]/15 text-[var(--brand-alert)]"
              : "bg-secondary text-foreground",
          )}
        >
          <Icon className="size-4.5" />
        </div>
        <div className="flex flex-col gap-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium">{label}</span>
            {badge ? (
              <span className="rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--brand-alert)]">
                {badge}
              </span>
            ) : null}
          </div>
          {desc ? <span className="text-xs text-muted-foreground">{desc}</span> : null}
        </div>
      </div>

      <div
        role="radiogroup"
        aria-label={label}
        onClick={(e) => e.stopPropagation()}
        className="inline-flex shrink-0 overflow-hidden rounded-full border border-border bg-background p-0.5"
      >
        <button
          type="button"
          role="radio"
          aria-checked={isYes}
          onClick={() => onSelect(true)}
          className={cn(
            "rounded-full px-3 py-1 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
            isYes
              ? "bg-[var(--brand-alert)] text-white shadow-xs"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          Sim
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={isNo}
          onClick={() => onSelect(false)}
          className={cn(
            "rounded-full px-3 py-1 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
            isNo
              ? "bg-secondary text-foreground shadow-xs"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          Não
        </button>
      </div>
    </div>
  )
}

// Na triagem completa só estes campos podem faltar (sintomas nascem "Não").
type Pendencia = "tempo" | "idade" | "sexo"

// Uma frase curta sobre o primeiro campo em falta, em vez da lista completa.
const MENSAGEM_PENDENCIA: Record<Pendencia, string> = {
  tempo: "Indique quando os sintomas começaram para calcular o risco.",
  idade: "Indique a idade para calcular o risco.",
  sexo: "Indique o sexo para calcular o risco.",
}

// ---- Estado do formulário e rascunho em sessionStorage -------------------

type Formulario = {
  befast: Record<CampoBefast, TriState>
  alarme: Record<CampoAlarme, TriState>
  tempoTipo: TipoInicio | null
  inicioLocal: string
  ultimaVezLocal: string
  age: number | ""
  sexo: Sexo | ""
  anticoagulante: boolean
  sangramentoAtivo: boolean
  aba: "sintomas" | "historico"
  sintomas: Record<CampoSintoma, boolean>
  historico: Historico
  sinaisAssumidos: number
}

function formularioVazio(): Formulario {
  return {
    befast: Object.fromEntries(CAMPOS_BEFAST.map((c) => [c, null])) as Record<CampoBefast, TriState>,
    alarme: Object.fromEntries(CAMPOS_ALARME.map((c) => [c, null])) as Record<CampoAlarme, TriState>,
    tempoTipo: null,
    inicioLocal: "",
    ultimaVezLocal: "",
    age: "",
    sexo: "",
    anticoagulante: false,
    sangramentoAtivo: false,
    aba: "sintomas",
    sintomas: Object.fromEntries(CAMPOS_SINTOMA.map((c) => [c, false])) as Record<CampoSintoma, boolean>,
    historico: { alcool: "baixo" },
    sinaisAssumidos: 0,
  }
}

/** Há algo preenchido? Sem dados não vale a pena guardar nem "retomar". */
function temDados(f: Formulario): boolean {
  return (
    CAMPOS_BEFAST.some((c) => f.befast[c] !== null) ||
    CAMPOS_ALARME.some((c) => f.alarme[c] !== null) ||
    f.tempoTipo !== null ||
    f.age !== "" ||
    f.sexo !== "" ||
    f.anticoagulante ||
    f.sangramentoAtivo ||
    CAMPOS_SINTOMA.some((c) => f.sintomas[c]) ||
    HISTORICO_CAMPOS.some((c) => f.historico[c] === true) ||
    (f.historico.alcool ?? "baixo") !== "baixo"
  )
}

const TIPOS_INICIO: TipoInicio[] = ["exato", "acordou_assim", "desconhecido"]
const NIVEIS_ALCOOL = ["baixo", "medio", "alto"] as const

/** Lê o rascunho validando campo a campo; qualquer valor estranho cai no padrão. */
function restaurarRascunho(): Formulario | null {
  const d = lerRascunhoTriagem()
  if (!d) return null
  const obj = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, unknown>) : {})
  const tri = (v: unknown): TriState => (v === true || v === false ? v : null)
  const b = obj(d.befast)
  const a = obj(d.alarme)
  const s = obj(d.sintomas)
  const h = obj(d.historico)
  const alcool = NIVEIS_ALCOOL.find((n) => n === h.alcool) ?? "baixo"

  const f: Formulario = {
    befast: Object.fromEntries(CAMPOS_BEFAST.map((c) => [c, tri(b[c])])) as Record<CampoBefast, TriState>,
    alarme: Object.fromEntries(CAMPOS_ALARME.map((c) => [c, tri(a[c])])) as Record<CampoAlarme, TriState>,
    tempoTipo: TIPOS_INICIO.find((t) => t === d.tempoTipo) ?? null,
    inicioLocal: typeof d.inicioLocal === "string" ? d.inicioLocal : "",
    ultimaVezLocal: typeof d.ultimaVezLocal === "string" ? d.ultimaVezLocal : "",
    age: typeof d.age === "number" && Number.isFinite(d.age) ? d.age : "",
    sexo: SEXO_OPTIONS.find((o) => o.value === d.sexo)?.value ?? "",
    anticoagulante: d.anticoagulante === true,
    sangramentoAtivo: d.sangramentoAtivo === true,
    aba: d.aba === "historico" ? "historico" : "sintomas",
    sintomas: Object.fromEntries(CAMPOS_SINTOMA.map((c) => [c, s[c] === true])) as Record<CampoSintoma, boolean>,
    historico: {
      ...Object.fromEntries(HISTORICO_CAMPOS.filter((c) => h[c] === true).map((c) => [c, true])),
      alcool,
    },
    sinaisAssumidos:
      typeof d.sinaisAssumidos === "number" && Number.isInteger(d.sinaisAssumidos) ? d.sinaisAssumidos : 0,
  }
  return temDados(f) ? f : null
}

/** Sintoma como cartão toggle: toca para marcar, toca de novo para desmarcar. */
function SintomaChip({
  icon: Icon,
  label,
  ativo,
  onToggle,
}: {
  icon: LucideIcon
  label: string
  ativo: boolean
  onToggle: () => void
}) {
  return (
    <button
      type="button"
      aria-pressed={ativo}
      onClick={onToggle}
      className={cn(
        "flex w-full items-center gap-3 rounded-xl border-2 p-3 text-left text-sm transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/40",
        ativo
          ? "border-amber-500 bg-amber-50 font-medium text-amber-950 shadow-xs"
          : "border-border bg-card text-foreground hover:bg-secondary/50",
      )}
    >
      <span
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded-lg",
          ativo ? "bg-amber-500 text-white" : "bg-secondary text-muted-foreground",
        )}
      >
        {ativo ? <Check className="size-4" aria-hidden /> : <Icon className="size-4" aria-hidden />}
      </span>
      <span className="text-pretty">{label}</span>
    </button>
  )
}

function SecaoTitulo({ titulo, opcional }: { titulo: string; opcional: boolean }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-2">
      <h2 className="text-lg font-semibold text-foreground">{titulo}</h2>
      {opcional ? (
        <span className="text-xs font-medium text-muted-foreground">opcional na emergência — ajuda a equipa médica</span>
      ) : null}
    </div>
  )
}

export function SinaisScreen({
  onSubmit,
  onExit,
}: {
  onSubmit: (payload: Payload) => void
  onExit: () => void
}) {
  // Rascunho guardado (sessionStorage) ou o formulário em branco.
  const [inicial] = useState<Formulario>(() => restaurarRascunho() ?? formularioVazio())
  const [retomado, setRetomado] = useState(() => temDados(inicial))

  const [befast, setBefast] = useState<Record<CampoBefast, TriState>>(inicial.befast)
  const [alarme, setAlarme] = useState<Record<CampoAlarme, TriState>>(inicial.alarme)

  const [tempoTipo, setTempoTipo] = useState<TipoInicio | null>(inicial.tempoTipo)
  const [inicioLocal, setInicioLocal] = useState(inicial.inicioLocal)
  const [ultimaVezLocal, setUltimaVezLocal] = useState(inicial.ultimaVezLocal)

  const [age, setAge] = useState<number | "">(inicial.age)
  const [sexo, setSexo] = useState<Sexo | "">(inicial.sexo)

  const [anticoagulante, setAnticoagulante] = useState(inicial.anticoagulante)
  const [sangramentoAtivo, setSangramentoAtivo] = useState(inicial.sangramentoAtivo)

  const [aba, setAba] = useState<"sintomas" | "historico">(inicial.aba)
  // Os 14 sintomas nascem "Não" (false): a pessoa só toca nos que sente.
  const [sintomas, setSintomas] = useState<Record<CampoSintoma, boolean>>(inicial.sintomas)
  const [historico, setHistorico] = useState<Historico>(inicial.historico)

  // Feedback de campos em falta: só depois de um clique explícito em submeter,
  // e só enquanto o campo apontado continuar por responder.
  const [tentouSubmeter, setTentouSubmeter] = useState(false)
  const [pendenciaApontada, setPendenciaApontada] = useState<Pendencia | null>(null)
  // Quantos sinais em branco passaram a "Não" ao avançar para sintomas/idade/sexo.
  const [sinaisAssumidos, setSinaisAssumidos] = useState(inicial.sinaisAssumidos)

  const formulario: Formulario = {
    befast,
    alarme,
    tempoTipo,
    inicioLocal,
    ultimaVezLocal,
    age,
    sexo,
    anticoagulante,
    sangramentoAtivo,
    aba,
    sintomas,
    historico,
    sinaisAssumidos,
  }
  const rascunhoJson = JSON.stringify(formulario)

  // Guarda a cada alteração; sem dados, não deixa rascunho para trás.
  useEffect(() => {
    const atual = JSON.parse(rascunhoJson) as Formulario
    if (temDados(atual)) guardarRascunhoTriagem(atual)
    else limparRascunhoTriagem()
  }, [rascunhoJson])

  function aplicarFormulario(f: Formulario) {
    setBefast(f.befast)
    setAlarme(f.alarme)
    setTempoTipo(f.tempoTipo)
    setInicioLocal(f.inicioLocal)
    setUltimaVezLocal(f.ultimaVezLocal)
    setAge(f.age)
    setSexo(f.sexo)
    setAnticoagulante(f.anticoagulante)
    setSangramentoAtivo(f.sangramentoAtivo)
    setAba(f.aba)
    setSintomas(f.sintomas)
    setHistorico(f.historico)
    setSinaisAssumidos(f.sinaisAssumidos)
  }

  function comecarDeNovo() {
    limparRascunhoTriagem()
    aplicarFormulario(formularioVazio())
    setTentouSubmeter(false)
    setPendenciaApontada(null)
    setRetomado(false)
  }

  function sair() {
    limparRascunhoTriagem()
    onExit()
  }

  const sinaisRef = useRef<HTMLElement>(null)
  const tempoRef = useRef<HTMLElement>(null)
  const sexoRef = useRef<HTMLDivElement>(null)
  const sintomasRef = useRef<HTMLElement>(null)
  const reduceMotion = useReducedMotion()

  const respondidos8 =
    CAMPOS_BEFAST.filter((c) => befast[c] !== null).length +
    CAMPOS_ALARME.filter((c) => alarme[c] !== null).length
  const anyUrgent =
    CAMPOS_BEFAST.some((c) => befast[c] === true) || CAMPOS_ALARME.some((c) => alarme[c] === true)
  const sintomasSelecionados = CAMPOS_SINTOMA.filter((c) => sintomas[c]).length

  const ageValid = typeof age === "number" && Number.isInteger(age) && age >= 1 && age <= 129
  const tempoValid =
    tempoTipo === "desconhecido" ||
    (tempoTipo === "exato" && inicioLocal.trim().length > 0) ||
    (tempoTipo === "acordou_assim" && ultimaVezLocal.trim().length > 0)

  // Regra de submissão:
  //  - emergência rápida: basta UM "Sim" num dos 8 sinais. Tudo o resto
  //    (sinais em branco, hora, idade, sexo, sintomas, histórico) é opcional.
  //  - triagem completa: só hora de início, idade e sexo, que o modelo e a
  //    janela precisam. Os 14 sintomas nascem "Não" e os sinais em branco
  //    contam como "Não".
  // Primeiro campo em falta da triagem completa, de cima para baixo.
  const pendencia: Pendencia | null = anyUrgent
    ? null
    : !tempoValid
      ? "tempo"
      : !ageValid
        ? "idade"
        : sexo === ""
          ? "sexo"
          : null
  const triagemCompletaPreenchida = !anyUrgent && pendencia === null
  const podeSubmeter = anyUrgent || triagemCompletaPreenchida
  const mostrarPendencia = tentouSubmeter && pendencia !== null && pendencia === pendenciaApontada

  // Sinais em branco passam a "Não" quando a pessoa segue para sintomas,
  // idade ou sexo: não a obrigamos a voltar acima para 8 cliques. Fica visível
  // nos cartões e numa nota junto dos sintomas, para poder rever.
  function assumirSinaisEmBrancoComoNao() {
    if (anyUrgent) return
    const emBranco =
      CAMPOS_BEFAST.filter((c) => befast[c] === null).length + CAMPOS_ALARME.filter((c) => alarme[c] === null).length
    if (emBranco === 0) return
    setBefast((prev) => Object.fromEntries(CAMPOS_BEFAST.map((c) => [c, prev[c] ?? false])) as Record<CampoBefast, TriState>)
    setAlarme((prev) => Object.fromEntries(CAMPOS_ALARME.map((c) => [c, prev[c] ?? false])) as Record<CampoAlarme, TriState>)
    setSinaisAssumidos(emBranco)
  }

  function mudarBefast(campo: CampoBefast, valor: (atual: TriState) => TriState) {
    setBefast((prev) => ({ ...prev, [campo]: valor(prev[campo]) }))
    setSinaisAssumidos(0)
  }

  function mudarAlarme(campo: CampoAlarme, valor: (atual: TriState) => TriState) {
    setAlarme((prev) => ({ ...prev, [campo]: valor(prev[campo]) }))
    setSinaisAssumidos(0)
  }

  function alternarSintoma(campo: CampoSintoma) {
    assumirSinaisEmBrancoComoNao()
    setSintomas((prev) => ({ ...prev, [campo]: !prev[campo] }))
  }

  function rolarPara(el: Element | null, bloco: ScrollLogicalPosition = "start") {
    el?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: bloco })
  }

  function irParaPendencia(p: Pendencia) {
    if (p === "tempo") return rolarPara(tempoRef.current)
    if (p === "sexo") return rolarPara(sexoRef.current, "center")
    const input = document.getElementById("age")
    rolarPara(input, "center")
    input?.focus({ preventScroll: true })
  }

  function paraIso(local: string): string | null {
    if (!local) return null
    const d = new Date(local)
    return Number.isNaN(d.getTime()) ? null : d.toISOString()
  }

  // Hora não indicada (ou "Hora exata" sem data) vai a null: a API trata
  // como início desconhecido, tal como o cálculo offline.
  function buildTempoInicio(): TempoInicio | null {
    if (tempoTipo === "desconhecido") {
      return { tipo: "desconhecido", inicio_iso: null, ultima_vez_visto_bem_iso: null }
    }
    if (tempoTipo === "exato") {
      const inicio = paraIso(inicioLocal)
      return inicio ? { tipo: "exato", inicio_iso: inicio, ultima_vez_visto_bem_iso: null } : null
    }
    if (tempoTipo === "acordou_assim") {
      return { tipo: "acordou_assim", inicio_iso: null, ultima_vez_visto_bem_iso: paraIso(ultimaVezLocal) }
    }
    return null
  }

  function buildBasePayload(modo: "rapida" | "completa"): Payload {
    return {
      modo,
      device_id: obterDeviceId(),
      // Sinal não respondido conta como "Não".
      befast: Object.fromEntries(CAMPOS_BEFAST.map((c) => [c, befast[c] === true])) as Befast,
      tempo_inicio: buildTempoInicio(),
      // Idade inválida não bloqueia a emergência: vai como não informada.
      age: ageValid ? (age as number) : null,
      sexo: sexo === "" ? null : sexo,
      anticoagulante,
      sangramento_ativo: sangramentoAtivo,
      cefaleia_subita_intensa: alarme.cefaleia_subita_intensa === true,
      perda_consciencia: alarme.perda_consciencia === true,
      convulsao: alarme.convulsao === true,
    }
  }

  function nenhumSinal() {
    setBefast(Object.fromEntries(CAMPOS_BEFAST.map((c) => [c, false])) as Record<CampoBefast, TriState>)
    setAlarme(Object.fromEntries(CAMPOS_ALARME.map((c) => [c, false])) as Record<CampoAlarme, TriState>)
    setSinaisAssumidos(0)
    setAba("sintomas")
    requestAnimationFrame(() => rolarPara(sintomasRef.current))
  }

  function handleSubmit() {
    if (!podeSubmeter) {
      // Só aqui (clique explícito) se mostra o que falta e se rola até lá.
      if (pendencia) {
        setTentouSubmeter(true)
        setPendenciaApontada(pendencia)
        irParaPendencia(pendencia)
      }
      return
    }
    if (anyUrgent) {
      onSubmit(buildBasePayload("rapida"))
    } else {
      onSubmit({
        ...buildBasePayload("completa"),
        // Exatamente os 14 booleanos: true nos tocados, false nos restantes.
        sintomas: Object.fromEntries(CAMPOS_SINTOMA.map((c) => [c, sintomas[c] === true])) as Sintomas,
        historico,
      })
    }
  }

  return (
    <div className="flex flex-col gap-8 py-4">
      {retomado ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted px-3.5 py-2.5 text-sm text-foreground"
        >
          <span className="text-pretty">Retomámos a avaliação que estava a preencher.</span>
          <button
            type="button"
            onClick={comecarDeNovo}
            className="text-sm font-medium underline underline-offset-2"
          >
            Começar de novo
          </button>
        </div>
      ) : null}

      {/* Bloco 1 — Sinais BE-FAST */}
      <section ref={sinaisRef} data-guia="form-befast" className="flex scroll-mt-4 flex-col gap-3">
        <div className="flex items-baseline justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-foreground">1. Sinais BE-FAST</h2>
            <p className="text-xs text-muted-foreground">Marque Sim ou Não em cada sinal.</p>
          </div>
          <span className="shrink-0 text-xs font-medium text-muted-foreground">
            {respondidos8} de 8 sinais respondidos
          </span>
        </div>
        {/* Atalho: só sem nenhum "Sim", para nunca apagar um sinal de emergência */}
        {!anyUrgent ? (
          <Button
            type="button"
            data-guia="form-nenhum"
            variant="outline"
            className="h-11 w-full rounded-xl"
            onClick={nenhumSinal}
          >
            Nenhum destes sinais (Avançar para sintomas)
            <ArrowRight data-icon="inline-end" />
          </Button>
        ) : null}
        <div className="grid grid-cols-1 gap-2.5">
          {BEFAST_DEFS.map((b) => (
            <TriCard
              key={b.field}
              icon={b.icon}
              label={b.label}
              desc={b.desc}
              value={befast[b.field]}
              onToggle={() => mudarBefast(b.field, toggleTri)}
              onSelect={(val) => mudarBefast(b.field, () => val)}
            />
          ))}
        </div>
      </section>

      {/* Bloco 2 — Sinais de alarme */}
      <section data-guia="form-alarme" className="flex flex-col gap-3">
        <div>
          <h2 className="text-lg font-semibold text-foreground">2. Sinais de alarme</h2>
          <p className="text-xs text-muted-foreground">Sinais graves fora do BE-FAST.</p>
        </div>
        <div className="grid grid-cols-1 gap-2.5">
          {ALARME_DEFS.map((a) => (
            <TriCard
              key={a.field}
              icon={a.icon}
              label={a.label}
              badge="não está no BE-FAST"
              alarmStyle
              value={alarme[a.field]}
              onToggle={() => mudarAlarme(a.field, toggleTri)}
              onSelect={(val) => mudarAlarme(a.field, () => val)}
            />
          ))}
        </div>
      </section>

      {/* Bloco 3 — Quando começou */}
      <section ref={tempoRef} data-guia="form-tempo" className="flex scroll-mt-4 flex-col gap-3">
        <SecaoTitulo titulo="3. Quando começou" opcional={anyUrgent} />
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {(
            [
              { value: "exato", label: "Hora exata" },
              { value: "acordou_assim", label: "Acordou com os sintomas" },
              { value: "desconhecido", label: "Não sei" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setTempoTipo(opt.value)}
              className={cn(
                "rounded-xl border px-3 py-3 text-sm font-medium transition-colors",
                tempoTipo === opt.value
                  ? "border-primary bg-primary text-primary-foreground shadow-sm"
                  : "border-border bg-card text-foreground hover:bg-secondary",
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {tempoTipo === "exato" ? (
          <Field>
            <FieldLabel htmlFor="inicio-exato">Data e hora exata de início</FieldLabel>
            <Input
              id="inicio-exato"
              type="datetime-local"
              value={inicioLocal}
              onChange={(e) => setInicioLocal(e.target.value)}
              className="h-12 rounded-xl"
            />
          </Field>
        ) : null}

        {tempoTipo === "acordou_assim" ? (
          <Field>
            <FieldLabel htmlFor="ultima-vez-bem">Última vez que esteve bem</FieldLabel>
            <Input
              id="ultima-vez-bem"
              type="datetime-local"
              value={ultimaVezLocal}
              onChange={(e) => setUltimaVezLocal(e.target.value)}
              className="h-12 rounded-xl"
            />
          </Field>
        ) : null}
      </section>

      {/* Bloco 4 — Quem */}
      <section data-guia="form-quem" className="flex flex-col gap-4">
        <SecaoTitulo titulo="4. Quem" opcional={anyUrgent} />
        <Field data-invalid={age !== "" && !ageValid ? true : undefined}>
          <FieldLabel htmlFor="age">Idade</FieldLabel>
          <Input
            id="age"
            inputMode="numeric"
            type="number"
            min={1}
            max={129}
            placeholder="Ex.: 58"
            value={age === "" ? "" : age}
            onChange={(e) => {
              const val = e.target.value
              assumirSinaisEmBrancoComoNao()
              setAge(val === "" ? "" : Number(val))
            }}
            className="h-12 rounded-xl text-base"
          />
          {age !== "" && !ageValid ? (
            <p className="text-sm text-destructive">Introduza uma idade entre 1 e 129.</p>
          ) : null}
        </Field>

        <Field>
          <FieldLabel>Sexo</FieldLabel>
          <div
            ref={sexoRef}
            role="radiogroup"
            aria-label="Sexo"
            className="grid grid-cols-1 gap-2 sm:grid-cols-3"
          >
            {SEXO_OPTIONS.map((opt) => {
              const selected = sexo === opt.value
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => {
                    assumirSinaisEmBrancoComoNao()
                    setSexo(opt.value)
                  }}
                  className={cn(
                    "flex h-11 items-center justify-center rounded-xl border px-3 text-sm font-medium transition-colors",
                    selected
                      ? "border-primary bg-primary text-primary-foreground shadow-sm"
                      : "border-border bg-card text-foreground hover:bg-secondary",
                  )}
                >
                  {opt.label}
                </button>
              )
            })}
          </div>
        </Field>
      </section>

      {/* Bloco 5 — Contexto */}
      <section data-guia="form-contexto" className="flex flex-col gap-3">
        <SecaoTitulo titulo="5. Contexto" opcional={anyUrgent} />
        {[
          { label: "Toma anticoagulante?", val: anticoagulante, set: setAnticoagulante },
          { label: "Há sangramento ativo?", val: sangramentoAtivo, set: setSangramentoAtivo },
        ].map((item) => (
          <div
            key={item.label}
            className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-3.5"
          >
            <span className="text-sm font-medium text-foreground">{item.label}</span>
            <div className="flex gap-1.5">
              {[false, true].map((opt) => (
                <button
                  key={String(opt)}
                  type="button"
                  onClick={() => item.set(opt)}
                  className={cn(
                    "rounded-full border px-3.5 py-1 text-xs font-medium transition-colors",
                    item.val === opt
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-secondary/50 text-foreground hover:bg-secondary",
                  )}
                >
                  {opt ? "Sim" : "Não"}
                </button>
              ))}
            </div>
          </div>
        ))}
      </section>

      {/* Bloco 6 — Sintomas e histórico (sempre visíveis) */}
      <section ref={sintomasRef} data-guia="form-complementar" className="flex scroll-mt-4 flex-col gap-3">
        <div>
          <h2 className="text-lg font-semibold text-foreground">6. Avaliação complementar</h2>
          <p className="text-xs text-muted-foreground">
            {anyUrgent
              ? "Opcional — já há sinal de emergência."
              : "Os sintomas e o histórico ajudam o modelo a estimar o risco."}
          </p>
        </div>

        {sinaisAssumidos > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted px-3.5 py-2.5 text-xs text-muted-foreground">
            <span className="text-pretty">
              {sinaisAssumidos === 1
                ? "1 sinal de emergência sem resposta foi marcado como «Não»."
                : `${sinaisAssumidos} sinais de emergência sem resposta foram marcados como «Não».`}
            </span>
            <button
              type="button"
              onClick={() => {
                setSinaisAssumidos(0)
                rolarPara(sinaisRef.current)
              }}
              className="font-medium text-foreground underline underline-offset-2"
            >
              Rever sinais
            </button>
          </div>
        ) : null}

        <div className="flex gap-2 border-b border-border pb-2">
          <button
            type="button"
            onClick={() => setAba("sintomas")}
            className={cn(
              "rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
              aba === "sintomas" ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground",
            )}
          >
            Sintomas (14)
          </button>
          <button
            type="button"
            onClick={() => setAba("historico")}
            className={cn(
              "rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
              aba === "historico" ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground",
            )}
          >
            Histórico
          </button>
        </div>

        {aba === "sintomas" ? (
          <div className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <p className="text-sm text-foreground text-pretty">
                Toque apenas nos sintomas que a pessoa sente agora (se não tiver nenhum, deixe em branco)
              </p>
              <span className="text-xs font-medium text-muted-foreground">
                {sintomasSelecionados === 0
                  ? "Nenhum selecionado"
                  : sintomasSelecionados === 1
                    ? "1 selecionado"
                    : `${sintomasSelecionados} selecionados`}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {SINTOMA_DEFS.map((s) => (
                <SintomaChip
                  key={s.field}
                  icon={s.icon}
                  label={s.label}
                  ativo={sintomas[s.field]}
                  onToggle={() => alternarSintoma(s.field)}
                />
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {HISTORICO_CAMPOS.map((campo) => {
                const checked = historico[campo] === true
                const label =
                  campo === "pes_hta" ? "Hipertensão arterial" : ROTULOS_HISTORICO[campo] ?? campo
                return (
                  <button
                    key={campo}
                    type="button"
                    onClick={() => setHistorico((prev) => ({ ...prev, [campo]: !checked }))}
                    className={cn(
                      "flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors",
                      checked
                        ? "border-primary bg-primary/10 font-medium text-foreground"
                        : "border-border bg-card text-foreground hover:bg-secondary/50",
                    )}
                  >
                    <span className="capitalize">{label}</span>
                    {checked ? <Check className="size-4 text-primary" /> : null}
                  </button>
                )
              })}
            </div>

            <Field>
              <FieldLabel>Consumo de álcool</FieldLabel>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { v: "baixo", l: "Baixo / Não" },
                    { v: "medio", l: "Moderado" },
                    { v: "alto", l: "Alto" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.v}
                    type="button"
                    onClick={() => setHistorico((prev) => ({ ...prev, alcool: opt.v }))}
                    className={cn(
                      "rounded-xl border py-2 text-sm font-medium transition-colors",
                      historico.alcool === opt.v
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-card text-foreground hover:bg-secondary",
                    )}
                  >
                    {opt.l}
                  </button>
                ))}
              </div>
            </Field>
          </div>
        )}
      </section>

      {/* Navegação — fixa no fundo do ecrã: com um "Sim" lá em cima, o botão
          de emergência fica logo à mão, sem ter de descer o formulário. */}
      <div data-guia="form-enviar" className="sticky bottom-0 z-10 -mx-4 flex flex-col gap-2 border-t border-border bg-background/95 px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3 backdrop-blur sm:-mx-6 sm:px-6">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="lg" className="rounded-full" onClick={sair}>
            <ArrowLeft data-icon="inline-start" />
            Sair
          </Button>
          {anyUrgent ? (
            <Button
              size="lg"
              className="flex-1 rounded-full bg-[var(--brand-alert)] text-base font-bold uppercase tracking-wide text-white shadow-md hover:bg-[var(--brand-alert)]/90"
              onClick={handleSubmit}
            >
              <ShieldAlert data-icon="inline-start" />
              Ver alerta de emergência agora
            </Button>
          ) : (
            // Nunca desativado: com algo em falta, o clique guia até ao campo.
            <Button size="lg" className="flex-1 rounded-full text-base shadow-sm" onClick={handleSubmit}>
              Calcular Risco de AVC
              <ArrowRight data-icon="inline-end" />
            </Button>
          )}
        </div>
        {mostrarPendencia && pendencia ? (
          <p role="alert" className="text-sm font-medium text-[var(--brand-alert)] text-pretty">
            {MENSAGEM_PENDENCIA[pendencia]}
          </p>
        ) : null}
      </div>
    </div>
  )
}

