"use client"

import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from "react"
import { createPortal } from "react-dom"
import Image from "next/image"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import {
  Check,
  ChevronDown,
  Copy,
  Download,
  Ellipsis,
  EllipsisVertical,
  Menu,
  MonitorDown,
  Share,
  SquarePlus,
  TriangleAlert,
  X,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  ESTADO_INSTALACAO_SERVIDOR,
  OUTROS_DISPOSITIVOS,
  avisoDispensado,
  deveMostrarAviso,
  dispensarAviso,
  instrucoesInstalacao,
  lerEstadoInstalacao,
  pedirInstalacaoNativa,
  subscreverInstalacao,
  type EstadoInstalacao,
  type IconePasso,
  type ResultadoInstalacao,
} from "@/lib/instalacao"

const ICONES: Record<IconePasso, typeof Share> = {
  partilhar: Share,
  "menu-vertical": EllipsisVertical,
  "menu-horizontal": Ellipsis,
  menu: Menu,
  adicionar: SquarePlus,
  instalar: MonitorDown,
  confirmar: Check,
}

function useInstalacao(): EstadoInstalacao {
  return useSyncExternalStore(subscreverInstalacao, lerEstadoInstalacao, () => ESTADO_INSTALACAO_SERVIDOR)
}

/** Instala logo onde o navegador deixa; senão abre os passos deste navegador. */
function useInstalar() {
  const estado = useInstalacao()
  const [dialogo, setDialogo] = useState(false)

  const instalar = useCallback(async (): Promise<ResultadoInstalacao> => {
    if (estado.nativo) {
      const resultado = await pedirInstalacaoNativa()
      if (resultado === "indisponivel") setDialogo(true)
      return resultado
    }
    setDialogo(true)
    return "indisponivel"
  }, [estado.nativo])

  const fecharDialogo = useCallback(() => setDialogo(false), [])
  return { estado, instalar, dialogo, fecharDialogo }
}

/** Botão do topo: presente em todos os ecrãs até a app estar instalada. */
export function BotaoInstalar() {
  const { estado, instalar, dialogo, fecharDialogo } = useInstalar()
  if (!estado.pronto || estado.instalada) return null

  return (
    <>
      <Button
        data-guia="topo-instalar"
        variant="ghost"
        size="sm"
        className="rounded-full"
        onClick={() => void instalar()}
        aria-label="Instalar a CuidaAVC neste dispositivo, como uma app"
        aria-haspopup="dialog"
      >
        <Download data-icon="inline-start" />
        <span className="hidden sm:inline">Instalar</span>
      </Button>
      <DialogoInstalar aberto={dialogo} onFechar={fecharDialogo} estado={estado} />
    </>
  )
}

/**
 * Aviso discreto no ecrã inicial. Nunca aparece durante a triagem (taparia o
 * botão de enviar) e, depois de "Agora não", fica 14 dias calado.
 */
export function AvisoInstalar({ permitido }: { permitido: boolean }) {
  const reduce = useReducedMotion()
  const { estado, instalar, dialogo, fecharDialogo } = useInstalar()
  const [dispensado, setDispensado] = useState(true)
  const [aguardou, setAguardou] = useState(false)

  useEffect(() => {
    setDispensado(avisoDispensado())
    // Deixa primeiro o ecrã inicial assentar.
    const t = window.setTimeout(() => setAguardou(true), 1200)
    return () => window.clearTimeout(t)
  }, [])

  const dispensar = useCallback(() => {
    dispensarAviso()
    setDispensado(true)
  }, [])

  const visivel =
    permitido &&
    aguardou &&
    estado.pronto &&
    !estado.instalada &&
    !dispensado &&
    estado.ambiente !== null &&
    deveMostrarAviso(estado.ambiente, estado.nativo)

  const embutido = estado.ambiente?.embutido === true

  return (
    <>
      <AnimatePresence>
        {visivel && !dialogo ? (
          <motion.aside
            data-guia="aviso-instalar"
            aria-label="Instalar a aplicação"
            initial={reduce ? false : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: 24 }}
            transition={{ duration: reduce ? 0 : 0.3, ease: "easeOut" }}
            className="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-50 mx-auto max-w-md sm:inset-x-auto sm:right-4"
          >
            <div className="flex items-start gap-3 rounded-2xl border border-border bg-card p-3 shadow-lg">
              <Image src="/icon-192.png" alt="" width={44} height={44} className="size-11 shrink-0 rounded-xl border border-border" />
              <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
                <div className="flex flex-col">
                  <p className="text-sm font-semibold text-foreground">Instale a CuidaAVC</p>
                  <p className="text-xs leading-snug text-muted-foreground">
                    {embutido ? "Abra no navegador para a poder instalar." : "Abre num toque e funciona sem internet."}
                  </p>
                </div>
                <Button
                  size="sm"
                  className="rounded-full"
                  onClick={async () => {
                    const resultado = await instalar()
                    // Recusou a janela do navegador: não voltamos a insistir já.
                    if (resultado === "recusada") dispensar()
                  }}
                >
                  <Download data-icon="inline-start" />
                  {estado.nativo ? "Instalar" : "Como instalar"}
                </Button>
              </div>
              <button
                type="button"
                onClick={dispensar}
                aria-label="Agora não"
                className="-mr-1 -mt-1 flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>
          </motion.aside>
        ) : null}
      </AnimatePresence>
      <DialogoInstalar aberto={dialogo} onFechar={fecharDialogo} estado={estado} />
    </>
  )
}

function DialogoInstalar({
  aberto,
  onFechar,
  estado,
}: {
  aberto: boolean
  onFechar: () => void
  estado: EstadoInstalacao
}) {
  const reduce = useReducedMotion()
  const idTitulo = useId()
  const idDescricao = useId()
  const painel = useRef<HTMLDivElement>(null)
  const botaoFechar = useRef<HTMLButtonElement>(null)
  const [montado, setMontado] = useState(false)
  const [copiado, setCopiado] = useState<"sim" | "falhou" | null>(null)

  useEffect(() => setMontado(true), [])

  useEffect(() => {
    if (!aberto) return
    setCopiado(null)
    const anterior = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    const t = window.setTimeout(() => botaoFechar.current?.focus(), 30)

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault()
        onFechar()
        return
      }
      if (e.key !== "Tab" || !painel.current) return
      // Mantém o foco dentro da janela.
      const focaveis = painel.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], summary, [tabindex]:not([tabindex="-1"])',
      )
      if (focaveis.length === 0) return
      const primeiro = focaveis[0]
      const ultimo = focaveis[focaveis.length - 1]
      if (e.shiftKey && document.activeElement === primeiro) {
        e.preventDefault()
        ultimo.focus()
      } else if (!e.shiftKey && document.activeElement === ultimo) {
        e.preventDefault()
        primeiro.focus()
      }
    }
    document.addEventListener("keydown", onKey)

    return () => {
      window.clearTimeout(t)
      document.removeEventListener("keydown", onKey)
      document.body.style.overflow = overflow
      // O aviso que abriu a janela já pode ter desaparecido, e o Safari não dá
      // foco a botões clicados: nesses casos volta ao botão do topo.
      const destino =
        anterior && anterior !== document.body && anterior.isConnected
          ? anterior
          : document.querySelector<HTMLElement>('[data-guia="topo-instalar"]')
      destino?.focus?.()
    }
  }, [aberto, onFechar])

  if (!montado || !estado.ambiente) return null
  const instr = instrucoesInstalacao(estado.ambiente)

  const copiarEndereco = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/`)
      setCopiado("sim")
    } catch {
      setCopiado("falhou")
    }
  }

  return createPortal(
    <AnimatePresence>
      {aberto ? (
        <motion.div
          className="fixed inset-0 z-[110] flex items-end justify-center sm:items-center sm:p-4"
          initial={reduce ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduce ? 0 : 0.2 }}
        >
          <div className="absolute inset-0 bg-slate-900/60" onClick={onFechar} aria-hidden />
          <motion.div
            ref={painel}
            role="dialog"
            aria-modal="true"
            aria-labelledby={idTitulo}
            aria-describedby={idDescricao}
            data-instalar-dialogo=""
            initial={reduce ? false : { y: 40 }}
            animate={{ y: 0 }}
            exit={reduce ? { opacity: 0 } : { y: 40 }}
            transition={{ duration: reduce ? 0 : 0.25, ease: "easeOut" }}
            className="relative flex max-h-[88svh] w-full flex-col gap-4 overflow-y-auto rounded-t-3xl bg-card p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-left shadow-xl sm:max-w-md sm:rounded-3xl sm:pb-5"
          >
            <div className="flex items-start gap-3">
              <Image src="/icon-192.png" alt="" width={48} height={48} className="size-12 shrink-0 rounded-xl border border-border" />
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <h2 id={idTitulo} className="text-lg font-semibold leading-tight text-foreground">
                  Instalar a CuidaAVC
                </h2>
                <p id={idDescricao} className="text-sm leading-snug text-muted-foreground">
                  Fica no ecrã principal ou no computador, abre num toque em ecrã inteiro e funciona sem internet.
                </p>
              </div>
              <button
                ref={botaoFechar}
                type="button"
                onClick={onFechar}
                aria-label="Fechar"
                className="flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                <X className="size-5" aria-hidden />
              </button>
            </div>

            {estado.nativo ? (
              <Button
                size="lg"
                className="h-12 w-full rounded-full text-base"
                onClick={async () => {
                  await pedirInstalacaoNativa()
                  onFechar()
                }}
              >
                <Download data-icon="inline-start" />
                Instalar agora
              </Button>
            ) : null}

            {!estado.seguro ? (
              <div className="flex gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 p-3 text-sm leading-snug text-amber-900">
                <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                <p>
                  Este endereço começa por <strong>http://</strong> e não é seguro. Os navegadores só instalam a app
                  completa, com funcionamento offline, a partir de um endereço <strong>https://</strong> (por exemplo, o
                  do site publicado). Aqui pode, no máximo, criar um atalho.
                </p>
              </div>
            ) : null}

            <section aria-label={instr.titulo} className="flex flex-col gap-3">
              <h3 className="text-sm font-semibold text-foreground">{instr.titulo}</h3>
              <ol className="flex flex-col gap-2.5">
                {instr.passos.map((passo, i) => {
                  const Icone = passo.icone ? ICONES[passo.icone] : null
                  return (
                    <li key={i} className="flex items-start gap-3 rounded-2xl bg-secondary/60 p-3">
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                        {i + 1}
                      </span>
                      <span className="flex-1 text-sm leading-snug text-foreground">{passo.texto}</span>
                      {Icone ? (
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-foreground">
                          <Icone className="size-4" aria-hidden />
                        </span>
                      ) : null}
                    </li>
                  )
                })}
              </ol>
              {instr.nota ? <p className="text-xs leading-snug text-muted-foreground">{instr.nota}</p> : null}
            </section>

            {!instr.instalavelAqui ? (
              <div className="flex flex-col gap-1.5">
                <Button variant="outline" className="w-full rounded-full" onClick={() => void copiarEndereco()}>
                  {copiado === "sim" ? <Check data-icon="inline-start" /> : <Copy data-icon="inline-start" />}
                  {copiado === "sim" ? "Endereço copiado" : "Copiar endereço"}
                </Button>
                {copiado === "falhou" ? (
                  <p className="select-all break-all text-center text-xs text-muted-foreground">
                    {typeof window !== "undefined" ? `${window.location.origin}/` : ""}
                  </p>
                ) : null}
              </div>
            ) : null}

            <details className="group rounded-2xl border border-border">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-2xl px-3 py-2.5 text-sm font-medium text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
                Instalar noutro dispositivo
                <ChevronDown className="size-4 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <div className="flex flex-col gap-3 px-3 pb-3">
                {OUTROS_DISPOSITIVOS.map(({ rotulo, ambiente }) => (
                  <div key={rotulo} className="flex flex-col gap-1">
                    <p className="text-xs font-semibold text-foreground">{rotulo}</p>
                    <ol className="list-decimal pl-5 text-xs leading-snug text-muted-foreground">
                      {instrucoesInstalacao(ambiente).passos.map((p, i) => (
                        <li key={i}>{p.texto}</li>
                      ))}
                    </ol>
                  </div>
                ))}
                <p className="text-xs leading-snug text-muted-foreground">
                  O Firefox no computador ainda não instala apps: use o Chrome, o Edge ou o Safari.
                </p>
              </div>
            </details>

            <Button variant="secondary" className="w-full rounded-full" onClick={onFechar}>
              Percebi
            </Button>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  )
}
