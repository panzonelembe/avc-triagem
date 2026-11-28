"use client"

import { useEffect, useRef, useState } from "react"
import { motion, useReducedMotion } from "framer-motion"
import {
  BrainCog,
  CircleCheck,
  Download,
  FileText,
  History,
  Info,
  LayoutDashboard,
  Lightbulb,
  Phone,
  RefreshCw,
  Share2,
  ShieldAlert,
  Stethoscope,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react"
import { type AssessmentResult, type EmergenciaContacto, getRiskConfig } from "@/lib/avc"
import { buildReportDoc, reportFileName } from "@/lib/report"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { RadialGauge } from "@/components/avc/radial-gauge"

const RISK_ICON: Record<string, LucideIcon> = {
  emergencia_fast: ShieldAlert,
  alto: TriangleAlert,
  moderado: Stethoscope,
  baixo: CircleCheck,
}

type PriorityStyle = { bg: string; fg: string; ring: string; pulse: boolean }

const PRIORITY_STYLE: Record<EmergenciaContacto["prioridade"], PriorityStyle> = {
  critica: { bg: "var(--risk-emergency)", fg: "var(--card)", ring: "var(--risk-emergency)", pulse: true },
  alta: { bg: "var(--risk-high)", fg: "var(--card)", ring: "var(--risk-high)", pulse: false },
  media: { bg: "var(--risk-moderate)", fg: "var(--risk-moderate-foreground)", ring: "var(--risk-moderate)", pulse: false },
}

function EmergencyBanner({ contacto }: { contacto: EmergenciaContacto }) {
  const reduce = useReducedMotion()
  const ref = useRef<HTMLAnchorElement>(null)
  const style = PRIORITY_STYLE[contacto.prioridade] ?? PRIORITY_STYLE.media

  // For critical priority, focus the button on mount so Enter triggers the call.
  useEffect(() => {
    if (contacto.prioridade === "critica") {
      ref.current?.focus()
    }
  }, [contacto.prioridade])

  const pulse = style.pulse && !reduce

  return (
    <motion.div
      role="alert"
      initial={reduce ? false : { opacity: 0, y: -8 }}
      animate={
        pulse
          ? { opacity: 1, y: 0, scale: [1, 1.02, 1] }
          : { opacity: 1, y: 0 }
      }
      transition={
        pulse
          ? { scale: { duration: 1.4, repeat: Number.POSITIVE_INFINITY, ease: "easeInOut" }, opacity: { duration: 0.3 } }
          : { duration: 0.3 }
      }
      className="flex flex-col gap-1 rounded-2xl p-1 shadow-lg"
      style={{ backgroundColor: style.bg }}
    >
      {/*
        Real anchor with a tel: href (never a JS-only onClick) — some mobile
        browsers only trigger the dialer from a genuine tel: link. Note: tel:
        links only open a dialer on actual phones (mobile browser or installed
        PWA); on desktop they do nothing. That is expected OS behaviour, not a bug.
      */}
      <a
        ref={ref}
        href={`tel:${contacto.numero}`}
        className="flex flex-col items-center gap-1.5 rounded-xl px-5 py-4 text-center outline-none focus-visible:ring-4 focus-visible:ring-offset-2"
        style={{ color: style.fg }}
      >
        <span className="flex items-center gap-2 text-lg font-bold tracking-tight">
          <Phone className="size-5 shrink-0" aria-hidden />
          Ligar agora para {contacto.servico} ({contacto.numero})
        </span>
        <span className="text-sm font-medium opacity-90 text-pretty">{contacto.motivo}</span>
      </a>
    </motion.div>
  )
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
  const fatores = result.fatores_contribuintes ?? []
  const adicionais = result.sintomas_adicionais ?? []
  // Only show "outros sintomas" that are not already listed as contributing signs.
  const outrosSintomas = adicionais.filter((s) => !fatores.includes(s))
  const anyResult = result as any
  const janela = anyResult.janela_terapeutica ?? null
  const marcos = janela?.marcos ?? null
  const riscoBasal = anyResult.risco_basal ?? null
  const narrativaTexto =
    typeof result.explicacao_narrativa === "string" ? result.explicacao_narrativa.trim() : ""
  const [sharing, setSharing] = useState(false)
  const [canShare, setCanShare] = useState(false)

  // Detect Web Share (with files) support after mount to avoid hydration mismatch.
  useEffect(() => {
    try {
      const probe = new File([new Blob()], "probe.pdf", { type: "application/pdf" })
      const supported =
        "share" in navigator && "canShare" in navigator && navigator.canShare({ files: [probe] })
      setCanShare(Boolean(supported))
    } catch {
      setCanShare(false)
    }
  }, [])

  const handleDownload = () => {
    const doc = buildReportDoc(result)
    doc.save(reportFileName())
  }

  const handleShare = async () => {
    setSharing(true)
    try {
      const doc = buildReportDoc(result)
      const name = reportFileName()
      const blob = doc.output("blob")
      const file = new File([blob], name, { type: "application/pdf" })

      if (
        typeof navigator !== "undefined" &&
        "share" in navigator &&
        "canShare" in navigator &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share({ files: [file], title: "Relatório CuidaAVC" })
      } else {
        doc.save(name)
      }
    } catch (err) {
      // AbortError happens when the user cancels the share sheet — ignore it.
      if (!(err instanceof DOMException && err.name === "AbortError")) {
        console.log("[v0] share failed, falling back to download:", err)
      }
    } finally {
      setSharing(false)
    }
  }

  return (
    <div className="flex flex-col gap-5 py-4">
      {result.emergencia_contacto ? <EmergencyBanner contacto={result.emergencia_contacto} /> : null}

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

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1.5 text-xs font-medium text-secondary-foreground">
              {isML ? <BrainCog className="size-3.5" aria-hidden /> : <ShieldAlert className="size-3.5" aria-hidden />}
              Avaliado por: {isML ? "Inteligência Artificial" : "Critério Clínico BE-FAST"}
            </span>
            {result.calculado_offline ? (
              <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground" title="Calculado offline no dispositivo">
                Calculado offline no dispositivo
              </span>
            ) : null}
          </div>
        </div>
      </Card>

      {/* Porque este resultado? — full narrative explanation */}
      {narrativaTexto ? (
        <Card className="rounded-2xl p-5 shadow-sm">
          <div className="flex items-center gap-2">
            <Lightbulb className="size-4.5 shrink-0 text-primary" aria-hidden />
            <h3 className="text-base font-semibold text-foreground">Porque este resultado?</h3>
          </div>
          <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground text-pretty">
            {narrativaTexto}
          </p>
        </Card>
      ) : null}

      {/* Janela terapêutica — tolerante a registos antigos (marcos null esconde a régua) */}
      {janela ? (
        <Card className="rounded-2xl p-5 shadow-sm">
          <h3 className="text-base font-semibold text-foreground">Janela terapêutica</h3>
          {janela.mensagem ? (
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground text-pretty">
              {janela.mensagem}
            </p>
          ) : null}
          {marcos ? (
            <div className="mt-3 flex flex-wrap gap-2">
              {Array.isArray(marcos.cruzados)
                ? marcos.cruzados.map((m: any, idx: number) => (
                    <span
                      key={`${m?.minuto ?? idx}`}
                      className="inline-flex items-center rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground"
                    >
                      ✓ {m?.rotulo ?? ""}
                    </span>
                  ))
                : null}
              {marcos.proximo ? (
                <span className="inline-flex items-center rounded-full bg-secondary px-2.5 py-1 text-xs font-medium text-secondary-foreground">
                  Próximo: {marcos.proximo.rotulo}
                  {typeof marcos.proximo.faltam === "number"
                    ? ` (faltam ${marcos.proximo.faltam} min)`
                    : ""}
                </span>
              ) : null}
            </div>
          ) : null}
        </Card>
      ) : null}

      {/* Risco basal — oculto quando pontos === 0 */}
      {riscoBasal && typeof riscoBasal.pontos === "number" && riscoBasal.pontos > 0 ? (
        <Card className="rounded-2xl p-5 shadow-sm">
          <h3 className="text-base font-semibold text-foreground">
            Risco basal ({riscoBasal.pontos} {riscoBasal.pontos === 1 ? "ponto" : "pontos"})
          </h3>
          {Array.isArray(riscoBasal.fatores) && riscoBasal.fatores.length > 0 ? (
            <p className="mt-2 text-sm text-muted-foreground text-pretty">
              {riscoBasal.fatores.join(", ")}
            </p>
          ) : null}
        </Card>
      ) : null}

      {/* Sinais identificados */}
      {fatores.length > 0 ? (
        <Card className="rounded-2xl p-4 shadow-sm">
          <p className="text-sm font-medium text-foreground text-pretty">Sinais identificados:</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {fatores.map((fator, i) => (
              <span
                key={`${fator}-${i}`}
                className="inline-flex items-center rounded-full bg-secondary px-3 py-1.5 text-sm font-medium text-secondary-foreground"
              >
                {fator}
              </span>
            ))}
          </div>
        </Card>
      ) : null}

      {/* Outros sintomas reportados */}
      {outrosSintomas.length > 0 ? (
        <Card className="rounded-2xl p-4 shadow-sm">
          <p className="text-sm font-medium text-foreground text-pretty">Outros sintomas reportados:</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {outrosSintomas.map((sintoma, i) => (
              <span
                key={`${sintoma}-${i}`}
                className="inline-flex items-center rounded-full bg-muted px-3 py-1.5 text-sm font-medium text-muted-foreground"
              >
                {sintoma}
              </span>
            ))}
          </div>
        </Card>
      ) : null}

      {/* Disclaimer */}
      <div className="flex items-start gap-3 rounded-2xl border border-border bg-muted p-4">
        <Info className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
        <p className="text-sm leading-relaxed text-muted-foreground text-pretty">{result.disclaimer}</p>
      </div>

      {/* Report actions */}
      <div className="flex items-center gap-3">
        <Button
          variant="outline"
          size="lg"
          className="flex-1 rounded-full"
          onClick={handleDownload}
        >
          <FileText data-icon="inline-start" />
          Gerar Relatório
        </Button>
        <Button
          variant="outline"
          size="lg"
          className="flex-1 rounded-full"
          onClick={handleShare}
          disabled={sharing}
        >
          {canShare ? <Share2 data-icon="inline-start" /> : <Download data-icon="inline-start" />}
          {canShare ? "Partilhar" : "Descarregar PDF"}
        </Button>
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
