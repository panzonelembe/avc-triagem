"use client"

import { ClipboardList, TriangleAlert, WifiOff } from "lucide-react"
import { Button } from "@/components/ui/button"

export function EmptyState({ onStart }: { onStart: () => void }) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-3xl border border-dashed border-border bg-card/50 px-6 py-14 text-center">
      <span className="flex size-16 items-center justify-center rounded-2xl bg-secondary text-primary">
        <ClipboardList className="size-8" aria-hidden />
      </span>
      <div className="flex flex-col gap-1">
        <h3 className="text-lg font-semibold text-foreground">Ainda não há avaliações registadas</h3>
        <p className="max-w-sm text-sm leading-relaxed text-muted-foreground text-pretty">
          Que tal começar a primeira? Leva menos de dois minutos.
        </p>
      </div>
      <Button className="rounded-full" onClick={onStart}>
        Começar avaliação
      </Button>
    </div>
  )
}

export function ErrorState({
  message,
  onRetry,
  title = "Não conseguimos ligar ao servidor",
  rejeitado = false,
}: {
  message: string
  onRetry: () => void
  title?: string
  /** O servidor respondeu mas recusou os dados (4xx): não é falta de rede. */
  rejeitado?: boolean
}) {
  const Icon = rejeitado ? TriangleAlert : WifiOff
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-4 rounded-3xl border border-border bg-card px-6 py-14 text-center"
    >
      <span className="flex size-16 items-center justify-center rounded-2xl bg-secondary text-muted-foreground">
        <Icon className="size-8" aria-hidden />
      </span>
      <div className="flex flex-col gap-1">
        <h3 className="text-lg font-semibold text-foreground">{title}</h3>
        <p className="max-w-sm text-sm leading-relaxed text-muted-foreground text-pretty">
          {message || "Verifique a sua ligação e tente novamente."}
        </p>
      </div>
      <Button variant="outline" className="rounded-full" onClick={onRetry}>
        Tentar novamente
      </Button>
    </div>
  )
}
