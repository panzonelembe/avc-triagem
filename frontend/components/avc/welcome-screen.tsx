"use client"

import Image from "next/image"
import { motion, useReducedMotion } from "framer-motion"
import { ArrowRight, BookOpen, Clock, History, LayoutDashboard, ShieldCheck } from "lucide-react"
import type { Screen } from "@/lib/avc"
import { Button } from "@/components/ui/button"

export function WelcomeScreen({
  onStart,
  onNavigate,
  hasHistory,
}: {
  onStart: () => void
  onNavigate: (screen: Screen) => void
  hasHistory: boolean
}) {
  const reduce = useReducedMotion()

  return (
    <div className="flex min-h-[80svh] flex-col items-center justify-center gap-8 py-8 text-center">
      <motion.div
        initial={reduce ? false : { opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
      >
        <Image
          src="/logo.svg"
          alt="CuidaAVC"
          width={112}
          height={106}
          className="size-28 object-contain"
          priority
        />
      </motion.div>

      <motion.div
        initial={reduce ? false : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.1, ease: "easeOut" }}
        className="flex max-w-xl flex-col items-center gap-4"
      >
        <div className="flex flex-col items-center gap-1">
          <h1 className="text-3xl font-semibold tracking-tight text-foreground text-balance sm:text-4xl">
            CuidaAVC
          </h1>
          <p className="text-xs font-medium uppercase tracking-[0.28em] text-muted-foreground/80 sm:text-sm">
            Smart Stroke Triage System
          </p>
        </div>
        <p className="text-base leading-relaxed text-muted-foreground text-pretty sm:text-lg">
          Vamos fazer algumas perguntas rápidas para avaliar a sua saúde. Leva menos de 2 minutos e pode ajudar a
          identificar sinais importantes cedo.
        </p>
      </motion.div>

      <motion.div
        initial={reduce ? false : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.2, ease: "easeOut" }}
        className="flex w-full max-w-xs flex-col items-center gap-4"
      >
        <Button
          data-guia="inicio-comecar"
          size="lg"
          className="group h-13 w-full rounded-full text-base shadow-sm transition-transform hover:scale-[1.02] active:scale-[0.99]"
          onClick={onStart}
        >
          Começar avaliação
          <ArrowRight data-icon="inline-end" className="transition-transform group-hover:translate-x-0.5" />
        </Button>

        <div data-guia="inicio-atalhos" className="flex flex-wrap items-center justify-center gap-2">
          {hasHistory ? (
            <>
              <Button variant="ghost" size="sm" className="rounded-full text-muted-foreground" onClick={() => onNavigate("history")}>
                <History data-icon="inline-start" />
                Ver histórico
              </Button>
              <Button variant="ghost" size="sm" className="rounded-full text-muted-foreground" onClick={() => onNavigate("dashboard")}>
                <LayoutDashboard data-icon="inline-start" />
                Painel
              </Button>
            </>
          ) : null}
          <Button variant="ghost" size="sm" className="rounded-full text-muted-foreground" onClick={() => onNavigate("informacao")}>
            <BookOpen data-icon="inline-start" />
            Informação
          </Button>
        </div>
      </motion.div>

      <motion.div
        data-guia="inicio-garantias"
        initial={reduce ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.6, delay: 0.35 }}
        className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-muted-foreground"
      >
        <span className="flex items-center gap-1.5">
          <Clock className="size-4 text-primary" aria-hidden /> Menos de 2 minutos
        </span>
        <span className="flex items-center gap-1.5">
          <ShieldCheck className="size-4 text-primary" aria-hidden /> Rápido e confidencial
        </span>
      </motion.div>
    </div>
  )
}
