"use client"

import { useMemo, useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import {
  Accessibility,
  ArrowLeft,
  ArrowRight,
  BatteryLow,
  ChevronDown,
  CloudLightning,
  Dumbbell,
  Eye,
  Footprints,
  Frown,
  Gauge,
  HeartPulse,
  Info,
  type LucideIcon,
  Moon,
  Orbit,
  PersonStanding,
  ShieldAlert,
  Smile,
  Snowflake,
  Speech,
  Stethoscope,
  Droplets,
  Waves,
  Wind,
  Activity,
} from "lucide-react"
import {
  type BooleanField,
  FAST_FIELDS,
  SEXO_OPTIONS,
  type Sexo,
  TEMPO_OPTIONS,
  type WizardState,
} from "@/lib/avc"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Field, FieldLabel } from "@/components/ui/field"
import { ToggleCard } from "@/components/avc/toggle-card"
import { cn } from "@/lib/utils"

type FieldDef = { field: BooleanField; label: string; icon: LucideIcon }

const STEPS: { title: string; intro: string }[] = [
  {
    title: "Sinais BE-FAST",
    intro:
      "BE-FAST é um critério clínico mundial - mais completo que o FAST tradicional - que ajuda a identificar rapidamente sinais de AVC, incluindo tipos que o FAST sozinho pode não detectar.",
  },
  { title: "Coração e Circulação", intro: "Agora sobre o seu coração e circulação." },
  { title: "Respiração e Energia", intro: "Sobre a sua respiração e níveis de energia." },
  { title: "Outros Sinais", intro: "Só mais alguns sinais gerais." },
  { title: "Só mais um detalhe", intro: "Por último, a sua idade e sexo ajudam-nos a avaliar melhor o risco." },
]

const FAST_CARDS: FieldDef[] = [
  { field: "equilibrio_alterado", label: "Perdeu o equilíbrio ou tem dificuldade em andar de repente?", icon: Accessibility },
  { field: "visao_alterada", label: "Teve perda de visão súbita ou visão turva/dupla?", icon: Eye },
  { field: "face_caida", label: "O rosto está caído ou assimétrico de um lado?", icon: Smile },
  { field: "braco_fraco", label: "Um braço está fraco ou não consegue levantar os dois igualmente?", icon: Dumbbell },
  { field: "fala_alterada", label: "A fala está enrolada ou incompreensível?", icon: Speech },
]

const HEART_CARDS: FieldDef[] = [
  { field: "chest_pain", label: "Dor no peito", icon: HeartPulse },
  { field: "irregular_heartbeat", label: "Batimento cardíaco irregular", icon: Activity },
  { field: "high_blood_pressure", label: "Pressão arterial elevada", icon: Gauge },
  { field: "chest_discomfort_activity", label: "Desconforto no peito durante atividade", icon: Footprints },
  { field: "cold_hands_feet", label: "Mãos ou pés frios", icon: Snowflake },
]

const BREATH_CARDS: FieldDef[] = [
  { field: "shortness_of_breath", label: "Falta de ar", icon: Wind },
  { field: "fatigue_weakness", label: "Fadiga e fraqueza", icon: BatteryLow },
  { field: "snoring_sleep_apnea", label: "Ronco ou apneia do sono", icon: Moon },
  { field: "persistent_cough", label: "Tosse persistente", icon: Stethoscope },
  { field: "excessive_sweating", label: "Sudorese excessiva", icon: Droplets },
]

const OTHER_CARDS: FieldDef[] = [
  { field: "dizziness", label: "Tontura", icon: Orbit },
  { field: "swelling_edema", label: "Inchaço", icon: Waves },
  { field: "pain_neck_jaw_shoulder_back", label: "Dor no pescoço, mandíbula, ombro ou costas", icon: PersonStanding },
  { field: "nausea_vomiting", label: "Náusea ou vómito", icon: Frown },
  { field: "anxiety_feeling_of_doom", label: "Ansiedade ou sensação de perigo iminente", icon: CloudLightning },
]

export function WizardScreen({
  state,
  setField,
  onSubmit,
  onExit,
}: {
  state: WizardState
  setField: <K extends keyof WizardState>(key: K, value: WizardState[K]) => void
  onSubmit: () => void
  onExit: () => void
}) {
  const reduce = useReducedMotion()
  const [step, setStep] = useState(0)
  const [direction, setDirection] = useState(1)
  const [infoOpen, setInfoOpen] = useState(false)

  const fastTriggered = FAST_FIELDS.some((f) => state[f])
  const ageNum = typeof state.age === "number" ? state.age : Number(state.age)
  const ageValid = Number.isFinite(ageNum) && ageNum >= 1 && ageNum <= 129
  const sexoValid = state.sexo !== ""
  const finalStepValid = ageValid && sexoValid

  const go = (next: number) => {
    setDirection(next > step ? 1 : -1)
    setStep(next)
  }

  const handleBack = () => {
    if (step === 0) {
      onExit()
      return
    }
    go(step - 1)
  }

  const canAdvance = step < 4 ? true : finalStepValid

  const handleNext = () => {
    if (step < 4) {
      go(step + 1)
    } else if (finalStepValid) {
      onSubmit()
    }
  }

  const progress = ((step + 1) / STEPS.length) * 100

  const variants = {
    enter: (dir: number) => ({ opacity: 0, x: reduce ? 0 : dir * 40 }),
    center: { opacity: 1, x: 0 },
    exit: (dir: number) => ({ opacity: 0, x: reduce ? 0 : dir * -40 }),
  }

  const current = STEPS[step]

  const cardsFor = useMemo(() => {
    switch (step) {
      case 1:
        return HEART_CARDS
      case 2:
        return BREATH_CARDS
      case 3:
        return OTHER_CARDS
      default:
        return []
    }
  }, [step])

  return (
    <div className="flex flex-col gap-6 py-4">
      {/* Progress / stepper */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium text-foreground">
            Passo {step + 1} de {STEPS.length}
          </span>
          <span className="text-muted-foreground">{current.title}</span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
          <motion.div
            className="h-full rounded-full bg-primary"
            animate={{ width: `${progress}%` }}
            initial={false}
            transition={{ duration: reduce ? 0 : 0.4, ease: "easeOut" }}
          />
        </div>
      </div>

      <AnimatePresence mode="wait" custom={direction}>
        <motion.div
          key={step}
          custom={direction}
          variants={variants}
          initial="enter"
          animate="center"
          exit="exit"
          transition={{ duration: reduce ? 0 : 0.28, ease: "easeInOut" }}
          className="flex flex-col gap-5"
        >
          <div className="flex flex-col gap-1.5">
            <h2 className="text-2xl font-semibold tracking-tight text-foreground text-balance">{current.title}</h2>
            <p className="text-sm leading-relaxed text-muted-foreground text-pretty">{current.intro}</p>
          </div>

          {/* Step 1 - BE-FAST */}
          {step === 0 && (
            <div className="flex flex-col gap-3">
              <div className="rounded-2xl border border-border bg-muted/60">
                <button
                  type="button"
                  onClick={() => setInfoOpen((o) => !o)}
                  aria-expanded={infoOpen}
                  className="flex w-full items-center gap-2.5 rounded-2xl px-4 py-3 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
                >
                  <Info className="size-4 shrink-0 text-primary" aria-hidden />
                  <span className="flex-1 text-sm font-medium text-foreground">
                    Porquê BE-FAST e não só FAST?
                  </span>
                  <ChevronDown
                    className={cn("size-4 shrink-0 text-muted-foreground transition-transform", infoOpen && "rotate-180")}
                    aria-hidden
                  />
                </button>
                <AnimatePresence initial={false}>
                  {infoOpen && (
                    <motion.div
                      initial={reduce ? false : { height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: reduce ? 0 : 0.25, ease: "easeInOut" }}
                      className="overflow-hidden"
                    >
                      <p className="px-4 pb-3.5 text-sm leading-relaxed text-muted-foreground text-pretty">
                        Estudos mostram que adicionar Equilíbrio e Visão aumenta significativamente a detecção de AVC que
                        afectam a parte posterior do cérebro.
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {FAST_CARDS.map((c) => (
                <ToggleCard
                  key={c.field}
                  icon={c.icon}
                  label={c.label}
                  checked={state[c.field]}
                  onCheckedChange={(v) => setField(c.field, v)}
                />
              ))}

              <Field className="mt-1">
                <FieldLabel>Há quanto tempo notou estes sintomas?</FieldLabel>
                <Select
                  value={state.tempo_inicio_sintomas || undefined}
                  onValueChange={(v) => setField("tempo_inicio_sintomas", String(v))}
                >
                  <SelectTrigger className="h-11 w-full rounded-xl">
                    <SelectValue placeholder="Selecione uma opção" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {TEMPO_OPTIONS.map((opt) => (
                        <SelectItem key={opt} value={opt}>
                          {opt}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>

              <AnimatePresence>
                {fastTriggered && (
                  <motion.div
                    initial={reduce ? false : { opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.25 }}
                    className="overflow-hidden"
                  >
                    <div className="flex items-start gap-3 rounded-2xl border border-risk-high/30 bg-risk-high-soft p-4">
                      <ShieldAlert className="mt-0.5 size-5 shrink-0" style={{ color: "var(--risk-high)" }} aria-hidden />
                      <p className="text-sm leading-relaxed" style={{ color: "var(--risk-high-foreground)" }}>
                        Isto pode ser importante — vamos continuar a avaliação rapidamente.
                      </p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* Steps 2-4 - card grids */}
          {step >= 1 && step <= 3 && (
            <div className="grid grid-cols-1 gap-3">
              {cardsFor.map((c) => (
                <ToggleCard
                  key={c.field}
                  icon={c.icon}
                  label={c.label}
                  checked={state[c.field]}
                  onCheckedChange={(v) => setField(c.field, v)}
                />
              ))}
            </div>
          )}

          {/* Step 5 - age & sexo */}
          {step === 4 && (
            <div className="flex flex-col gap-5">
              <Field data-invalid={state.age !== "" && !ageValid ? true : undefined}>
                <FieldLabel htmlFor="age">A sua idade</FieldLabel>
                <Input
                  id="age"
                  inputMode="numeric"
                  type="number"
                  min={1}
                  max={129}
                  placeholder="Ex.: 58"
                  aria-invalid={state.age !== "" && !ageValid ? true : undefined}
                  className="h-13 rounded-xl text-lg"
                  value={state.age === "" ? "" : state.age}
                  onChange={(e) => {
                    const val = e.target.value
                    setField("age", val === "" ? "" : Number(val))
                  }}
                />
                {state.age !== "" && !ageValid ? (
                  <p className="text-sm text-destructive">Introduza uma idade entre 1 e 129.</p>
                ) : null}
              </Field>

              <Field>
                <FieldLabel>O seu sexo</FieldLabel>
                <div role="radiogroup" aria-label="Sexo" className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {SEXO_OPTIONS.map((opt) => {
                    const selected = state.sexo === opt.value
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => setField("sexo", opt.value as Sexo)}
                        className={cn(
                          "flex h-12 items-center justify-center rounded-xl border px-3 text-sm font-medium outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/40",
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
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Navigation */}
      <div className="flex items-center gap-3 pt-2">
        <Button variant="outline" size="lg" className="rounded-full" onClick={handleBack}>
          <ArrowLeft data-icon="inline-start" />
          {step === 0 ? "Sair" : "Voltar"}
        </Button>
        <Button
          size="lg"
          className={cn("flex-1 rounded-full text-base shadow-sm transition-transform hover:scale-[1.01] active:scale-[0.99]")}
          onClick={handleNext}
          disabled={!canAdvance}
        >
          {step < 4 ? "Continuar" : "Avaliar agora"}
          <ArrowRight data-icon="inline-end" />
        </Button>
      </div>
    </div>
  )
}
