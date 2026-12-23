"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import { AlertCircle, BookOpen, MessageCircle, Search, Send, Sparkles, WifiOff } from "lucide-react"
import { askAssistant, AssistantRateLimitError, type MensagemConversa } from "@/lib/avc"
import { obterDeviceId } from "@/lib/device-id"
import { FAQ, INFO_CONTENT, INFO_TABS, type FaqPair, type InfoTab } from "@/lib/education"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

type ChatMessage =
  | { id: string; role: "user"; text: string }
  | { id: string; role: "assistant"; text: string }
  | { id: string; role: "assistant-error"; text: string }
  | { id: string; role: "assistant-faq"; offline: boolean }

function uid() {
  return Math.random().toString(36).slice(2)
}

function InfoContent({ tab }: { tab: InfoTab }) {
  const reduce = useReducedMotion()
  const paragraphs = INFO_CONTENT[tab]
  return (
    <motion.div
      key={tab}
      initial={reduce ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduce ? 0 : 0.3 }}
      className="flex flex-col gap-4"
    >
      {paragraphs.map((p, i) => (
        <div key={i} className="flex flex-col gap-1">
          {p.heading ? <h3 className="text-base font-semibold text-foreground text-pretty">{p.heading}</h3> : null}
          <p className="text-sm leading-relaxed text-muted-foreground text-pretty">{p.text}</p>
        </div>
      ))}
    </motion.div>
  )
}

function FaqFallback({ offline }: { offline: boolean }) {
  const [query, setQuery] = useState("")
  const filtered: FaqPair[] = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return FAQ
    return FAQ.filter((f) => f.pergunta.toLowerCase().includes(q) || f.resposta.toLowerCase().includes(q))
  }, [query])

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start gap-2.5 text-sm leading-relaxed text-foreground text-pretty">
        {offline ? (
          <>
            <WifiOff className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
            <span>Sem ligação à internet no momento. Aqui estão as perguntas frequentes:</span>
          </>
        ) : (
          <>
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
            <span>O assistente está indisponível agora. Aqui estão as perguntas frequentes:</span>
          </>
        )}
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Pesquisar perguntas…"
          aria-label="Pesquisar perguntas frequentes"
          className="h-10 rounded-xl pl-9"
        />
      </div>

      <div className="flex flex-col gap-2.5">
        {filtered.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma pergunta corresponde à sua pesquisa.</p>
        ) : (
          filtered.map((f, i) => (
            <div key={i} className="rounded-xl border border-border bg-background p-3">
              <p className="text-sm font-medium text-foreground text-pretty">{f.pergunta}</p>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground text-pretty">{f.resposta}</p>
            </div>
          ))
        )}
      </div>
    </div>
  )
}

const LIMITE_POR_MINUTO = 6
const MAX_MENSAGENS_CONTEXTO = 8

const SUGESTOES = [
  "Como funciona a triagem?",
  "O que significa risco moderado?",
  "Para que serve o Painel?",
  "Funciona sem internet?",
]

/** Destaca **negrito** sem injetar HTML: o texto vem de um modelo de linguagem. */
function comNegrito(texto: string) {
  return texto.split(/(\*\*[^*]+\*\*)/g).map((parte, i) =>
    parte.startsWith("**") && parte.endsWith("**") && parte.length > 4 ? (
      <strong key={i} className="font-semibold">
        {parte.slice(2, -2)}
      </strong>
    ) : (
      parte.replace(/\*\*/g, "")
    ),
  )
}

/** Parágrafos e listas com hífen, a partir de texto simples. */
function TextoAssistente({ texto }: { texto: string }) {
  const blocos = texto.trim().split(/\n\s*\n/)
  return (
    <div className="flex flex-col gap-2">
      {blocos.map((bloco, i) => {
        const linhas = bloco.split("\n").map((l) => l.trim()).filter(Boolean)
        const lista = linhas.length > 0 && linhas.every((l) => /^([-•*]|\d+[.)])\s+/.test(l))
        if (lista) {
          return (
            <ul key={i} className="list-disc space-y-1 pl-4">
              {linhas.map((l, j) => (
                <li key={j}>{comNegrito(l.replace(/^([-•*]|\d+[.)])\s+/, ""))}</li>
              ))}
            </ul>
          )
        }
        return <p key={i}>{comNegrito(linhas.join(" "))}</p>
      })}
    </div>
  )
}

function lerUsoMinuto(deviceId: string): number[] {
  if (typeof window === "undefined" || !deviceId) return []
  try {
    const raw = window.localStorage.getItem(`cuidaavc.assistente.${deviceId}`)
    const arr = raw ? (JSON.parse(raw) as number[]) : []
    const agora = Date.now()
    return arr.filter((t) => typeof t === "number" && agora - t < 60_000)
  } catch {
    return []
  }
}

function registarUsoMinuto(deviceId: string): number {
  const atuais = lerUsoMinuto(deviceId)
  const atualizados = [...atuais, Date.now()]
  try {
    window.localStorage.setItem(`cuidaavc.assistente.${deviceId}`, JSON.stringify(atualizados))
  } catch {}
  return atualizados.length
}

function Assistant() {
  const reduce = useReducedMotion()
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState("")
  const [loading, setLoading] = useState(false)
  const [usadasMinuto, setUsadasMinuto] = useState(0)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const id = obterDeviceId()
    setUsadasMinuto(lerUsoMinuto(id).length)
    const timer = setInterval(() => {
      setUsadasMinuto(lerUsoMinuto(id).length)
    }, 5000)
    return () => clearInterval(timer)
  }, [])

  const send = async (textoSugerido?: string) => {
    const pergunta = (textoSugerido ?? input).trim()
    if (!pergunta || loading) return
    const id = obterDeviceId()
    setUsadasMinuto(registarUsoMinuto(id))
    setInput("")
    // Contexto para perguntas de seguimento ("e depois?"): só as trocas reais,
    // sem avisos de erro nem as perguntas frequentes.
    const historico: MensagemConversa[] = messages
      .flatMap((m): MensagemConversa[] =>
        m.role === "user"
          ? [{ papel: "utilizador", texto: m.text }]
          : m.role === "assistant"
            ? [{ papel: "assistente", texto: m.text }]
            : [],
      )
      .slice(-MAX_MENSAGENS_CONTEXTO)
    setMessages((prev) => [...prev, { id: uid(), role: "user", text: pergunta }])
    setLoading(true)
    try {
      const resposta = await askAssistant(pergunta, historico)
      setMessages((prev) => [...prev, { id: uid(), role: "assistant", text: resposta }])
    } catch (err) {
      if (err instanceof AssistantRateLimitError) {
        setMessages((prev) => [...prev, { id: uid(), role: "assistant-error", text: err.message }])
      } else {
        // Offline, timeout, or backend failure — never crash, show the FAQ fallback.
        const offline = typeof navigator !== "undefined" && navigator.onLine === false
        setMessages((prev) => [...prev, { id: uid(), role: "assistant-faq", offline }])
      }
    } finally {
      setLoading(false)
      requestAnimationFrame(() => {
        scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: reduce ? "auto" : "smooth" })
      })
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    // Respect IME composition (CJK) and Safari's unreliable 229 keyCode.
    if (e.nativeEvent.isComposing || e.keyCode === 229) return
    if (e.key === "Enter") {
      e.preventDefault()
      void send()
    }
  }

  return (
    <Card data-guia="info-assistente" className="flex flex-col gap-4 rounded-2xl p-4 shadow-sm sm:p-5">
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Sparkles className="size-4.5" aria-hidden />
          </span>
          <div className="flex flex-col">
            <h3 className="text-base font-semibold text-foreground">Assistente</h3>
            <p className="text-xs text-muted-foreground">Tire dúvidas sobre AVC e sobre a app.</p>
          </div>
        </div>
        <span
          data-guia="info-limite"
          className="rounded-full bg-secondary px-2.5 py-1 text-xs font-medium text-secondary-foreground"
        >
          {usadasMinuto} de {LIMITE_POR_MINUTO} por minuto
        </span>
      </div>

      {messages.length > 0 ? (
        <div ref={scrollRef} className="flex max-h-80 flex-col gap-3 overflow-y-auto pr-1">
          {messages.map((m) => {
            if (m.role === "assistant-faq") {
              return (
                <div key={m.id} className="max-w-[92%] self-start rounded-2xl rounded-tl-sm bg-muted p-3.5">
                  <FaqFallback offline={m.offline} />
                </div>
              )
            }
            if (m.role === "assistant-error") {
              return (
                <div
                  key={m.id}
                  className="max-w-[85%] self-start rounded-2xl rounded-tl-sm border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-950"
                >
                  {m.text}
                </div>
              )
            }
            const isUser = m.role === "user"
            return (
              <div
                key={m.id}
                className={cn(
                  "max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed text-pretty",
                  isUser
                    ? "self-end rounded-tr-sm bg-primary text-primary-foreground"
                    : "self-start rounded-tl-sm bg-muted text-foreground",
                )}
              >
                {isUser ? m.text : <TextoAssistente texto={m.text} />}
              </div>
            )
          })}

          {loading ? (
            <div className="flex max-w-[85%] items-center gap-1.5 self-start rounded-2xl rounded-tl-sm bg-muted px-4 py-3">
              {[0, 1, 2].map((i) => (
                <motion.span
                  key={i}
                  className="size-2 rounded-full bg-muted-foreground/60"
                  animate={reduce ? undefined : { opacity: [0.3, 1, 0.3] }}
                  transition={{ duration: 1, repeat: Number.POSITIVE_INFINITY, delay: i * 0.15 }}
                />
              ))}
              <span className="sr-only">A escrever resposta</span>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-muted/40 px-4 py-5 text-center">
          <MessageCircle className="size-6 text-muted-foreground" aria-hidden />
          <p className="max-w-xs text-sm text-muted-foreground text-pretty">
            Pergunte sobre AVC ou sobre como usar a app. Experimente:
          </p>
          <div data-guia="info-sugestoes" className="flex flex-wrap justify-center gap-2">
            {SUGESTOES.map((sugestao) => (
              <button
                key={sugestao}
                type="button"
                onClick={() => void send(sugestao)}
                disabled={loading}
                className="rounded-full border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground outline-none transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                {sugestao}
              </button>
            ))}
          </div>
        </div>
      )}

      <div data-guia="info-pergunta" className="flex items-center gap-2">
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Escreva a sua pergunta…"
          aria-label="Pergunta para o assistente"
          disabled={loading}
          className="h-11 flex-1 rounded-full"
        />
        <Button
          size="icon"
          className="size-11 shrink-0 rounded-full"
          onClick={() => void send()}
          disabled={loading || input.trim().length === 0}
          aria-label="Enviar pergunta"
        >
          <Send className="size-4.5" aria-hidden />
        </Button>
      </div>

      <p className="text-center text-xs text-muted-foreground">
        Assistente educativo — não avalia o caso desta pessoa.
      </p>
    </Card>
  )
}

export function InformacaoScreen() {
  const [tab, setTab] = useState<InfoTab>("o_que_e")

  return (
    <div className="flex flex-col gap-5 py-4">
      <div className="flex flex-col gap-1">
        <h2 className="flex items-center gap-2 text-2xl font-semibold tracking-tight text-foreground">
          <BookOpen className="size-6 text-primary" aria-hidden />
          Informação
        </h2>
        <p className="text-sm text-muted-foreground text-pretty">
          Aprenda a reconhecer, compreender e prevenir o AVC.
        </p>
      </div>

      {/* Segment control */}
      <div
        data-guia="info-separadores"
        role="tablist"
        aria-label="Secções de informação"
        className="flex gap-1 overflow-x-auto rounded-full bg-secondary p-1"
      >
        {INFO_TABS.map((t) => {
          const active = tab === t.id
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.id)}
              className={cn(
                "relative shrink-0 rounded-full px-3.5 py-2 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50",
                active ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {active ? (
                <motion.span
                  layoutId="info-tab-pill"
                  className="absolute inset-0 rounded-full bg-primary shadow-sm"
                  transition={{ type: "spring", stiffness: 400, damping: 32 }}
                />
              ) : null}
              <span className="relative z-10">{t.label}</span>
            </button>
          )
        })}
      </div>

      <Card data-guia="info-conteudo" className="rounded-2xl p-5 shadow-sm sm:p-6">
        <AnimatePresence mode="wait">
          <InfoContent key={tab} tab={tab} />
        </AnimatePresence>
      </Card>

      <Assistant />
    </div>
  )
}
