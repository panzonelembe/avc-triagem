"use client"

import { useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import { BrainCog, CalendarClock, ChevronDown, ShieldAlert, User } from "lucide-react"
import { formatDate, type HistoryEntry } from "@/lib/avc"
import { useHistory } from "@/lib/use-history"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { RiskBadge } from "@/components/avc/risk-badge"
import { EmptyState, ErrorState } from "@/components/avc/states"
import { cn } from "@/lib/utils"

function HistoryItem({ entry, index }: { entry: HistoryEntry; index: number }) {
  const reduce = useReducedMotion()
  const [open, setOpen] = useState(false)
  const isML = entry.fonte_alerta === "modelo_ml"

  return (
    <motion.div
      data-guia={index === 0 ? "hist-item" : undefined}
      initial={reduce ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: reduce ? 0 : index * 0.06 }}
    >
      <Card className="overflow-hidden rounded-2xl p-0 shadow-sm">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="flex w-full items-center gap-3 p-4 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
        >
          <div className="flex flex-1 flex-col gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <RiskBadge level={entry.resultado_risco} />
              {entry.janela_terapeutica?.estado ? (
                <span className="inline-flex items-center rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-secondary-foreground">
                  {entry.janela_terapeutica.estado}
                </span>
              ) : null}
              {Array.isArray(entry.tags) && entry.tags.includes("suspeita_hemorragica") ? (
                <span className="inline-flex items-center rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-900">
                  Suspeita hemorrágica
                </span>
              ) : null}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <CalendarClock className="size-3.5" aria-hidden />
                {formatDate(entry.created_at)}
              </span>
              <span className="flex items-center gap-1.5">
                <User className="size-3.5" aria-hidden />
                {entry.age === null || entry.age === undefined ? "Idade não informada" : `${entry.age} anos`}
              </span>
              <span className="flex items-center gap-1.5">
                {isML ? <BrainCog className="size-3.5" aria-hidden /> : <ShieldAlert className="size-3.5" aria-hidden />}
                {isML ? "IA" : "Regra FAST"}
              </span>
            </div>
          </div>
          <ChevronDown
            className={cn("size-5 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")}
            aria-hidden
          />
        </button>
        <AnimatePresence initial={false}>
          {open && (
            <motion.div
              initial={reduce ? false : { height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.25, ease: "easeInOut" }}
              className="overflow-hidden"
            >
              <p className="border-t border-border px-4 py-3 text-sm leading-relaxed text-muted-foreground text-pretty">
                {entry.mensagem}
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </Card>
    </motion.div>
  )
}

export function HistoryScreen({ onStart }: { onStart: () => void }) {
  const { history, isLoading, error, reload } = useHistory()
  const hasHistory = history.length > 0

  return (
    <div className="flex flex-col gap-5 py-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-2xl font-semibold tracking-tight text-foreground">Histórico</h2>
        <p className="text-sm text-muted-foreground">As suas avaliações anteriores, da mais recente à mais antiga.</p>
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-3">
          {[0, 1, 2].map((i) => (
            <Card key={i} className="rounded-2xl p-4">
              <div className="flex flex-col gap-3">
                <Skeleton className="h-5 w-24 rounded-full" />
                <Skeleton className="h-3 w-3/4" />
              </div>
            </Card>
          ))}
        </div>
      ) : error ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : !hasHistory ? (
        <div data-guia="hist-vazio">
          <EmptyState onStart={onStart} />
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {history.map((entry, i) => (
            <HistoryItem key={entry.id ?? `${entry.created_at}-${i}`} entry={entry} index={i} />
          ))}
        </div>
      )}
    </div>
  )
}
