"use client"

import { useCallback, useEffect, useId, useRef, useState } from "react"
import { useReducedMotion } from "framer-motion"
import { ChevronLeft, ChevronRight, Pause, Play, X } from "lucide-react"
import type { Screen } from "@/lib/avc"
import { duracaoPasso, marcarGuiaVisto, passosDoEcra, type PassoGuia } from "@/lib/guia"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

interface Retangulo {
  top: number
  left: number
  width: number
  height: number
}

/** Folga entre o destaque e o elemento, e distância mínima ao topo ao rolar. */
const FOLGA = 6
const TOPO_AO_ROLAR = 88
const PASSO_RELOGIO_MS = 100

function encontrarAlvo(alvo: string): HTMLElement | null {
  const el = document.querySelector<HTMLElement>(`[data-guia="${alvo}"]`)
  if (!el) return null
  const r = el.getBoundingClientRect()
  return r.width > 0 && r.height > 0 ? el : null
}

/** Destaque recortado à área visível; null se o elemento está fora do ecrã. */
function recorte(r: Retangulo): Retangulo | null {
  const top = Math.max(4, r.top - FOLGA)
  const left = Math.max(4, r.left - FOLGA)
  const bottom = Math.min(window.innerHeight - 4, r.top + r.height + FOLGA)
  const right = Math.min(window.innerWidth - 4, r.left + r.width + FOLGA)
  if (bottom - top < 8 || right - left < 8) return null
  return { top, left, width: right - left, height: bottom - top }
}

function iguais(a: Retangulo | null, b: Retangulo | null) {
  if (a === null || b === null) return a === b
  return (
    Math.abs(a.top - b.top) < 0.5 &&
    Math.abs(a.left - b.left) < 0.5 &&
    Math.abs(a.width - b.width) < 0.5 &&
    Math.abs(a.height - b.height) < 0.5
  )
}

export function GuiaRapido({ ecra, onFechar }: { ecra: Screen; onFechar: () => void }) {
  const reduce = useReducedMotion()
  const tituloId = useId()
  const textoId = useId()
  const cartaoRef = useRef<HTMLDivElement>(null)

  const [passos, setPassos] = useState<PassoGuia[] | null>(null)
  const [indice, setIndice] = useState(0)
  const [automatico, setAutomatico] = useState(true)
  const [decorrido, setDecorrido] = useState(0)
  const [destaque, setDestaque] = useState<Retangulo | null>(null)

  const passo = passos?.[indice] ?? null
  const total = passos?.length ?? 0
  const ultimo = indice === total - 1
  const duracao = passo ? duracaoPasso(passo) : 0

  const fechar = useCallback(() => {
    marcarGuiaVisto()
    onFechar()
  }, [onFechar])

  // Muda de passo e zera o relógio na MESMA atualização. Zerar depois, num
  // efeito, deixava o tempo do passo anterior contar no seguinte durante um
  // render, e um passo mais curto era saltado.
  const irPara = useCallback((destino: (i: number) => number) => {
    setIndice(destino)
    setDecorrido(0)
  }, [])

  const seguinte = useCallback(() => {
    if (ultimo) fechar()
    else irPara((i) => i + 1)
  }, [ultimo, fechar, irPara])

  const anterior = useCallback(() => irPara((i) => Math.max(0, i - 1)), [irPara])

  // Só os passos com elemento visível agora (o resultado e o histórico variam).
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      setPassos(passosDoEcra(ecra).filter((p) => !p.alvo || encontrarAlvo(p.alvo)))
    })
    return () => cancelAnimationFrame(id)
  }, [ecra])

  // Foco no cartão ao abrir e devolução do foco ao fechar (leitores de ecrã, teclado).
  useEffect(() => {
    const ativo = document.activeElement as HTMLElement | null
    const focoAnterior = ativo && ativo !== document.body ? ativo : null
    return () => {
      const destino =
        focoAnterior && focoAnterior.isConnected
          ? focoAnterior
          : document.querySelector<HTMLElement>('[data-guia="topo-guia"]')
      destino?.focus()
    }
  }, [])
  useEffect(() => {
    if (passos) cartaoRef.current?.focus()
  }, [passos])

  // A cada passo: traz o elemento para a vista, se preciso.
  useEffect(() => {
    if (!passo?.alvo) return
    const el = encontrarAlvo(passo.alvo)
    if (!el) return
    const r = el.getBoundingClientRect()
    // Um elemento alto vai sempre para o topo, para sobrar o máximo de área à
    // vista acima do cartão; um pequeno só rola se não estiver todo visível.
    const alto = r.height > window.innerHeight * 0.5
    const noSitio = alto
      ? Math.abs(r.top - TOPO_AO_ROLAR) <= 24
      : r.top >= TOPO_AO_ROLAR - 24 && r.bottom <= window.innerHeight - 16
    if (!noSitio) {
      window.scrollTo({
        top: Math.max(0, window.scrollY + r.top - TOPO_AO_ROLAR),
        behavior: reduce ? "auto" : "smooth",
      })
    }
  }, [passo, reduce])

  // Acompanha o elemento enquanto a página rola ou muda de tamanho.
  useEffect(() => {
    const alvo = passo?.alvo
    if (!alvo) {
      setDestaque(null)
      return
    }
    let frame = 0
    const medir = () => {
      const el = encontrarAlvo(alvo)
      const novo = el ? recorte(el.getBoundingClientRect()) : null
      setDestaque((atual) => (iguais(atual, novo) ? atual : novo))
      frame = requestAnimationFrame(medir)
    }
    frame = requestAnimationFrame(medir)
    return () => cancelAnimationFrame(frame)
  }, [passo])

  // Modo automático: avança sozinho; no último passo para e espera "Concluir".
  useEffect(() => {
    if (!passo || !automatico) return
    const t = setInterval(() => setDecorrido((d) => d + PASSO_RELOGIO_MS), PASSO_RELOGIO_MS)
    return () => clearInterval(t)
  }, [passo, automatico])
  useEffect(() => {
    if (!automatico || duracao === 0 || decorrido < duracao) return
    if (ultimo) setAutomatico(false)
    else irPara((i) => i + 1)
  }, [decorrido, duracao, automatico, ultimo, irPara])

  // Se a app for para segundo plano, pausa (não avança sem ninguém a ver).
  useEffect(() => {
    const aoMudar = () => {
      if (document.hidden) setAutomatico(false)
    }
    document.addEventListener("visibilitychange", aoMudar)
    return () => document.removeEventListener("visibilitychange", aoMudar)
  }, [])

  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault()
        fechar()
      } else if (e.key === "ArrowRight") {
        e.preventDefault()
        seguinte()
      } else if (e.key === "ArrowLeft") {
        e.preventDefault()
        anterior()
      }
    }
    window.addEventListener("keydown", aoTeclar)
    return () => window.removeEventListener("keydown", aoTeclar)
  }, [fechar, seguinte, anterior])

  if (!passos || !passo) return null

  // Cartão na metade oposta ao elemento destacado, para não o tapar. Um
  // elemento mais alto que meio ecrã é rolado para o topo: o cartão vai para
  // baixo e o início do elemento (o título) fica à vista.
  const alto = destaque !== null && destaque.height > window.innerHeight * 0.5
  const cartaoEmCima =
    destaque !== null &&
    (alto ? destaque.top > window.innerHeight * 0.5 : destaque.top + destaque.height / 2 > window.innerHeight / 2)
  const progresso = duracao > 0 ? Math.min(1, decorrido / duracao) : 0

  return (
    <div className="fixed inset-0 z-[100]">
      {/* Fundo: bloqueia toques na página; tocar fora só pausa o modo automático. */}
      <div
        aria-hidden
        className="absolute inset-0"
        style={destaque ? undefined : { backgroundColor: "rgba(15, 23, 42, 0.6)" }}
        onClick={() => setAutomatico(false)}
      />
      {destaque ? (
        <div
          aria-hidden
          className="pointer-events-none absolute rounded-2xl ring-2 ring-primary ring-offset-2 ring-offset-transparent"
          style={{
            top: destaque.top,
            left: destaque.left,
            width: destaque.width,
            height: destaque.height,
            boxShadow: "0 0 0 9999px rgba(15, 23, 42, 0.6)",
          }}
        />
      ) : null}

      <div
        ref={cartaoRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={tituloId}
        aria-describedby={textoId}
        data-passo={passo.alvo ?? ""}
        tabIndex={-1}
        className={cn(
          "absolute inset-x-0 mx-auto flex w-[min(92vw,24rem)] flex-col gap-3 rounded-2xl border border-border bg-card p-4 text-card-foreground shadow-2xl outline-none",
          destaque === null
            ? "top-1/2 -translate-y-1/2"
            : cartaoEmCima
              ? "top-[calc(0.75rem+env(safe-area-inset-top))]"
              : "bottom-[calc(0.75rem+env(safe-area-inset-bottom))]",
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Guia rápido · {indice + 1} de {total}
          </span>
          <button
            type="button"
            onClick={fechar}
            aria-label="Fechar o guia"
            className="-m-1 flex size-8 items-center justify-center rounded-full text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>

        <div aria-live="polite" className="flex flex-col gap-1">
          <h2 id={tituloId} className="text-base font-semibold text-foreground text-balance">
            {passo.titulo}
          </h2>
          <p id={textoId} className="text-sm leading-relaxed text-muted-foreground text-pretty">
            {passo.texto}
          </p>
        </div>

        <div
          className="h-1 overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-label="Tempo até ao próximo passo"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progresso * 100)}
        >
          <div
            className={cn("h-full rounded-full bg-primary", !reduce && "transition-[width] duration-100 ease-linear")}
            style={{ width: `${progresso * 100}%` }}
          />
        </div>

        <div className="flex items-center justify-between gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="rounded-full"
            onClick={anterior}
            disabled={indice === 0}
          >
            <ChevronLeft data-icon="inline-start" />
            Anterior
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="rounded-full"
            onClick={() => {
              // No fim, "Automático" recomeça o guia desde o primeiro passo.
              if (!automatico && ultimo && decorrido >= duracao) irPara(() => 0)
              setAutomatico((a) => !a)
            }}
            aria-pressed={automatico}
          >
            {automatico ? <Pause data-icon="inline-start" /> : <Play data-icon="inline-start" />}
            {automatico ? "Pausar" : "Automático"}
          </Button>
          <Button type="button" size="sm" className="rounded-full" onClick={seguinte}>
            {ultimo ? "Concluir" : "Seguinte"}
            {ultimo ? null : <ChevronRight data-icon="inline-end" />}
          </Button>
        </div>
      </div>
    </div>
  )
}
