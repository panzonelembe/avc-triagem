"use client"

import { useEffect, useRef, useState } from "react"
import { motion, useReducedMotion } from "framer-motion"
import {
  BrainCog,
  Check,
  CircleCheck,
  Clock,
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
import { inicioRegistadoNeutro, type Janela, janelaAplicavel, MARCOS_MIN } from "@/lib/janela-terapeutica"
import { buildReportDoc, reportFileName } from "@/lib/report"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { PrimeirosSocorros } from "@/components/avc/primeiros-socorros"
import { RadialGauge } from "@/components/avc/radial-gauge"
import { cn } from "@/lib/utils"

const RISK_ICON: Record<string, LucideIcon> = {
  emergencia_fast: ShieldAlert,
  alto: TriangleAlert,
  moderado: Stethoscope,
  baixo: CircleCheck,
}

const TAG_LABELS: Record<string, string> = {
  suspeita_hemorragica: "Suspeita hemorrágica",
  anticoagulacao: "Anticoagulação",
  sangramento_ativo: "Sangramento ativo",
  fora_da_janela: "Fora da janela",
  pediatrico: "Idade pediátrica",
}

const JANELA_PRIORIDADE_CLASS: Record<string, string> = {
  critica: "border-red-300 bg-red-50 text-red-950",
  alta: "border-orange-300 bg-orange-50 text-orange-950",
  media: "border-amber-300 bg-amber-50 text-amber-950",
  investigacao: "border-border bg-muted text-foreground",
}

function formatarProbabilidade(p: number): string {
  const bruto = p <= 1 ? p : p / 100
  if (bruto < 1 && Number(bruto.toFixed(4)) >= 1) {
    return "99,99%"
  }
  return `${(bruto * 100).toFixed(2).replace(".", ",")}%`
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

  useEffect(() => {
    if (contacto.prioridade === "critica") {
      ref.current?.focus()
    }
  }, [contacto.prioridade])

  const pulse = style.pulse && !reduce

  return (
    <motion.div
      data-guia="res-ligar"
      role="alert"
      initial={reduce ? false : { opacity: 0, y: -8 }}
      animate={pulse ? { opacity: 1, y: 0, scale: [1, 1.02, 1] } : { opacity: 1, y: 0 }}
      transition={
        pulse
          ? { scale: { duration: 1.4, repeat: Number.POSITIVE_INFINITY, ease: "easeInOut" }, opacity: { duration: 0.3 } }
          : { duration: 0.3 }
      }
      className="flex flex-col gap-1 rounded-2xl p-1 shadow-lg"
      style={{ backgroundColor: style.bg }}
    >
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
        <span className="text-xs uppercase tracking-wide opacity-80">Prioridade: {contacto.prioridade}</span>
      </a>
    </motion.div>
  )
}

function ReguaMarcos({ marcos }: { marcos: NonNullable<Janela["marcos"]> }) {
  const cruzadosSet = new Set((marcos.cruzados ?? []).map((c) => c.minuto))
  const proximoMin = marcos.proximo?.minuto ?? null
  const proximoTexto = marcos.proximo
    ? marcos.proximo.faltam === null
      ? "marco pendente"
      : `faltam ${marcos.proximo.faltam} min`
    : "todos os marcos cruzados"

  return (
    <section
      data-guia="res-regua"
      aria-label={`Régua de marcos da janela terapêutica: ${proximoTexto}`}
      className="rounded-2xl border border-border bg-card p-4 shadow-sm"
    >
      <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        <Clock className="size-3.5" aria-hidden />
        Marcos da janela terapêutica
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {MARCOS_MIN.map(([minuto, rotulo]) => {
          const cruzado = cruzadosSet.has(minuto)
          const ehProximo = proximoMin === minuto
          const faltam = ehProximo ? marcos.proximo?.faltam ?? null : null

          return (
            <div
              key={minuto}
              className={cn(
                "flex flex-col justify-between gap-1.5 rounded-xl border p-2.5 text-xs transition-colors",
                cruzado
                  ? "border-border bg-muted text-muted-foreground"
                  : ehProximo
                    ? "border-primary bg-primary/10 font-medium text-foreground ring-1 ring-primary/30"
                    : "border-border/60 bg-card text-muted-foreground opacity-45",
              )}
            >
              <span className="leading-snug">
                {cruzado ? (
                  <span className="inline-flex items-center gap-1 font-medium">
                    <Check className="size-3.5 shrink-0" aria-hidden />
                    {rotulo}
                  </span>
                ) : (
                  rotulo
                )}
              </span>
              {ehProximo ? (
                <span className="font-semibold text-primary">
                  {faltam === null ? "marco pendente" : `faltam ${faltam} min`}
                </span>
              ) : null}
            </div>
          )
        })}
      </div>
    </section>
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

  const isEmergencia = result.resultado_risco === "emergencia_fast"
  const janela = result.janela_terapeutica ?? null
  // Baixo/moderado: sem sinais agudos, a faixa "Elegível a trombólise..." e a
  // régua de marcos contradiriam o resultado. Mostra só a hora registada.
  const mostrarJanela = janelaAplicavel(result.resultado_risco)
  const marcos = mostrarJanela ? janela?.marcos ?? null : null
  const inicioNeutro = mostrarJanela ? null : inicioRegistadoNeutro(janela)
  const riscoBasal = result.risco_basal ?? null
  const pisoAplicado = riscoBasal?.piso_aplicado ?? null
  const sinaisAlarme = result.sinais_alarme ?? null
  const tags = Array.isArray(result.tags) ? result.tags : []
  const fatores = Array.isArray(result.fatores_contribuintes) ? result.fatores_contribuintes : []
  const adicionais = Array.isArray(result.sintomas_adicionais) ? result.sintomas_adicionais : []
  const outrosSintomas = adicionais.filter((s) => !fatores.includes(s))
  const narrativaTexto =
    typeof result.explicacao_narrativa === "string" ? result.explicacao_narrativa.trim() : ""

  const [sharing, setSharing] = useState(false)
  const [canShare, setCanShare] = useState(false)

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
    } catch {
      // AbortError ou falha na partilha — descarregamento já tratado acima
    } finally {
      setSharing(false)
    }
  }

  const fonteLabel =
    result.fonte_alerta === "modelo_ml"
      ? "Inteligência Artificial"
      : result.fonte_alerta === "regra_alarme"
        ? "Sinais de Alarme"
        : "Critério Clínico BE-FAST"

  return (
    <div className="flex flex-col gap-5 py-4">
      {/* 0. Emergência: ligar e primeiros socorros no topo absoluto */}
      {isEmergencia ? (
        <>
          {result.emergencia_contacto ? <EmergencyBanner contacto={result.emergencia_contacto} /> : null}
          <PrimeirosSocorros comConvulsao={sinaisAlarme?.presentes?.includes("convulsão") ?? false} />
        </>
      ) : null}

      {/* 1. Faixa da janela (só com sinais agudos) ou hora registada, neutra */}
      {mostrarJanela && janela?.mensagem ? (
        <div
          data-guia="res-janela"
          className={cn(
            "rounded-2xl border p-4 shadow-sm",
            JANELA_PRIORIDADE_CLASS[janela.prioridade] ?? JANELA_PRIORIDADE_CLASS.investigacao,
          )}
        >
          <p className="text-sm font-medium leading-relaxed text-pretty">{janela.mensagem}</p>
          {janela.aviso ? <p className="mt-1 text-xs opacity-80">{janela.aviso}</p> : null}
        </div>
      ) : null}
      {inicioNeutro ? (
        <div
          data-guia="res-janela"
          className="flex items-start gap-3 rounded-2xl border border-border bg-muted p-4 text-foreground"
        >
          <Clock className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
          <div>
            <p className="text-sm leading-relaxed text-pretty">{inicioNeutro}</p>
            {janela?.aviso ? <p className="mt-1 text-xs opacity-80">{janela.aviso}</p> : null}
          </div>
        </div>
      ) : null}

      {/* 2. Régua de marcos */}
      {marcos ? <ReguaMarcos marcos={marcos} /> : null}

      {/* 3. Banner de emergência (nos outros níveis; na emergência já está no topo) */}
      {!isEmergencia && result.emergencia_contacto ? <EmergencyBanner contacto={result.emergencia_contacto} /> : null}

      {/* 4. aviso_terapeutico */}
      {result.aviso_terapeutico ? (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
          <TriangleAlert className="mt-0.5 size-5 shrink-0 text-amber-700" aria-hidden />
          <p className="text-sm leading-relaxed text-pretty">{result.aviso_terapeutico}</p>
        </div>
      ) : null}

      {/* 5. aviso_pediatrico */}
      {result.aviso_pediatrico ? (
        <div className="flex items-start gap-3 rounded-2xl border border-border bg-muted p-4 text-foreground">
          <Info className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
          <p className="text-sm leading-relaxed text-pretty">{result.aviso_pediatrico}</p>
        </div>
      ) : null}

      {/* 6. sinais_alarme.nota */}
      {sinaisAlarme?.nota ? (
        <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-950">
          <ShieldAlert className="mt-0.5 size-5 shrink-0 text-red-700" aria-hidden />
          <p className="text-sm leading-relaxed text-pretty">{sinaisAlarme.nota}</p>
        </div>
      ) : null}

      {/* 7. Chips de tags */}
      {tags.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {tags.map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center rounded-full border border-border bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground"
            >
              {TAG_LABELS[tag] ?? tag}
            </span>
          ))}
        </div>
      ) : null}

      {/* 8. Gauge do risco + 9. Probabilidade */}
      <Card
        data-guia="res-cartao"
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

          {typeof result.probabilidade === "number" ? (
            pisoAplicado === null ? (
              <RadialGauge
                value={result.probabilidade}
                color={cfg.color}
                label={formatarProbabilidade(result.probabilidade)}
              />
            ) : (
              <p className="text-xs text-muted-foreground">
                Probabilidade do modelo: {formatarProbabilidade(result.probabilidade)} — risco elevado por histórico
              </p>
            )
          ) : null}

          <div className="flex flex-wrap items-center justify-center gap-2">
            <span
              data-guia="res-fonte"
              className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1.5 text-xs font-medium text-secondary-foreground"
            >
              {isML ? <BrainCog className="size-3.5" aria-hidden /> : <ShieldAlert className="size-3.5" aria-hidden />}
              Avaliado por: {fonteLabel}
            </span>
            {result.calculado_offline ? (
              <span
                className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground"
                title="Calculado offline no dispositivo"
              >
                Calculado offline no dispositivo
              </span>
            ) : null}
          </div>
        </div>
      </Card>

      {/* 10. explicacao_narrativa */}
      {narrativaTexto ? (
        <Card data-guia="res-porque" className="rounded-2xl p-5 shadow-sm">
          <div className="flex items-center gap-2">
            <Lightbulb className="size-4.5 shrink-0 text-primary" aria-hidden />
            <h3 className="text-base font-semibold text-foreground">Porque este resultado?</h3>
          </div>
          <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground text-pretty">{narrativaTexto}</p>
        </Card>
      ) : null}

      {/* 11. fatores_contribuintes */}
      {fatores.length > 0 ? (
        <Card data-guia="res-sinais" className="rounded-2xl p-4 shadow-sm">
          <p className="text-sm font-medium text-foreground text-pretty">Sinais identificados:</p>
          <ul className="mt-2.5 flex flex-wrap gap-2">
            {fatores.map((fator, i) => (
              <li
                key={`${fator}-${i}`}
                className="inline-flex items-center rounded-full bg-secondary px-3 py-1.5 text-sm font-medium text-secondary-foreground"
              >
                {fator}
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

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

      {/* 12. risco_basal */}
      {riscoBasal && typeof riscoBasal.pontos === "number" && riscoBasal.pontos > 0 ? (
        <Card data-guia="res-basal" className="rounded-2xl p-5 shadow-sm">
          <h3 className="text-base font-semibold text-foreground">Risco basal: {riscoBasal.pontos} pontos</h3>
          {Array.isArray(riscoBasal.fatores) && riscoBasal.fatores.length > 0 ? (
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
              {riscoBasal.fatores.map((f, idx) => (
                <li key={`${f}-${idx}`}>{f}</li>
              ))}
            </ul>
          ) : null}
          {riscoBasal.piso_aplicado ? (
            <p className="mt-2 text-xs font-medium text-foreground">
              piso aplicado: {riscoBasal.piso_aplicado}
            </p>
          ) : null}
        </Card>
      ) : null}

      {/* 13. disclaimer */}
      {result.disclaimer ? (
        <div className="flex items-start gap-3 rounded-2xl border border-border bg-muted p-4">
          <Info className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
          <p className="text-sm leading-relaxed text-muted-foreground text-pretty">{result.disclaimer}</p>
        </div>
      ) : null}

      {/* 14. Botão de PDF */}
      <div data-guia="res-relatorio" className="flex items-center gap-3">
        <Button variant="outline" size="lg" className="flex-1 rounded-full" onClick={handleDownload}>
          <FileText data-icon="inline-start" />
          Gerar Relatório
        </Button>
        <Button variant="outline" size="lg" className="flex-1 rounded-full" onClick={handleShare} disabled={sharing}>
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
          data-guia="res-nova"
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
