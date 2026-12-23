"use client"

import { useMemo, useState } from "react"
import { AlertTriangle, Clock, ExternalLink, Trash2 } from "lucide-react"
import { getRiskConfig, RISK_CONFIG, type HistoryEntry, type RiskLevel } from "@/lib/avc"
import { clearAssessments } from "@/lib/local-history"
import { useHistory } from "@/lib/use-history"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { ErrorState } from "@/components/avc/states"

const RISK_ORDER: RiskLevel[] = ["emergencia_fast", "alto", "moderado", "baixo"]
const AGE_BINS = ["0–17", "18–39", "40–59", "60–74", "75+"] as const

const JANELA_LABELS: Record<string, string> = {
  critico: "Janela de trombólise (≤ 4,5 h)",
  trombectomia_ideal: "Trombectomia ideal (4,5–6 h)",
  janela_estendida: "Janela estendida (6–24 h)",
  indeterminado: "Início indeterminado",
  suporte: "Fora da janela (> 24 h)",
}

function ageBin(age: number): (typeof AGE_BINS)[number] {
  if (age <= 17) return "0–17"
  if (age <= 39) return "18–39"
  if (age <= 59) return "40–59"
  if (age <= 74) return "60–74"
  return "75+"
}

function getJanelaEstado(entry: HistoryEntry): string | null {
  const anyEntry = entry as any
  return anyEntry.janela_estado ?? anyEntry.janela_terapeutica?.estado ?? null
}

function hasSuspeitaHemorragica(entry: HistoryEntry): boolean {
  const anyEntry = entry as any
  return Boolean(
    anyEntry.cefaleia_subita_intensa ||
      anyEntry.tags?.includes?.("suspeita_hemorragica")
  )
}

function formatShortDate(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return new Intl.DateTimeFormat("pt-PT", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d)
}

function formatRelativeDate(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  const diffSec = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000))
  if (diffSec < 60) return "agora mesmo"
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return `há ${diffMin} min`
  const diffHoras = Math.floor(diffMin / 60)
  if (diffHoras < 24) return `há ${diffHoras} h`
  const diffDias = Math.floor(diffHoras / 24)
  return `há ${diffDias} d`
}

function FewDataMessage() {
  return (
    <div className="flex min-h-[120px] items-center justify-center rounded-xl border border-dashed border-border bg-muted/40 px-4 py-6 text-center">
      <p className="text-sm text-muted-foreground">poucos dados para este gráfico</p>
    </div>
  )
}

export function DashboardScreen({
  onStart,
  onOpenResult,
}: {
  onStart: () => void
  onOpenResult?: (entry: HistoryEntry) => void
}) {
  const { history, isLoading, error, reload } = useHistory()
  const [confirmandoLimpeza, setConfirmandoLimpeza] = useState(false)

  const stats = useMemo(() => {
    const total = history.length
    const sortedAsc = [...history].sort((a, b) => a.created_at.localeCompare(b.created_at))
    const oldest = sortedAsc[0]?.created_at ?? null
    const newest = sortedAsc[sortedAsc.length - 1]?.created_at ?? null

    // Contadores (sempre visíveis com N >= 1)
    const foraDaJanela = history.filter((h) => getJanelaEstado(h) === "suporte").length
    const suspeitaHemorragica = history.filter(hasSuspeitaHemorragica).length

    // Risco (mínimo 5)
    const riskCounts: Record<RiskLevel, number> = {
      emergencia_fast: 0,
      alto: 0,
      moderado: 0,
      baixo: 0,
    }
    for (const h of history) {
      if (h.resultado_risco in riskCounts) {
        riskCounts[h.resultado_risco] += 1
      }
    }
    const riskBars = RISK_ORDER.filter((lvl) => riskCounts[lvl] > 0).map((lvl) => ({
      level: lvl,
      label: RISK_CONFIG[lvl].short,
      color: RISK_CONFIG[lvl].color,
      count: riskCounts[lvl],
      pct: total > 0 ? Math.round((riskCounts[lvl] / total) * 100) : 0,
    }))

    // Faixa etária (mínimo 5)
    // Idade não informada (emergência rápida) fica fora: Number(null) daria 0.
    const validAges = history
      .filter((h) => h.age !== null && h.age !== undefined)
      .map((h) => Number(h.age))
      .filter((n) => Number.isFinite(n) && n >= 0)
    const ageMap: Record<(typeof AGE_BINS)[number], number> = {
      "0–17": 0,
      "18–39": 0,
      "40–59": 0,
      "60–74": 0,
      "75+": 0,
    }
    for (const a of validAges) {
      ageMap[ageBin(a)] += 1
    }
    const ageMax = Math.max(1, ...Object.values(ageMap))
    const ageBars = AGE_BINS.map((bin) => ({
      bin,
      count: ageMap[bin],
      pct: Math.round((ageMap[bin] / ageMax) * 100),
    }))

    // Sexo (mínimo 8)
    let masculino = 0
    let feminino = 0
    let prefiroNaoDizer = 0
    for (const h of history) {
      if (h.sexo === "masculino") masculino += 1
      else if (h.sexo === "feminino") feminino += 1
      else prefiroNaoDizer += 1
    }
    const sexMax = Math.max(1, masculino, feminino)

    // 5 mais recentes
    const recent = [...history]
      .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))
      .slice(0, 5)

    return {
      total,
      oldest,
      newest,
      foraDaJanela,
      suspeitaHemorragica,
      riskBars,
      validAgeCount: validAges.length,
      ageBars,
      masculino,
      feminino,
      prefiroNaoDizer,
      sexMax,
      recent,
    }
  }, [history])

  async function handleClearHistory() {
    await clearAssessments()
    setConfirmandoLimpeza(false)
    reload()
  }

  if (isLoading) {
    return (
      <div className="flex flex-col gap-5 py-4">
        <Skeleton className="h-8 w-52" />
        <div className="grid grid-cols-2 gap-3">
          <Skeleton className="h-20 rounded-2xl" />
          <Skeleton className="h-20 rounded-2xl" />
        </div>
        <Skeleton className="h-48 rounded-2xl" />
        <Skeleton className="h-48 rounded-2xl" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="py-4">
        <ErrorState message={error.message} onRetry={reload} />
      </div>
    )
  }

  if (stats.total === 0) {
    return (
      <div
        data-guia="painel-vazio"
        className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-dashed border-border bg-card px-6 py-14 text-center shadow-sm"
      >
        <p className="text-base font-medium text-foreground">Nenhuma triagem registada ainda</p>
        <Button onClick={onStart}>Iniciar triagem</Button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-5 py-4">
      {/* Cabeçalho */}
      <div data-guia="painel-resumo" className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="text-2xl font-semibold tracking-tight text-foreground">
            Dados deste dispositivo
          </h2>
          <p className="text-sm text-muted-foreground">
            {stats.total} {stats.total === 1 ? "registo" : "registos"}
            {stats.oldest && stats.newest
              ? ` · ${formatShortDate(stats.oldest)} – ${formatShortDate(stats.newest)}`
              : null}
          </p>
        </div>
        {confirmandoLimpeza ? (
          <div className="flex items-center gap-2 text-sm">
            <span className="text-muted-foreground">
              Apagar {stats.total} {stats.total === 1 ? "registo" : "registos"}?
            </span>
            <Button type="button" size="sm" variant="destructive" onClick={handleClearHistory}>
              Apagar
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setConfirmandoLimpeza(false)}
            >
              Cancelar
            </Button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmandoLimpeza(true)}
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            <Trash2 className="size-3.5" aria-hidden />
            limpar histórico
          </button>
        )}
      </div>

      {/* Contadores (sempre visíveis com N >= 1) */}
      <div data-guia="painel-contadores" className="grid grid-cols-2 gap-3">
        <Card className="rounded-2xl shadow-sm">
          <CardContent className="flex items-center gap-3 p-4">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
              <Clock className="size-5" aria-hidden />
            </span>
            <div className="flex min-w-0 flex-col">
              <span className="text-2xl font-semibold tabular-nums text-foreground">
                {stats.foraDaJanela}
              </span>
              <span className="text-xs text-muted-foreground">Fora da janela</span>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl shadow-sm">
          <CardContent className="flex items-center gap-3 p-4">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
              <AlertTriangle className="size-5" aria-hidden />
            </span>
            <div className="flex min-w-0 flex-col">
              <span className="text-2xl font-semibold tabular-nums text-foreground">
                {stats.suspeitaHemorragica}
              </span>
              <span className="text-xs text-muted-foreground">Suspeita hemorrágica</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Resultado por nível de risco (mínimo 5) */}
      <Card data-guia="painel-niveis" className="rounded-2xl shadow-sm">
        <CardHeader>
          <CardTitle>Resultado por nível de risco</CardTitle>
          <CardDescription>Distribuição dos resultados registados neste dispositivo</CardDescription>
        </CardHeader>
        <CardContent>
          {stats.total < 5 ? (
            <FewDataMessage />
          ) : (
            <div className="flex flex-col gap-3">
              {stats.riskBars.map((bar) => (
                <div key={bar.level} className="flex flex-col gap-1">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-foreground">{bar.label}</span>
                    <span className="tabular-nums text-muted-foreground">
                      {bar.count} ({bar.pct}%)
                    </span>
                  </div>
                  <div className="h-3 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${bar.pct}%`, backgroundColor: bar.color }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Faixa etária (mínimo 5) */}
      <Card data-guia="painel-idade" className="rounded-2xl shadow-sm">
        <CardHeader>
          <CardTitle>Faixa etária (a idade entra no modelo)</CardTitle>
        </CardHeader>
        <CardContent>
          {stats.validAgeCount < 5 ? (
            <FewDataMessage />
          ) : (
            <div className="flex flex-col gap-3">
              {stats.ageBars.map((bar) => (
                <div key={bar.bin} className="flex items-center gap-3">
                  <span className="w-14 shrink-0 text-sm font-medium text-foreground">
                    {bar.bin}
                  </span>
                  <div className="h-3 flex-1 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary transition-all"
                      style={{ width: `${bar.pct}%` }}
                    />
                  </div>
                  <span className="w-8 shrink-0 text-right text-sm tabular-nums text-muted-foreground">
                    {bar.count}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Sexo (mínimo 8) */}
      <Card data-guia="painel-sexo" className="rounded-2xl shadow-sm">
        <CardHeader>
          <CardTitle>Sexo — descritivo, não entra no modelo</CardTitle>
        </CardHeader>
        <CardContent>
          {stats.total < 8 ? (
            <FewDataMessage />
          ) : (
            <div className="flex flex-col gap-3">
              {[
                { label: "Masculino", count: stats.masculino },
                { label: "Feminino", count: stats.feminino },
              ].map((row) => (
                <div key={row.label} className="flex items-center gap-3">
                  <span className="w-24 shrink-0 text-sm font-medium text-foreground">
                    {row.label}
                  </span>
                  <div className="h-3 flex-1 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary/80 transition-all"
                      style={{ width: `${Math.round((row.count / stats.sexMax) * 100)}%` }}
                    />
                  </div>
                  <span className="w-8 shrink-0 text-right text-sm tabular-nums text-muted-foreground">
                    {row.count}
                  </span>
                </div>
              ))}
              {stats.prefiroNaoDizer > 0 ? (
                <p className="text-xs text-muted-foreground">
                  {stats.prefiroNaoDizer}{" "}
                  {stats.prefiroNaoDizer === 1
                    ? "registo com \"Prefiro não dizer\" omitido do gráfico."
                    : "registos com \"Prefiro não dizer\" omitidos do gráfico."}
                </p>
              ) : null}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Últimos registros (substitui área temporal) */}
      <Card data-guia="painel-recentes" className="rounded-2xl shadow-sm">
        <CardHeader>
          <CardTitle>Últimos registos</CardTitle>
          <CardDescription>As 5 triagens mais recentes deste dispositivo</CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="divide-y divide-border">
            {stats.recent.map((entry, idx) => {
              const cfg = getRiskConfig(entry.resultado_risco)
              const estadoJanela = getJanelaEstado(entry)
              const janelaTexto = estadoJanela
                ? JANELA_LABELS[estadoJanela] ?? estadoJanela
                : "Janela não registada"

              return (
                <li
                  key={`${entry.created_at}-${idx}`}
                  className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0"
                >
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <span
                        className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold"
                        style={{ backgroundColor: cfg.soft, color: cfg.fg }}
                      >
                        {cfg.short}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {formatRelativeDate(entry.created_at)}
                      </span>
                    </div>
                    <span className="text-xs text-muted-foreground">{janelaTexto}</span>
                  </div>

                  {onOpenResult ? (
                    <button
                      type="button"
                      onClick={() => onOpenResult(entry)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-primary underline-offset-4 hover:underline"
                    >
                      Abrir resultado
                      <ExternalLink className="size-3" aria-hidden />
                    </button>
                  ) : null}
                </li>
              )
            })}
          </ul>
        </CardContent>
      </Card>
    </div>
  )
}
