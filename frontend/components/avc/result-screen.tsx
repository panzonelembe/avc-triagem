"use client"

import { motion, useReducedMotion } from "framer-motion"
import {
  BrainCog,
  CircleCheck,
  History,
  Info,
  LayoutDashboard,
  RefreshCw,
  ShieldAlert,
  Stethoscope,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react"
import { type AssessmentResult, getRiskConfig } from "@/lib/avc"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { RadialGauge } from "@/components/avc/radial-gauge"

const RISK_ICON: Record<string, LucideIcon> = {
  emergencia_fast: ShieldAlert,
  alto: TriangleAlert,
  moderado: Stethoscope,
  baixo: CircleCheck,
}

export function ResultScreen({
  result,
  onRestart,
  onNavigate,
}: {
  result: AssessmentResult
  onRestart: () => void
  onNavigate: (s: "history" | "dashboard") => void
}) {
  const reduce = useReducedMotion()
  const cfg = getRiskConfig(result.resultado_risco)
  const Icon = RISK_ICON[result.resultado_risco] ?? CircleCheck
  const isML = result.fonte_alerta === "modelo_ml"

  return (
    <div className="flex flex-col gap-5 py-4">
      <Card
        className="overflow-hidden rounded-3xl border-l-4 p-0 shadow-sm"
        style={{ borderLeftColor: cfg.color }}
      >
        <div className="flex flex-col items-center gap-5 p-6 text-center sm:p-8">
          <motion.div
            initial={reduce ? false : { scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 200, damping: 16 }}
            className="flex size-20 items-center justify-center rounded-full"
            style={{ backgroundColor: cfg.soft }}
          >
            <Icon className="size-10" style={{ color: cfg.color }} aria-hidden />
          </motion.div>

          <div className="flex flex-col items-center gap-2">
            <span
              className="inline-flex items-center rounded-full px-3 py-1 text-xs font-medium"
              style={{ backgroundColor: cfg.soft, color: cfg.fg }}
            >
              {cfg.label}
            </span>
            <h2 className="text-2xl font-semibold tracking-tight text-foreground text-balance sm:text-3xl">
              {cfg.label}
            </h2>
            <p className="max-w-md text-base leading-relaxed text-muted-foreground text-pretty">
              {result.mensagem}
            </p>
          </div>

          {result.probabilidade !== null && result.probabilidade !== undefined ? (
            <RadialGauge value={result.probabilidade} color={cfg.color} />
          ) : null}

          <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1.5 text-xs font-medium text-secondary-foreground">
            {isML ? <BrainCog className="size-3.5" aria-hidden /> : <ShieldAlert className="size-3.5" aria-hidden />}
            Avaliado por: {isML ? "Inteligência Artificial" : "Regra Clínica FAST"}
          </span>
        </div>
      </Card>

      {/* Disclaimer */}
      <div className="flex items-start gap-3 rounded-2xl border border-border bg-muted p-4">
        <Info className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
        <p className="text-sm leading-relaxed text-muted-foreground text-pretty">{result.disclaimer}</p>
      </div>

      {/* Actions */}
      <div className="flex flex-col gap-3">
        <Button
          size="lg"
          className="h-12 rounded-full text-base shadow-sm transition-transform hover:scale-[1.01] active:scale-[0.99]"
          onClick={onRestart}
        >
          <RefreshCw data-icon="inline-start" />
          Nova Avaliação
        </Button>
        <div className="flex items-center gap-3">
          <Button variant="outline" size="lg" className="flex-1 rounded-full" onClick={() => onNavigate("history")}>
            <History data-icon="inline-start" />
            Ver Histórico
          </Button>
          <Button variant="outline" size="lg" className="flex-1 rounded-full" onClick={() => onNavigate("dashboard")}>
            <LayoutDashboard data-icon="inline-start" />
            Ver Painel
          </Button>
        </div>
      </div>
    </div>
  )
}
