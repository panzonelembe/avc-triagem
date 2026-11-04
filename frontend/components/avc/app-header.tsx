"use client"

import { Activity, BookOpen, History, LayoutDashboard } from "lucide-react"
import type { Screen } from "@/lib/avc"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export function AppHeader({
  onNavigate,
  active,
  showNav,
}: {
  onNavigate: (screen: Screen) => void
  active?: Screen
  showNav?: boolean
}) {
  return (
    <header className="flex items-center justify-between gap-4 py-2">
      <button
        type="button"
        onClick={() => onNavigate("welcome")}
        className="flex items-center gap-2 rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
      >
        <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
          <Activity className="size-5" aria-hidden />
        </span>
        <span className="flex min-w-0 flex-col text-left">
          <span className="text-lg font-semibold tracking-tight text-foreground">CuidaAVC</span>
          <span className="text-[10px] font-medium uppercase tracking-[0.26em] text-muted-foreground/80 sm:text-xs">
            Smart Stroke Triage System
          </span>
        </span>
      </button>

      {showNav ? (
        <nav className="flex items-center gap-1">
          <Button
            variant={active === "history" ? "secondary" : "ghost"}
            size="sm"
            className={cn("rounded-full", active === "history" && "text-foreground")}
            onClick={() => onNavigate("history")}
          >
            <History data-icon="inline-start" />
            <span className="hidden sm:inline">Histórico</span>
          </Button>
          <Button
            variant={active === "dashboard" ? "secondary" : "ghost"}
            size="sm"
            className={cn("rounded-full", active === "dashboard" && "text-foreground")}
            onClick={() => onNavigate("dashboard")}
          >
            <LayoutDashboard data-icon="inline-start" />
            <span className="hidden sm:inline">Painel</span>
          </Button>
          <Button
            variant={active === "informacao" ? "secondary" : "ghost"}
            size="sm"
            className={cn("rounded-full", active === "informacao" && "text-foreground")}
            onClick={() => onNavigate("informacao")}
          >
            <BookOpen data-icon="inline-start" />
            <span className="hidden sm:inline">Informação</span>
          </Button>
        </nav>
      ) : null}
    </header>
  )
}
