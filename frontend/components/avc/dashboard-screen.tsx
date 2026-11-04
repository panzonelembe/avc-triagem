"use client"

import { useMemo } from "react"
import { motion } from "framer-motion"
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Label, Pie, PieChart, XAxis, YAxis } from "recharts"
import { Activity, AlertTriangle, ClipboardList, Users } from "lucide-react"
import { getRiskConfig, type HistoryEntry, type RiskLevel } from "@/lib/avc"
import { useHistory } from "@/lib/use-history"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import { EmptyState, ErrorState } from "@/components/avc/states"

const RISK_ORDER: RiskLevel[] = ["baixo", "moderado", "alto", "emergencia_fast"]
const HIGH_LEVELS: RiskLevel[] = ["alto", "emergencia_fast"]

const SEXO_ORDER = ["Masculino", "Feminino", "Prefiro não dizer"] as const
function sexoLabel(raw: string | null | undefined): string {
  if (raw === "masculino") return "Masculino"
  if (raw === "feminino") return "Feminino"
  return "Prefiro não dizer"
}

const AGE_BINS = ["0-30", "31-45", "46-60", "61-75", "76+"] as const
function ageBin(age: number): string {
  if (age <= 30) return "0-30"
  if (age <= 45) return "31-45"
  if (age <= 60) return "46-60"
  if (age <= 75) return "61-75"
  return "76+"
}

type StackRow = Record<string, string | number> & { group: string; __total: number; __high: number }

/** Builds stacked-bar rows (one per group) with a count per risk level, in a fixed group order. */
function buildStack(history: HistoryEntry[], groupOf: (h: HistoryEntry) => string, order: readonly string[]): StackRow[] {
  const map: Record<string, Record<string, number>> = {}
  for (const h of history) {
    const g = groupOf(h)
    map[g] = map[g] ?? {}
    map[g][h.resultado_risco] = (map[g][h.resultado_risco] ?? 0) + 1
  }
  return order
    .filter((g) => map[g])
    .map((g) => {
      const row: StackRow = { group: g, __total: 0, __high: 0 }
      for (const level of RISK_ORDER) {
        const v = map[g][level] ?? 0
        row[level] = v
        row.__total += v
        if (HIGH_LEVELS.includes(level)) row.__high += v
      }
      return row
    })
}

/** Finds the group with the highest proportion of high-risk cases. */
function topHighGroup(rows: StackRow[]): { group: string; pct: number } | null {
  let best: { group: string; pct: number } | null = null
  for (const row of rows) {
    if (row.__total === 0) continue
    const pct = row.__high / row.__total
    if (!best || pct > best.pct) best = { group: row.group, pct }
  }
  return best ? { group: best.group, pct: Math.round(best.pct * 100) } : null
}

function aggregate(history: HistoryEntry[]) {
  const total = history.length
  const highCount = history.filter((h) => HIGH_LEVELS.includes(h.resultado_risco)).length
  const highPct = total > 0 ? Math.round((highCount / total) * 100) : 0

  const ages = history.map((h) => Number(h.age)).filter((n) => Number.isFinite(n) && n > 0)
  const avgAge = ages.length > 0 ? Math.round(ages.reduce((a, b) => a + b, 0) / ages.length) : null

  // Risk distribution (donut)
  const counts: Record<string, number> = {}
  for (const h of history) counts[h.resultado_risco] = (counts[h.resultado_risco] ?? 0) + 1
  let mostCommon: RiskLevel = "baixo"
  let max = -1
  for (const level of RISK_ORDER) {
    if ((counts[level] ?? 0) > max) {
      max = counts[level] ?? 0
      mostCommon = level
    }
  }
  const distribution = RISK_ORDER.map((level) => ({
    level,
    label: getRiskConfig(level).short,
    value: counts[level] ?? 0,
    color: getRiskConfig(level).color,
  })).filter((d) => d.value > 0)
  const mostCommonPct = total > 0 ? Math.round(((counts[mostCommon] ?? 0) / total) * 100) : 0

  // By sexo (stacked bar)
  const bySex = buildStack(history, (h) => sexoLabel(h.sexo as string), SEXO_ORDER)
  const topSex = topHighGroup(bySex)
  const mostAffectedSex = topSex && topSex.pct > 0 ? topSex.group : null

  // By age range (stacked bar)
  const byAge = buildStack(history, (h) => ageBin(Number(h.age)), AGE_BINS)
  const topAge = topHighGroup(byAge)

  // Over time (stacked area, grouped by day)
  const dayKeys = new Set<string>()
  const byDay: Record<string, Record<string, number>> = {}
  for (const h of history) {
    const d = new Date(h.created_at)
    const key = Number.isNaN(d.getTime()) ? h.created_at : d.toISOString().slice(0, 10)
    dayKeys.add(key)
    byDay[key] = byDay[key] ?? {}
    byDay[key][h.resultado_risco] = (byDay[key][h.resultado_risco] ?? 0) + 1
  }
  const timeline = Object.keys(byDay)
    .sort((a, b) => a.localeCompare(b))
    .map((key) => {
      const parsed = new Date(key)
      const row: Record<string, string | number> = {
        label: Number.isNaN(parsed.getTime())
          ? key
          : new Intl.DateTimeFormat("pt-PT", { day: "2-digit", month: "2-digit" }).format(parsed),
      }
      for (const level of RISK_ORDER) row[level] = byDay[key][level] ?? 0
      return row
    })
  const distinctDays = dayKeys.size

  return {
    total,
    highCount,
    highPct,
    avgAge,
    distribution,
    mostCommon,
    mostCommonPct,
    bySex,
    topSex,
    mostAffectedSex,
    byAge,
    topAge,
    timeline,
    distinctDays,
  }
}

function StatCard({
  icon: Icon,
  label,
  value,
  sub,
  accent,
  index,
}: {
  icon: typeof Activity
  label: string
  value: string | number
  sub?: string
  accent?: string
  index: number
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: index * 0.06 }}
    >
      <Card className="h-full rounded-2xl shadow-sm">
        <CardContent className="flex items-center gap-3 p-4">
          <span
            className="flex size-11 shrink-0 items-center justify-center rounded-xl"
            style={{ backgroundColor: accent ?? "var(--secondary)", color: accent ? "var(--card)" : "var(--primary)" }}
          >
            <Icon className="size-5" aria-hidden />
          </span>
          <div className="flex min-w-0 flex-col">
            <span className="text-2xl font-semibold tabular-nums text-foreground">{value}</span>
            <span className="text-xs text-muted-foreground text-pretty">{label}</span>
            {sub ? <span className="text-xs font-medium text-foreground/70">{sub}</span> : null}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  )
}

/** Shared legend for the risk color mapping. */
function RiskLegend({ levels }: { levels: RiskLevel[] }) {
  return (
    <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
      {levels.map((level) => (
        <span key={level} className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <span className="size-2.5 rounded-full" style={{ backgroundColor: getRiskConfig(level).color }} aria-hidden />
          {getRiskConfig(level).short}
        </span>
      ))}
    </div>
  )
}

function Takeaway({ children }: { children: React.ReactNode }) {
  return <p className="mb-3 text-sm leading-relaxed text-muted-foreground text-pretty">{children}</p>
}

// Chart config mapping every risk level to its label + color (used for tooltips/legends).
const RISK_CHART_CONFIG: ChartConfig = RISK_ORDER.reduce((cfg, level) => {
  cfg[level] = { label: getRiskConfig(level).short, color: getRiskConfig(level).color }
  return cfg
}, {} as ChartConfig)

export function DashboardScreen({ onStart }: { onStart: () => void }) {
  const { history, isLoading, error, reload } = useHistory()
  const hasHistory = history.length > 0
  const data = useMemo(() => aggregate(history), [history])

  const donutConfig = useMemo<ChartConfig>(() => {
    const cfg: ChartConfig = {}
    for (const d of data.distribution) cfg[d.level] = { label: d.label, color: d.color }
    return cfg
  }, [data.distribution])

  if (isLoading) {
    return (
      <div className="flex flex-col gap-5 py-4">
        <Skeleton className="h-8 w-40" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-20 rounded-2xl" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Skeleton className="h-72 rounded-2xl" />
          <Skeleton className="h-72 rounded-2xl" />
        </div>
        <Skeleton className="h-72 rounded-2xl" />
        <Skeleton className="h-72 rounded-2xl" />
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

  if (!hasHistory) {
    return (
      <div className="py-4">
        <EmptyState onStart={onStart} />
      </div>
    )
  }

  const mostCommonCfg = getRiskConfig(data.mostCommon)

  return (
    <div className="flex flex-col gap-5 py-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-2xl font-semibold tracking-tight text-foreground">Painel</h2>
        <p className="text-sm text-muted-foreground">Uma visão geral de todas as suas avaliações.</p>
      </div>

      {/* Top row - 4 stat cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard index={0} icon={ClipboardList} label="Total de avaliações" value={data.total} />
        <StatCard
          index={1}
          icon={AlertTriangle}
          label="Casos de alto risco / emergência"
          value={data.highCount}
          sub={`${data.highPct}% do total`}
          accent={data.highCount > 0 ? "var(--risk-high)" : undefined}
        />
        <StatCard index={2} icon={Activity} label="Idade média" value={data.avgAge ?? "—"} />
        <StatCard
          index={3}
          icon={Users}
          label="Sexo mais afectado"
          value={data.mostAffectedSex ?? "—"}
          sub={data.topSex && data.topSex.pct > 0 ? `${data.topSex.pct}% alto/emerg.` : undefined}
        />
      </div>

      {/* Row 2 - donut + sexo */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Chart 1 - Donut */}
        <Card className="rounded-2xl shadow-sm">
          <CardHeader>
            <CardTitle>Distribuição por Nível de Risco</CardTitle>
            <CardDescription>Como se repartem os resultados de todas as avaliações</CardDescription>
          </CardHeader>
          <CardContent>
            <Takeaway>
              A maioria das avaliações ({data.mostCommonPct}%) indicou risco {mostCommonCfg.short.toLowerCase()}.
            </Takeaway>
            <ChartContainer config={donutConfig} className="mx-auto aspect-square max-h-[240px]">
              <PieChart>
                <ChartTooltip content={<ChartTooltipContent nameKey="level" hideLabel />} />
                <Pie
                  data={data.distribution}
                  dataKey="value"
                  nameKey="label"
                  innerRadius={58}
                  strokeWidth={4}
                  paddingAngle={2}
                >
                  {data.distribution.map((d) => (
                    <Cell key={d.level} fill={d.color} stroke="var(--card)" />
                  ))}
                  <Label
                    content={({ viewBox }) => {
                      if (!viewBox || !("cx" in viewBox)) return null
                      return (
                        <text x={viewBox.cx} y={viewBox.cy} textAnchor="middle" dominantBaseline="middle">
                          <tspan x={viewBox.cx} y={viewBox.cy} className="fill-foreground text-2xl font-semibold">
                            {data.total}
                          </tspan>
                          <tspan x={viewBox.cx} y={(viewBox.cy ?? 0) + 20} className="fill-muted-foreground text-xs">
                            avaliações
                          </tspan>
                        </text>
                      )
                    }}
                  />
                </Pie>
              </PieChart>
            </ChartContainer>
            <RiskLegend levels={data.distribution.map((d) => d.level)} />
          </CardContent>
        </Card>

        {/* Chart 2 - Risco por Sexo */}
        <Card className="rounded-2xl shadow-sm">
          <CardHeader>
            <CardTitle>Risco por Sexo</CardTitle>
            <CardDescription>Contagem de níveis de risco em cada grupo</CardDescription>
          </CardHeader>
          <CardContent>
            <Takeaway>
              {data.topSex && data.topSex.pct > 0
                ? `${data.topSex.group} apresenta a maior proporção de casos de risco alto/emergência (${data.topSex.pct}%).`
                : "Ainda não há casos de risco alto ou emergência registados."}
            </Takeaway>
            <ChartContainer config={RISK_CHART_CONFIG} className="aspect-video max-h-[240px] w-full">
              <BarChart data={data.bySex} margin={{ left: 4, right: 8, top: 8 }}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="group" tickLine={false} axisLine={false} tickMargin={8} />
                <YAxis tickLine={false} axisLine={false} width={28} allowDecimals={false} />
                <ChartTooltip content={<ChartTooltipContent />} />
                {RISK_ORDER.map((level, i) => (
                  <Bar
                    key={level}
                    dataKey={level}
                    stackId="risk"
                    fill={getRiskConfig(level).color}
                    radius={i === RISK_ORDER.length - 1 ? [6, 6, 0, 0] : [0, 0, 0, 0]}
                  />
                ))}
              </BarChart>
            </ChartContainer>
            <RiskLegend levels={RISK_ORDER} />
            {data.bySex.some((r) => r.__total > 0 && r.__total < 3) ? (
              <p className="mt-2 text-center text-xs text-muted-foreground">
                {data.bySex
                  .filter((r) => r.__total > 0 && r.__total < 3)
                  .map((r) => r.group)
                  .join(", ")}
                : amostra pequena
              </p>
            ) : null}
          </CardContent>
        </Card>
      </div>

      {/* Row 3 - Faixa Etária (full width) */}
      <Card className="rounded-2xl shadow-sm">
        <CardHeader>
          <CardTitle>Distribuição por Faixa Etária</CardTitle>
          <CardDescription>Níveis de risco dentro de cada faixa de idade</CardDescription>
        </CardHeader>
        <CardContent>
          <Takeaway>
            {data.topAge && data.topAge.pct > 0
              ? `A faixa etária ${data.topAge.group} apresenta a maior proporção de risco elevado (${data.topAge.pct}%).`
              : "Ainda não há risco elevado registado em nenhuma faixa etária."}
          </Takeaway>
          <ChartContainer config={RISK_CHART_CONFIG} className="aspect-[2/1] max-h-[280px] w-full">
            <BarChart data={data.byAge} margin={{ left: 4, right: 8, top: 8 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="group" tickLine={false} axisLine={false} tickMargin={8} />
              <YAxis tickLine={false} axisLine={false} width={28} allowDecimals={false} />
              <ChartTooltip content={<ChartTooltipContent />} />
              {RISK_ORDER.map((level, i) => (
                <Bar
                  key={level}
                  dataKey={level}
                  stackId="risk"
                  fill={getRiskConfig(level).color}
                  radius={i === RISK_ORDER.length - 1 ? [6, 6, 0, 0] : [0, 0, 0, 0]}
                />
              ))}
            </BarChart>
          </ChartContainer>
          <RiskLegend levels={RISK_ORDER} />
        </CardContent>
      </Card>

      {/* Row 4 - Ao longo do tempo (full width) */}
      <Card className="rounded-2xl shadow-sm">
        <CardHeader>
          <CardTitle>Avaliações ao Longo do Tempo</CardTitle>
          <CardDescription>Número de avaliações por dia, por nível de risco</CardDescription>
        </CardHeader>
        <CardContent>
          {data.distinctDays < 2 ? (
            <div className="flex min-h-[220px] items-center justify-center rounded-xl border border-dashed border-border bg-muted/40 px-6 py-10 text-center">
              <p className="max-w-md text-sm leading-relaxed text-muted-foreground text-pretty">
                Ainda há poucos dias de dados para mostrar uma tendência temporal significativa.
              </p>
            </div>
          ) : (
            <>
              <Takeaway>
                Os seus registos abrangem {data.distinctDays} dias distintos, com um total de {data.total} avaliações.
              </Takeaway>
              <ChartContainer config={RISK_CHART_CONFIG} className="aspect-[2/1] max-h-[280px] w-full">
                <AreaChart data={data.timeline} margin={{ left: 4, right: 8, top: 8 }}>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={16} />
                  <YAxis tickLine={false} axisLine={false} width={28} allowDecimals={false} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  {RISK_ORDER.map((level) => (
                    <Area
                      key={level}
                      dataKey={level}
                      type="monotone"
                      stackId="risk"
                      stroke={getRiskConfig(level).color}
                      fill={getRiskConfig(level).color}
                      fillOpacity={0.25}
                      strokeWidth={2}
                    />
                  ))}
                </AreaChart>
              </ChartContainer>
              <RiskLegend levels={RISK_ORDER} />
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
