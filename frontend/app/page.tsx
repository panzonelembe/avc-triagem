"use client"

import { useCallback, useState, useEffect } from "react"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import { Phone } from "lucide-react"
import {
  AvaliacaoRejeitadaError,
  submitAssessment,
  temSinalUrgente,
  type AssessmentResult,
  type Payload,
  type Screen,
} from "@/lib/avc"
import { obterNumeroEmergencia } from "@/lib/mensagens"
import { limparRascunhoTriagem } from "@/lib/rascunho-triagem"
import { useHistory } from "@/lib/use-history"
import { initBackgroundSync } from "@/lib/local-history"
import { AppHeader } from "@/components/avc/app-header"
import { WelcomeScreen } from "@/components/avc/welcome-screen"
import { SinaisScreen } from "@/components/avc/sinais-screen"
import { LoadingScreen } from "@/components/avc/loading-screen"
import { ResultScreen } from "@/components/avc/result-screen"
import { HistoryScreen } from "@/components/avc/history-screen"
import { DashboardScreen } from "@/components/avc/dashboard-screen"
import { InformacaoScreen } from "@/components/avc/informacao-screen"
import { ErrorState } from "@/components/avc/states"
import { GuiaRapido } from "@/components/avc/guia-rapido"
import { ecraTemGuia, guiaJaVisto } from "@/lib/guia"
import { AvisoInstalar } from "@/components/avc/instalar-app"

const MIN_LOADING_MS = 1800

/**
 * Atalhos da app instalada (manifest.ts → shortcuts): carregar sem soltar no
 * ícone abre "/?ecra=…" diretamente no ecrã pedido.
 */
const ATALHOS: Record<string, Screen> = {
  avaliacao: "wizard",
  historico: "history",
  painel: "dashboard",
  informacao: "informacao",
}
const contactoEmergencia = obterNumeroEmergencia("emergencia_fast")

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export default function Page() {
  // Initialize background sync for pending local assessments on mount.
  // This registers a listener on the browser 'online' event.
  useEffect(() => {
    try {
      initBackgroundSync()
    } catch {}
  }, [])
  // O cálculo offline (modelo no dispositivo) vem num ficheiro à parte.
  // Carregá-lo já garante que está pronto se a rede cair a meio da avaliação,
  // ou se entretanto chegar uma versão nova da app.
  useEffect(() => {
    const t = window.setTimeout(() => {
      import("@/lib/prever-local").catch(() => {})
    }, 1500)
    return () => window.clearTimeout(t)
  }, [])
  const reduce = useReducedMotion()
  const [screen, setScreen] = useState<Screen>("welcome")
  const [lastPayload, setLastPayload] = useState<Payload | null>(null)
  const [result, setResult] = useState<AssessmentResult | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [erroRejeitado, setErroRejeitado] = useState(false)
  const [completedOnce, setCompletedOnce] = useState(false)
  const [guiaAberto, setGuiaAberto] = useState(false)
  const [guiaNovo, setGuiaNovo] = useState(false)

  // Lido só no cliente, depois de montar, para não divergir do HTML do servidor.
  useEffect(() => {
    setGuiaNovo(!guiaJaVisto())
  }, [])

  // O guia explica o ecrã em que foi aberto: ao mudar de ecrã, fecha.
  useEffect(() => {
    setGuiaAberto(false)
  }, [screen, submitError])

  const { history, reload } = useHistory()
  const hasHistory = completedOnce || history.length > 0

  const runAssessment = useCallback(
    async (payload: Payload) => {
      setLastPayload(payload)
      setSubmitError(null)
      setScreen("loading")
      try {
        const [res] = await Promise.all([submitAssessment(payload), delay(MIN_LOADING_MS)])
        // Avaliação concluída: o rascunho do formulário já não é preciso. Se
        // falhar, fica guardado e "Voltar às perguntas" recupera tudo.
        limparRascunhoTriagem()
        setResult(res)
        setCompletedOnce(true)
        setScreen("result")
        reload()
      } catch (err) {
        setErroRejeitado(err instanceof AvaliacaoRejeitadaError)
        setSubmitError(err instanceof Error ? err.message : "Ocorreu um erro inesperado.")
      }
    },
    [reload],
  )

  const startNew = useCallback(() => {
    setLastPayload(null)
    setResult(null)
    setSubmitError(null)
    setScreen("wizard")
  }, [])

  const navigate = useCallback((s: Screen) => setScreen(s), [])

  useEffect(() => {
    const destino = ATALHOS[new URLSearchParams(window.location.search).get("ecra") ?? ""]
    if (!destino) return
    // Limpa o endereço: recarregar a página não deve voltar a saltar de ecrã.
    window.history.replaceState(window.history.state, "", window.location.pathname)
    if (destino === "wizard") startNew()
    else setScreen(destino)
  }, [startNew])

  const showNav = screen !== "welcome" && screen !== "loading"
  const guiaDisponivel = !submitError && ecraTemGuia(screen)
  const abrirGuia = useCallback(() => setGuiaAberto(true), [])
  const fecharGuia = useCallback(() => {
    setGuiaAberto(false)
    setGuiaNovo(false)
  }, [])

  const transition = { duration: reduce ? 0 : 0.35, ease: "easeInOut" as const }

  return (
    <main className="mx-auto flex min-h-svh w-full max-w-2xl flex-col px-4 pb-10 sm:px-6">
      <AppHeader
        onNavigate={navigate}
        active={showNav ? screen : undefined}
        showNav={showNav}
        onAbrirGuia={guiaDisponivel ? abrirGuia : undefined}
        guiaNovo={guiaNovo}
      />
      {guiaAberto && guiaDisponivel ? <GuiaRapido ecra={screen} onFechar={fecharGuia} /> : null}
      {/* Só no ecrã inicial: durante a triagem taparia o botão de enviar. */}
      <AvisoInstalar permitido={screen === "welcome" && !submitError && !guiaAberto} />

      <div className="flex-1">
        <AnimatePresence mode="wait">
          <motion.div
            key={submitError ? "submit-error" : screen}
            initial={reduce ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: -10 }}
            transition={transition}
          >
            {submitError ? (
              <div className="flex flex-col gap-4 py-8">
                {/* Um erro nunca pode esconder a ação de socorro numa emergência. */}
                {lastPayload && temSinalUrgente(lastPayload) && contactoEmergencia ? (
                  <a
                    href={`tel:${contactoEmergencia.numero}`}
                    className="flex items-center justify-center gap-2 rounded-2xl bg-[var(--risk-emergency)] px-5 py-4 text-lg font-bold text-white shadow-lg outline-none focus-visible:ring-4 focus-visible:ring-offset-2"
                  >
                    <Phone className="size-5 shrink-0" aria-hidden />
                    Sinal de emergência marcado: ligar agora para {contactoEmergencia.servico} ({contactoEmergencia.numero})
                  </a>
                ) : null}
                <ErrorState
                  message={submitError}
                  title={erroRejeitado ? "O servidor recusou os dados da avaliação" : undefined}
                  rejeitado={erroRejeitado}
                  onRetry={() => {
                    if (lastPayload) void runAssessment(lastPayload)
                  }}
                />
                <div className="mt-4 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setSubmitError(null)
                      setScreen("wizard")
                    }}
                    className="text-sm text-muted-foreground underline-offset-4 hover:underline"
                  >
                    Voltar às perguntas
                  </button>
                </div>
              </div>
            ) : screen === "welcome" ? (
              <WelcomeScreen onStart={startNew} onNavigate={navigate} hasHistory={hasHistory} />
            ) : screen === "wizard" ? (
              <SinaisScreen onSubmit={runAssessment} onExit={() => setScreen("welcome")} />
            ) : screen === "loading" ? (
              <LoadingScreen />
            ) : screen === "result" && result ? (
              <ResultScreen result={result} onRestart={startNew} onNavigate={navigate} />
            ) : screen === "history" ? (
              <HistoryScreen onStart={startNew} />
            ) : screen === "dashboard" ? (
              <DashboardScreen
                onStart={startNew}
                onOpenResult={(entry) => {
                  setResult(entry)
                  setScreen("result")
                }}
              />
            ) : screen === "informacao" ? (
              <InformacaoScreen />
            ) : (
              <WelcomeScreen onStart={startNew} onNavigate={navigate} hasHistory={hasHistory} />
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </main>
  )
}
