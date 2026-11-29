"use client"

import { useCallback, useState, useEffect } from "react"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import {
  submitAssessment,
  type AssessmentResult,
  type Payload,
  type Screen,
} from "@/lib/avc"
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

const MIN_LOADING_MS = 1800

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
  const reduce = useReducedMotion()
  const [screen, setScreen] = useState<Screen>("welcome")
  const [lastPayload, setLastPayload] = useState<Payload | null>(null)
  const [result, setResult] = useState<AssessmentResult | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [completedOnce, setCompletedOnce] = useState(false)

  const { history, reload } = useHistory()
  const hasHistory = completedOnce || history.length > 0

  const runAssessment = useCallback(
    async (payload: Payload) => {
      setLastPayload(payload)
      setSubmitError(null)
      setScreen("loading")
      try {
        const [res] = await Promise.all([submitAssessment(payload), delay(MIN_LOADING_MS)])
        setResult(res)
        setCompletedOnce(true)
        setScreen("result")
        reload()
      } catch (err) {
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

  const showNav = screen !== "welcome" && screen !== "loading"

  const transition = { duration: reduce ? 0 : 0.35, ease: "easeInOut" as const }

  return (
    <main className="mx-auto flex min-h-svh w-full max-w-2xl flex-col px-4 pb-10 sm:px-6">
      {showNav ? (
        <AppHeader onNavigate={navigate} active={screen} showNav />
      ) : (
        <AppHeader onNavigate={navigate} showNav={false} />
      )}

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
              <div className="py-8">
                <ErrorState
                  message={submitError}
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
