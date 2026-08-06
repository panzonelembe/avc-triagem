"use client"

import { useMemo } from "react"
import { motion } from "framer-motion"
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, XAxis, YAxis } from "recharts"
import { Activity, AlertTriangle, ClipboardList } from "lucide-react"
import { getRiskConfig, type HistoryEntry, type RiskLevel } from "@/lib/avc"
import { useHistory } from "@/lib/use-history"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import { EmptyState, ErrorState } from "@/components/avc/states"

const RISK_ORDER: RiskLevel[] = ["baixo", "moderado", "alto", "emergencia_fast"]

function aggregate(history: HistoryEntry[]) {
  const total = history.length
  const highCount = history.filter(
    (h) => h.resultado_risco === "alto" || h.resultado_risco === "emergencia_fast",
  ).length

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

  // group by day
  const byDay: Record<string, number> = {}
  for (const h of history) {
    const d = new Date(h.created_at)
    const key = Number.isNaN(d.getTime()) ? h.created_at : d.toISOString().slice(0, 10)
    byDay[key] = (byDay[key] ?? 0) + 1
  }
  const timeline = Object.entries(byDay)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, value]) => ({
      day,
      label: new Intl.DateTimeFormat("pt-PT", { day: "2-digit", month: "short" }).format(new Date(day)),
      value,
    }))

  // distribution of risk grouped by sexo
  const SEXO_LABELS: Record<string, string> = {
    masculino: "Masculino",
    feminino: "Feminino",
    prefiro_nao_dizer: "Não especificado",
  }
  const sexOrder = ["Masculino", "Feminino", "Não especificado"]
  const bySexMap: Record<string, Record<string, number>> = {}
  for (const h of history) {
    const raw = (h.sexo ?? "").toString()
    const label = SEXO_LABELS[raw] ?? "Não especificado"
    bySexMap[label] = bySexMap[label] ?? {}
    bySexMap[label][h.resultado_risco] = (bySexMap[label][h.resultado_risco] ?? 0) + 1
  }
  const bySex = sexOrder
    .filter((label) => bySexMap[label])
    .map((label) => {
      const row: Record<string, string | number> = { sexo: label }
      for (const level of RISK_ORDER) row[level] = bySexMap[label][level] ?? 0
      return row
    })

  return { total, highCount, mostCommon, distribution, timeline, bySex }
}

function StatCard({
  icon: Icon,
  label,
  value,
  accent,
  index,
}: {
  icon: typeof Activity
  label: string
  value: string | number
  accent?: string
  index: number
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: index * 0.08 }}
    >
      <Card className="rounded-2xl shadow-sm">
        <CardContent className="flex items-center gap-3 p-4">
          <span
            className="flex size-11 shrink-0 items-center justify-center rounded-xl"
            style={{ backgroundColor: accent ? `${accent}` : "var(--secondary)", color: accent ? "var(--card)" : "var(--primary)" }}
          >
            <Icon className="size-5" aria-hidden />
          </span>
          <div className="flex flex-col">
            <span className="text-2xl font-semibold tabular-nums text-foreground">{value}</span>
            <span className="text-xs text-muted-foreground text-pretty">{label}</span>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  )
}

export function DashboardScreen({ onStart }: { onStart: () => void }) {
  const { history, isLoading, error, reload } = useHistory()
  const hasHistory = history.length > 0
  const data = useMemo(() => aggregate(history), [history])

  const pieConfig = useMemo<ChartConfig>(() => {
    const cfg: ChartConfig = {}
    for (const d of data.distribution) cfg[d.level] = { label: d.label, color: d.color }
    return cfg
  }, [data.distribution])

  const areaConfig: ChartConfig = { value: { label: "Avaliações", color: "var(--primary)" } }

  const sexConfig = useMemo<ChartConfig>(() => {
    const cfg: ChartConfig = {}
    for (const level of RISK_ORDER) {
      cfg[level] = { label: getRiskConfig(level).short, color: getRiskConfig(level).color }
    }
    return cfg
  }, [])

  if (isLoading) {
    return (
      <div className="flex flex-col gap-5 py-4">
        <Skeleton className="h-8 w-40" />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-20 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-64 rounded-2xl" />
        <Skeleton className="h-64 rounded-2xl" />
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

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard index={0} icon={ClipboardList} label="Total de avaliações" value={data.total} />
        <StatCard
          index={1}
          icon={AlertTriangle}
          label="Casos de risco alto / emergência"
          value={data.highCount}
          accent={data.highCount > 0 ? "var(--risk-high)" : undefined}
        />
        <StatCard index={2} icon={Activity} label="Risco mais frequente" value={mostCommonCfg.short} accent={mostCommonCfg.color} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="rounded-2xl shadow-sm">
          <CardHeader>
            <CardTitle>Distribuição de risco</CardTitle>
            <CardDescription>Resultados por nível ao longo do histórico</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={pieConfig} className="mx-auto aspect-square max-h-[260px]">
              <PieChart>
                <ChartTooltip content={<ChartTooltipContent nameKey="level" hideLabel />} />
                <Pie data={data.distribution} dataKey="value" nameKey="label" innerRadius={60} strokeWidth={4} paddingAngle={2}>
                  {data.distribution.map((d) => (
                    <Cell key={d.level} fill={d.color} stroke="var(--card)" />
                  ))}
                </Pie>
              </PieChart>
            </ChartContainer>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
              {data.distribution.map((d) => (
                <span key={d.level} className="flex items-center gap-1.5 text-sm text-muted-foreground">
                  <span className="size-2.5 rounded-full" style={{ backgroundColor: d.color }} aria-hidden />
                  {d.label} ({d.value})
                </span>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl shadow-sm">
          <CardHeader>
            <CardTitle>Avaliações ao longo do tempo</CardTitle>
            <CardDescription>Número de avaliações por dia</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={areaConfig} className="aspect-square max-h-[260px] w-full">
              <AreaChart data={data.timeline} margin={{ left: 4, right: 8, top: 8 }}>
                <defs>
                  <linearGradient id="fillValue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="var(--primary)" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={16} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Area
                  dataKey="value"
                  type="monotone"
                  fill="url(#fillValue)"
                  stroke="var(--primary)"
                  strokeWidth={2}
                  dot={{ r: 3, fill: "var(--primary)" }}
                />
              </AreaChart>
            </ChartContainer>
          </CardContent>
        </Card>
      </div>

      <Card className="rounded-2xl shadow-sm">
        <CardHeader>
          <CardTitle>Risco por sexo</CardTitle>
          <CardDescription>Distribuição dos níveis de risco agrupados por sexo</CardDescription>
        </CardHeader>
        <CardContent>
          <ChartContainer config={sexConfig} className="aspect-video max-h-[280px] w-full">
            <BarChart data={data.bySex} margin={{ left: 4, right: 8, top: 8 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="sexo" tickLine={false} axisLine={false} tickMargin={8} />
              <YAxis tickLine={false} axisLine={false} width={28} allowDecimals={false} />
              <ChartTooltip content={<ChartTooltipContent />} />
              {RISK_ORDER.map((level) => (
                <Bar
                  key={level}
                  dataKey={level}
                  stackId="risk"
                  fill={getRiskConfig(level).color}
                  radius={level === "emergencia_fast" ? [6, 6, 0, 0] : [0, 0, 0, 0]}
                />
              ))}
            </BarChart>
          </ChartContainer>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
            {RISK_ORDER.map((level) => (
              <span key={level} className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <span className="size-2.5 rounded-full" style={{ backgroundColor: getRiskConfig(level).color }} aria-hidden />
                {getRiskConfig(level).short}
              </span>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
