"use client"

import { Activity, BookOpen, CircleQuestionMark, History, LayoutDashboard } from "lucide-react"
import type { Screen } from "@/lib/avc"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { BotaoInstalar } from "@/components/avc/instalar-app"

const NAV: { screen: Screen; label: string; guia: string; icon: typeof History }[] = [
  { screen: "history", label: "Histórico", guia: "topo-historico", icon: History },
  { screen: "dashboard", label: "Painel", guia: "topo-painel", icon: LayoutDashboard },
  { screen: "informacao", label: "Informação", guia: "topo-informacao", icon: BookOpen },
]

export function AppHeader({
  onNavigate,
  active,
  showNav,
  onAbrirGuia,
  guiaNovo,
}: {
  onNavigate: (screen: Screen) => void
  active?: Screen
  showNav?: boolean
  /** Sem esta função o botão do guia não aparece (ex.: durante o cálculo). */
  onAbrirGuia?: () => void
  /** Primeira visita: um ponto discreto chama a atenção para o guia. */
  guiaNovo?: boolean
}) {
  return (
    <header className="flex items-center justify-between gap-4 py-2">
      <button
        type="button"
        data-guia="topo-logo"
        onClick={() => onNavigate("welcome")}
        aria-label="CuidaAVC — voltar ao início"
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

      <nav className="flex items-center gap-0.5 sm:gap-1" aria-label="Navegação principal">
        {showNav
          ? NAV.map(({ screen, label, guia, icon: Icon }) => (
              <Button
                key={screen}
                data-guia={guia}
                variant={active === screen ? "secondary" : "ghost"}
                size="sm"
                className={cn("rounded-full", active === screen && "text-foreground")}
                onClick={() => onNavigate(screen)}
                aria-label={label}
                aria-current={active === screen ? "page" : undefined}
              >
                <Icon data-icon="inline-start" />
                <span className="hidden sm:inline">{label}</span>
              </Button>
            ))
          : null}
        {/* Desaparece sozinho quando já está a correr como app instalada. */}
        <BotaoInstalar />
        {onAbrirGuia ? (
          <Button
            data-guia="topo-guia"
            variant="ghost"
            size="sm"
            className="relative rounded-full"
            onClick={onAbrirGuia}
            aria-label="Guia rápido: explica para que serve cada parte deste ecrã"
          >
            <CircleQuestionMark data-icon="inline-start" />
            <span className="hidden sm:inline">Guia</span>
            {guiaNovo ? (
              <span aria-hidden className="absolute right-1 top-1 flex size-2.5">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60 motion-reduce:animate-none" />
                <span className="relative inline-flex size-2.5 rounded-full bg-primary" />
              </span>
            ) : null}
          </Button>
        ) : null}
      </nav>
    </header>
  )
}
