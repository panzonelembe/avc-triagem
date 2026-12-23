// Instalar a CuidaAVC como app (PWA) em qualquer telemóvel ou computador.
//
// Há dois caminhos, consoante o navegador:
// - Chrome, Edge, Samsung Internet, Opera… (Chromium) disparam o evento
//   `beforeinstallprompt`: guardamo-lo e o botão "Instalar" abre a janela
//   nativa de instalação.
// - Safari (iPhone, iPad, Mac), Firefox e os navegadores do iOS não têm esse
//   evento: mostramos os passos certos para aquele navegador.
//
// O evento é capturado por um script no <head> (app/layout.tsx), antes de o
// React arrancar, para nunca se perder; este módulo só o lê. Sem React aqui:
// o layout (componente de servidor) importa o script de captura.

// ---------------------------------------------------------------------------
// Deteção do ambiente (função pura: testável com qualquer user agent)
// ---------------------------------------------------------------------------

export type SistemaOperativo = "ios" | "android" | "macos" | "windows" | "linux" | "chromeos" | "outro"
export type Navegador = "safari" | "chrome" | "edge" | "firefox" | "samsung" | "opera" | "outro"

export interface Ambiente {
  so: SistemaOperativo
  navegador: Navegador
  /** Navegador interno de outra app (Instagram, Facebook, TikTok…): não deixa instalar. */
  embutido: boolean
  movel: boolean
}

const RE_EMBUTIDO =
  /FBAN|FBAV|FB_IAB|FBIOS|Instagram|Line\/|TikTok|musical_ly|BytedanceWebview|Snapchat|Twitter|LinkedInApp|Pinterest|WhatsApp|Telegram|GSA\/|; wv\)/i

export function detetarAmbiente(ua: string, maxTouchPoints = 0): Ambiente {
  let so: SistemaOperativo = "outro"
  if (/iPhone|iPad|iPod/i.test(ua)) so = "ios"
  // O iPadOS 13+ apresenta-se como Mac; o ecrã tátil denuncia-o.
  else if (/Macintosh/i.test(ua) && maxTouchPoints > 1) so = "ios"
  else if (/Android/i.test(ua)) so = "android"
  else if (/CrOS/i.test(ua)) so = "chromeos"
  else if (/Windows/i.test(ua)) so = "windows"
  else if (/Macintosh|Mac OS X/i.test(ua)) so = "macos"
  else if (/Linux/i.test(ua)) so = "linux"

  // A ordem importa: quase todos dizem "Chrome" e "Safari" no user agent.
  let navegador: Navegador = "outro"
  if (/SamsungBrowser/i.test(ua)) navegador = "samsung"
  else if (/EdgiOS|EdgA|Edg\//i.test(ua)) navegador = "edge"
  else if (/OPR\/|OPiOS|OPT\/|Opera/i.test(ua)) navegador = "opera"
  else if (/FxiOS|Firefox\//i.test(ua)) navegador = "firefox"
  else if (/CriOS|Chrome\/|Chromium\//i.test(ua)) navegador = "chrome"
  else if (/Safari\//i.test(ua) && (so === "ios" || so === "macos")) navegador = "safari"

  return {
    so,
    navegador,
    embutido: RE_EMBUTIDO.test(ua),
    movel: so === "ios" || so === "android",
  }
}

// ---------------------------------------------------------------------------
// Instruções por navegador
// ---------------------------------------------------------------------------

/** Ícone desenhado ao lado do passo, igual ao que a pessoa procura no ecrã. */
export type IconePasso = "partilhar" | "menu-vertical" | "menu-horizontal" | "menu" | "adicionar" | "instalar" | "confirmar"

export interface PassoInstalacao {
  texto: string
  icone?: IconePasso
}

export interface Instrucoes {
  titulo: string
  passos: PassoInstalacao[]
  nota?: string
  /** false: este navegador não instala apps; a saída é abrir noutro. */
  instalavelAqui: boolean
}

export function instrucoesInstalacao(amb: Ambiente): Instrucoes {
  if (amb.embutido) {
    return {
      titulo: "Abra primeiro no navegador",
      instalavelAqui: false,
      passos: [
        { texto: "Está a ver a CuidaAVC dentro de outra app, que não deixa instalar. Toque no menu desta janela (⋯ ou ⋮).", icone: amb.so === "ios" ? "menu-horizontal" : "menu-vertical" },
        {
          texto: amb.so === "ios" ? "Escolha «Abrir no Safari» (ou «Abrir no navegador»)." : "Escolha «Abrir no Chrome» (ou «Abrir no navegador»).",
          icone: "confirmar",
        },
        { texto: "Já no navegador, toque em «Instalar» no topo da CuidaAVC.", icone: "instalar" },
      ],
      nota: "Também pode copiar o endereço e colá-lo no navegador.",
    }
  }

  if (amb.so === "ios") {
    if (amb.navegador === "safari") {
      return {
        titulo: "Instalar no iPhone ou iPad",
        instalavelAqui: true,
        passos: [
          { texto: "Toque em Partilhar, na barra do Safari. No iOS 26, toque primeiro em ⋯ ao lado do endereço.", icone: "partilhar" },
          { texto: "Deslize e escolha «Adicionar ao ecrã principal».", icone: "adicionar" },
          { texto: "Deixe «Abrir como app web» ligado, se aparecer, e toque em «Adicionar».", icone: "confirmar" },
        ],
        nota: "O ícone da CuidaAVC fica no ecrã principal e abre como uma app.",
      }
    }
    return {
      titulo: "Instalar no iPhone ou iPad",
      instalavelAqui: true,
      passos: [
        { texto: "Toque em Partilhar, na barra de endereço ou no menu do navegador.", icone: "partilhar" },
        { texto: "Escolha «Adicionar ao ecrã principal».", icone: "adicionar" },
        { texto: "Toque em «Adicionar».", icone: "confirmar" },
      ],
      nota: "Precisa do iOS 16.4 ou mais recente. Se a opção não aparecer, abra este endereço no Safari.",
    }
  }

  if (amb.so === "android") {
    if (amb.navegador === "samsung") {
      return {
        titulo: "Instalar no Samsung Internet",
        instalavelAqui: true,
        passos: [
          { texto: "Toque no ícone de instalar na barra de endereço, se aparecer; senão, abra o menu ☰ em baixo.", icone: "menu" },
          { texto: "Escolha «Adicionar página a» e depois «Ecrã inicial».", icone: "adicionar" },
          { texto: "Confirme em «Adicionar».", icone: "confirmar" },
        ],
      }
    }
    if (amb.navegador === "firefox") {
      return {
        titulo: "Instalar no Firefox (Android)",
        instalavelAqui: true,
        passos: [
          { texto: "Toque no menu ⋮.", icone: "menu-vertical" },
          { texto: "Escolha «Adicionar ao ecrã principal» (ou «Instalar»).", icone: "adicionar" },
          { texto: "Confirme em «Adicionar».", icone: "confirmar" },
        ],
      }
    }
    return {
      titulo: "Instalar no Android",
      instalavelAqui: true,
      passos: [
        { texto: amb.navegador === "edge" ? "Toque no menu ⋯ do Edge." : "Toque no menu ⋮ do navegador, no canto superior direito.", icone: amb.navegador === "edge" ? "menu-horizontal" : "menu-vertical" },
        { texto: "Escolha «Instalar app» (ou «Adicionar ao ecrã principal» e depois «Instalar»).", icone: "instalar" },
        { texto: "Confirme em «Instalar».", icone: "confirmar" },
      ],
      nota: "O ícone da CuidaAVC fica no ecrã principal e na lista de apps.",
    }
  }

  // Computador
  if (amb.navegador === "safari" && amb.so === "macos") {
    return {
      titulo: "Instalar no Mac (Safari)",
      instalavelAqui: true,
      passos: [
        { texto: "Abra o menu «Ficheiro» do Safari (ou o botão Partilhar).", icone: "partilhar" },
        { texto: "Escolha «Adicionar à Dock».", icone: "adicionar" },
        { texto: "Confirme em «Adicionar».", icone: "confirmar" },
      ],
      nota: "Precisa do macOS Sonoma (14) ou mais recente. Noutras versões, use o Chrome ou o Edge.",
    }
  }
  if (amb.navegador === "firefox") {
    return {
      titulo: "O Firefox no computador ainda não instala apps",
      instalavelAqui: false,
      passos: [
        { texto: "Abra este endereço no Chrome ou no Edge (no Mac também serve o Safari).", icone: "confirmar" },
        { texto: "Lá, clique em «Instalar» no topo da CuidaAVC.", icone: "instalar" },
      ],
    }
  }
  if (amb.navegador === "edge") {
    return {
      titulo: "Instalar no computador (Edge)",
      instalavelAqui: true,
      passos: [
        { texto: "Clique no ícone de instalar, à direita na barra de endereço.", icone: "instalar" },
        { texto: "Ou abra o menu ⋯ → «Aplicações» → «Instalar este site como aplicação».", icone: "menu-horizontal" },
        { texto: "Confirme em «Instalar». A CuidaAVC abre na sua própria janela.", icone: "confirmar" },
      ],
    }
  }
  if (amb.navegador === "chrome") {
    return {
      titulo: "Instalar no computador (Chrome)",
      instalavelAqui: true,
      passos: [
        { texto: "Clique no ícone de instalar, à direita na barra de endereço.", icone: "instalar" },
        { texto: "Ou abra o menu ⋮ → «Transmitir, guardar e partilhar» → «Instalar página como app».", icone: "menu-vertical" },
        { texto: "Confirme em «Instalar». A CuidaAVC abre na sua própria janela.", icone: "confirmar" },
      ],
    }
  }
  return {
    titulo: "Instalar neste navegador",
    instalavelAqui: true,
    passos: [
      { texto: "Abra o menu do navegador.", icone: "menu" },
      { texto: "Procure «Instalar app», «Adicionar ao ecrã principal» ou «Adicionar à Dock».", icone: "adicionar" },
      { texto: "Confirme. A CuidaAVC passa a abrir como uma app.", icone: "confirmar" },
    ],
    nota: "Se não encontrar a opção, abra este endereço no Chrome, no Edge ou no Safari.",
  }
}

/** Resumo para "Noutro dispositivo?": um exemplo por tipo de aparelho. */
export const OUTROS_DISPOSITIVOS: { rotulo: string; ambiente: Ambiente }[] = [
  { rotulo: "iPhone ou iPad (Safari)", ambiente: { so: "ios", navegador: "safari", embutido: false, movel: true } },
  { rotulo: "Android (Chrome)", ambiente: { so: "android", navegador: "chrome", embutido: false, movel: true } },
  { rotulo: "Android (Samsung Internet)", ambiente: { so: "android", navegador: "samsung", embutido: false, movel: true } },
  { rotulo: "Computador (Chrome)", ambiente: { so: "windows", navegador: "chrome", embutido: false, movel: false } },
  { rotulo: "Computador (Edge)", ambiente: { so: "windows", navegador: "edge", embutido: false, movel: false } },
  { rotulo: "Mac (Safari)", ambiente: { so: "macos", navegador: "safari", embutido: false, movel: false } },
]

/**
 * O aviso automático no ecrã inicial só aparece onde é útil: quando o
 * navegador já disse que pode instalar, ou onde a instalação é manual
 * (Safari, iOS, Firefox Android) e o navegador nunca o avisaria. Nos Chromium
 * sem evento não insistimos (pode já estar instalada); o botão do topo serve.
 */
export function deveMostrarAviso(amb: Ambiente, nativo: boolean): boolean {
  if (nativo) return true
  if (amb.embutido) return true
  if (amb.so === "ios") return true
  if (amb.so === "macos" && amb.navegador === "safari") return true
  if (amb.so === "android" && amb.navegador === "firefox") return true
  return false
}

// ---------------------------------------------------------------------------
// Estado no browser: evento nativo guardado e "já instalada?"
// ---------------------------------------------------------------------------

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform?: string }>
}

declare global {
  interface Window {
    __cuidaavcInstalar?: BeforeInstallPromptEvent | null
    __cuidaavcInstalada?: boolean
  }
}

/** Disparado pelo script do <head> e por este módulo quando algo muda. */
export const EVENTO_INSTALACAO = "cuidaavc:instalacao"

const MODOS_APP = ["standalone", "fullscreen", "minimal-ui", "window-controls-overlay"].map(
  (m) => `(display-mode: ${m})`,
)

/** A página está a correr como app instalada (e não num separador)? */
export function emModoApp(): boolean {
  if (typeof window === "undefined") return false
  if ((window.navigator as Navigator & { standalone?: boolean }).standalone === true) return true
  return MODOS_APP.some((q) => window.matchMedia?.(q).matches)
}

export interface EstadoInstalacao {
  /** false no servidor e antes de montar: não desenhar nada ainda. */
  pronto: boolean
  /** O navegador deu-nos o evento: "Instalar" abre a janela nativa. */
  nativo: boolean
  /** Já está a correr como app, ou acabou de ser instalada. */
  instalada: boolean
  ambiente: Ambiente | null
  /** https ou localhost: sem isto o navegador não instala a app completa. */
  seguro: boolean
}

export const ESTADO_INSTALACAO_SERVIDOR: EstadoInstalacao = {
  pronto: false,
  nativo: false,
  instalada: false,
  ambiente: null,
  seguro: true,
}
let ambienteCache: Ambiente | null = null
let estadoCache: EstadoInstalacao = ESTADO_INSTALACAO_SERVIDOR

/** Para useSyncExternalStore: devolve o mesmo objeto enquanto nada muda. */
export function lerEstadoInstalacao(): EstadoInstalacao {
  ambienteCache ??= detetarAmbiente(window.navigator.userAgent, window.navigator.maxTouchPoints ?? 0)
  const nativo = !!window.__cuidaavcInstalar
  const instalada = emModoApp() || window.__cuidaavcInstalada === true
  const seguro = window.isSecureContext !== false
  const c = estadoCache
  if (c.pronto && c.nativo === nativo && c.instalada === instalada && c.seguro === seguro) return c
  estadoCache = { pronto: true, nativo, instalada, ambiente: ambienteCache, seguro }
  return estadoCache
}

export function subscreverInstalacao(avisar: () => void): () => void {
  window.addEventListener(EVENTO_INSTALACAO, avisar)
  const consultas = MODOS_APP.map((q) => window.matchMedia?.(q)).filter(Boolean) as MediaQueryList[]
  consultas.forEach((m) => m.addEventListener?.("change", avisar))
  return () => {
    window.removeEventListener(EVENTO_INSTALACAO, avisar)
    consultas.forEach((m) => m.removeEventListener?.("change", avisar))
  }
}

export type ResultadoInstalacao = "aceite" | "recusada" | "indisponivel"

/** Abre a janela nativa do navegador. O evento só pode ser usado uma vez. */
export async function pedirInstalacaoNativa(): Promise<ResultadoInstalacao> {
  const evento = window.__cuidaavcInstalar
  if (!evento) return "indisponivel"
  window.__cuidaavcInstalar = null
  try {
    await evento.prompt()
    const { outcome } = await evento.userChoice
    if (outcome === "accepted") window.__cuidaavcInstalada = true
    return outcome === "accepted" ? "aceite" : "recusada"
  } catch {
    return "indisponivel"
  } finally {
    window.dispatchEvent(new Event(EVENTO_INSTALACAO))
  }
}

// ---------------------------------------------------------------------------
// "Agora não" no aviso do ecrã inicial
// ---------------------------------------------------------------------------

const CHAVE_DISPENSA = "cuidaavc.instalar.dispensado.v1"
const DIAS_SEM_AVISO = 14

export function avisoDispensado(agora = Date.now()): boolean {
  try {
    const quando = Number(window.localStorage.getItem(CHAVE_DISPENSA))
    return Number.isFinite(quando) && quando > 0 && agora - quando < DIAS_SEM_AVISO * 24 * 60 * 60 * 1000
  } catch {
    return false
  }
}

export function dispensarAviso(agora = Date.now()): void {
  try {
    window.localStorage.setItem(CHAVE_DISPENSA, String(agora))
  } catch {
    // Modo privado sem armazenamento: o aviso volta na próxima visita.
  }
}

/**
 * Script do <head>: guarda o evento antes de o React arrancar (o navegador
 * dispara-o uma só vez por carregamento) e marca a instalação concluída.
 */
export const SCRIPT_CAPTURA_INSTALACAO = `(function(){var E=${JSON.stringify(EVENTO_INSTALACAO)};window.addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__cuidaavcInstalar=e;window.dispatchEvent(new Event(E))});window.addEventListener("appinstalled",function(){window.__cuidaavcInstalar=null;window.__cuidaavcInstalada=true;window.dispatchEvent(new Event(E))})})();`
