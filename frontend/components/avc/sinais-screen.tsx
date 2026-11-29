"use client"

import { useState } from "react"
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
} from "@/lib/avc"
import { obterDeviceId } from "@/lib/device-id"
import { ROTULOS as ROTULOS_HISTORICO } from "@/lib/historico"
import type { TipoInicio } from "@/lib/janela-terapeutica"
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
}: {
  icon: LucideIcon
  label: string
  desc?: string
  badge?: string
  value: TriState
  alarmStyle?: boolean
  onToggle: () => void
}) {
  const isYes = value === true
  const isNo = value === false

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={isYes}
      className={cn(
        "flex w-full items-center justify-between gap-3 rounded-2xl border p-4 text-left transition-all outline-none focus-visible:ring-3 focus-visible:ring-ring/40",
        isYes
          ? "border-[var(--brand-alert)] bg-[var(--brand-alert)] text-white shadow-sm"
          : alarmStyle
            ? "border-[var(--brand-alert)] bg-card text-foreground hover:bg-secondary/50"
            : "border-border bg-card text-foreground hover:bg-secondary/50",
      )}
    >
      <div className="flex items-start gap-3">
        <div
          className={cn(
            "mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl",
            isYes ? "bg-white/20 text-white" : alarmStyle ? "bg-red-50 text-[var(--brand-alert)]" : "bg-secondary text-foreground",
          )}
        >
          <Icon className="size-4.5" />
        </div>
        <div className="flex flex-col gap-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium">{label}</span>
            {badge ? (
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                  isYes ? "bg-white/20 text-white" : "bg-red-50 text-[var(--brand-alert)]",
                )}
              >
                {badge}
              </span>
            ) : null}
          </div>
          {desc ? (
            <span className={cn("text-xs", isYes ? "text-white/85" : "text-muted-foreground")}>{desc}</span>
          ) : null}
        </div>
      </div>

      <span
        className={cn(
          "flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium",
          isYes
            ? "border-white/40 bg-white/20 text-white"
            : isNo
              ? "border-border bg-secondary text-muted-foreground"
              : "border-dashed border-border text-muted-foreground/70",
        )}
      >
        {isYes ? (
          "Sim"
        ) : isNo ? (
          <>
            <Check className="size-3.5" />
            Não
          </>
        ) : (
          "—"
        )}
      </span>
    </button>
  )
}

export function SinaisScreen({
  onSubmit,
  onExit,
}: {
  onSubmit: (payload: Payload) => void
  onExit: () => void
}) {
  const [befast, setBefast] = useState<Record<CampoBefast, TriState>>({
    equilibrio_alterado: null,
    visao_alterada: null,
    face_caida: null,
    braco_fraco: null,
    fala_alterada: null,
  })

  const [alarme, setAlarme] = useState<Record<CampoAlarme, TriState>>({
    cefaleia_subita_intensa: null,
    perda_consciencia: null,
    convulsao: null,
  })

  const [tempoTipo, setTempoTipo] = useState<TipoInicio | null>(null)
  const [inicioLocal, setInicioLocal] = useState("")
  const [ultimaVezLocal, setUltimaVezLocal] = useState("")

  const [age, setAge] = useState<number | "">("")
  const [sexo, setSexo] = useState<Sexo | "">("")

  const [anticoagulante, setAnticoagulante] = useState(false)
  const [sangramentoAtivo, setSangramentoAtivo] = useState(false)

  // Secondary stage for "completa" when all 8 cards are false
  const [faseCompleta, setFaseCompleta] = useState(false)
  const [aba, setAba] = useState<"sintomas" | "historico">("sintomas")
  const [sintomas, setSintomas] = useState<Record<CampoSintoma, TriState>>(() =>
    Object.fromEntries(CAMPOS_SINTOMA.map((c) => [c, null])) as Record<CampoSintoma, TriState>,
  )
  const [historico, setHistorico] = useState<Historico>({ alcool: "baixo" })

  const all8Answered =
    CAMPOS_BEFAST.every((c) => befast[c] !== null) && CAMPOS_ALARME.every((c) => alarme[c] !== null)

  const ageValid = typeof age === "number" && Number.isInteger(age) && age >= 1 && age <= 129
  const tempoValid =
    tempoTipo === "desconhecido" ||
    (tempoTipo === "exato" && inicioLocal.trim().length > 0) ||
    (tempoTipo === "acordou_assim" && ultimaVezLocal.trim().length > 0)

  const canSubmitBase = all8Answered && ageValid && sexo !== "" && tempoValid
  const all14Answered = CAMPOS_SINTOMA.every((c) => sintomas[c] !== null)

  function buildBasePayload(modo: "rapida" | "completa"): Payload {
    return {
      modo,
      device_id: obterDeviceId(),
      befast: befast as Befast,
      tempo_inicio: {
        tipo: tempoTipo as TipoInicio,
        inicio_iso: tempoTipo === "exato" && inicioLocal ? new Date(inicioLocal).toISOString() : null,
        ultima_vez_visto_bem_iso:
          tempoTipo === "acordou_assim" && ultimaVezLocal ? new Date(ultimaVezLocal).toISOString() : null,
      },
      age: age as number,
      sexo: sexo as Sexo,
      anticoagulante,
      sangramento_ativo: sangramentoAtivo,
      cefaleia_subita_intensa: alarme.cefaleia_subita_intensa === true,
      perda_consciencia: alarme.perda_consciencia === true,
      convulsao: alarme.convulsao === true,
    }
  }

  function handlePrimarySubmit() {
    if (!canSubmitBase) return
    const anyUrgent =
      CAMPOS_BEFAST.some((c) => befast[c] === true) || CAMPOS_ALARME.some((c) => alarme[c] === true)
    if (anyUrgent) {
      onSubmit(buildBasePayload("rapida"))
    } else {
      setFaseCompleta(true)
    }
  }

  function handleCompleteSubmit() {
    if (!canSubmitBase || !all14Answered) return
    onSubmit({
      ...buildBasePayload("completa"),
      sintomas: sintomas as Sintomas,
      historico,
    })
  }

  if (faseCompleta) {
    return (
      <div className="flex flex-col gap-6 py-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-xl font-semibold text-foreground">Avaliação complementar</h2>
          <p className="text-sm text-muted-foreground">
            Nenhum sinal agudo BE-FAST ou de alarme foi marcado. Responda aos 14 sintomas abaixo e, se desejar,
            informe o histórico clínico.
          </p>
        </div>

        <div className="flex gap-2 border-b border-border pb-2">
          <button
            type="button"
            onClick={() => setAba("sintomas")}
            className={cn(
              "rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
              aba === "sintomas" ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground",
            )}
          >
            Sintomas (14 obrigatórios)
          </button>
          <button
            type="button"
            onClick={() => setAba("historico")}
            className={cn(
              "rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
              aba === "historico" ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground",
            )}
          >
            Histórico (opcional)
          </button>
        </div>

        {aba === "sintomas" ? (
          <div className="grid grid-cols-1 gap-2.5">
            {SINTOMA_DEFS.map((s) => (
              <TriCard
                key={s.field}
                icon={s.icon}
                label={s.label}
                value={sintomas[s.field]}
                onToggle={() => setSintomas((prev) => ({ ...prev, [s.field]: toggleTri(prev[s.field]) }))}
              />
            ))}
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

        <div className="flex items-center gap-3 pt-2">
          <Button variant="outline" size="lg" className="rounded-full" onClick={() => setFaseCompleta(false)}>
            <ArrowLeft data-icon="inline-start" />
            Voltar
          </Button>
          <Button
            size="lg"
            className="flex-1 rounded-full text-base shadow-sm"
            disabled={!all14Answered}
            onClick={handleCompleteSubmit}
          >
            Ver resultado
            <ArrowRight data-icon="inline-end" />
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-8 py-4">
      {/* Bloco 1 — Sinais BE-FAST */}
      <section className="flex flex-col gap-3">
        <div>
          <h2 className="text-lg font-semibold text-foreground">1. Sinais BE-FAST</h2>
          <p className="text-xs text-muted-foreground">Toque em cada cartão para alternar entre Sim e Não.</p>
        </div>
        <div className="grid grid-cols-1 gap-2.5">
          {BEFAST_DEFS.map((b) => (
            <TriCard
              key={b.field}
              icon={b.icon}
              label={b.label}
              desc={b.desc}
              value={befast[b.field]}
              onToggle={() => setBefast((prev) => ({ ...prev, [b.field]: toggleTri(prev[b.field]) }))}
            />
          ))}
        </div>
      </section>

      {/* Bloco 2 — Sinais de alarme */}
      <section className="flex flex-col gap-3">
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
              onToggle={() => setAlarme((prev) => ({ ...prev, [a.field]: toggleTri(prev[a.field]) }))}
            />
          ))}
        </div>
      </section>

      {/* Bloco 3 — Quando começou */}
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-foreground">3. Quando começou</h2>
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
      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold text-foreground">4. Quem</h2>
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
          <div role="radiogroup" aria-label="Sexo" className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {SEXO_OPTIONS.map((opt) => {
              const selected = sexo === opt.value
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setSexo(opt.value)}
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
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-foreground">5. Contexto</h2>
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

      {/* Navegação */}
      <div className="flex items-center gap-3 pt-2">
        <Button variant="outline" size="lg" className="rounded-full" onClick={onExit}>
          <ArrowLeft data-icon="inline-start" />
          Sair
        </Button>
        <Button
          size="lg"
          className="flex-1 rounded-full text-base shadow-sm"
          onClick={handlePrimarySubmit}
          disabled={!canSubmitBase}
        >
          Ver resultado
          <ArrowRight data-icon="inline-end" />
        </Button>
      </div>
    </div>
  )
}

