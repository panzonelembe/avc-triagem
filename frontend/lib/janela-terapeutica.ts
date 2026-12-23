export const LIMIAR_TROMBOLISE_MIN = 270
export const LIMIAR_TROMBECTOMIA_MIN = 360
export const LIMIAR_ESTENDIDO_MIN = 1440
export const MARCOS_MIN: [number, string][] = [
  [270, "4h30 — limite da trombólise venosa"],
  [360, "6h — limite clássico da trombectomia"],
  [480, "8h — limite de protocolos antigos de trombectomia"],
  [1440, "24h — limite da janela estendida, só com imagem de perfusão"],
]

export type TipoInicio = "exato" | "acordou_assim" | "desconhecido"
export type EstadoJanela = "critico" | "trombectomia_ideal" | "janela_estendida" | "indeterminado" | "suporte"

const MENSAGENS: Record<EstadoJanela, string> = {
  critico: "Início há 4,5 h ou menos. Elegível a trombólise intravenosa e a trombectomia. Diga à equipa a hora exata em que os sintomas começaram.",
  trombectomia_ideal: "Início entre 4,5 h e 6 h. A janela de trombólise venosa passou, mas ainda está na janela ideal de trombectomia mecânica. Vá agora.",
  janela_estendida: "Início entre 6 h e 24 h. Ainda há janela estendida de trombectomia para oclusão de grande vaso, dependente de exame de imagem. Procure atendimento agora.",
  indeterminado: "Hora de início desconhecida. Só o exame de imagem decide a conduta, então o caso continua urgente. Informe a última vez em que a pessoa foi vista bem - isso permite calcular a janela.",
  suporte: "Início há mais de 24 h. Fora das janelas de reperfusão. Ainda assim exige avaliação médica, para investigação da causa e prevenção de recorrência.",
}

export interface MarcoCruzado { minuto: number; rotulo: string }
export interface ProximoMarco { minuto: number; rotulo: string; faltam: number | null }
export interface Marcos { cruzados: MarcoCruzado[]; proximo: ProximoMarco | null }

export interface Janela {
  estado: EstadoJanela; nivel: number
  prioridade: "critica" | "alta" | "media" | "investigacao"
  minutos_desde_inicio: number | null
  base_calculo: "inicio_exato" | "ultima_vez_visto_bem" | "desconhecido"
  trombolise_possivel: boolean; trombectomia_possivel: boolean
  mensagem: string; aviso: string | null; marcos: Marcos
}

const NIVEIS: Record<EstadoJanela, number> = { critico: 1, trombectomia_ideal: 2, janela_estendida: 3, indeterminado: 3, suporte: 4 }

export function marcos(minutos: number | null): Marcos {
  const cruzados: MarcoCruzado[] = []
  let proximo: ProximoMarco | null = null
  for (const [limite, rotulo] of MARCOS_MIN) {
    if (minutos !== null && minutos >= limite) cruzados.push({ minuto: limite, rotulo })
    else if (proximo === null) proximo = { minuto: limite, rotulo, faltam: minutos === null ? null : limite - minutos }
  }
  return { cruzados, proximo }
}

function montar(e: EstadoJanela, m: number | null, b: Janela["base_calculo"], p: Janela["prioridade"], aviso: string | null): Janela {
  return {
    estado: e, nivel: NIVEIS[e], prioridade: p, minutos_desde_inicio: m, base_calculo: b,
    trombolise_possivel: e === "critico",
    trombectomia_possivel: ["critico", "trombectomia_ideal", "janela_estendida", "indeterminado"].includes(e),
    mensagem: MENSAGENS[e], aviso, marcos: marcos(m),
  }
}

/**
 * A faixa "Elegível a trombólise/trombectomia" só faz sentido com sinais de
 * AVC agudo. Baixo/moderado só acontecem com BE-FAST e alarme negativos.
 */
export function janelaAplicavel(resultado: string): boolean {
  return resultado !== "baixo" && resultado !== "moderado"
}

function duracaoTexto(minutos: number): string {
  const h = Math.floor(minutos / 60)
  const m = minutos % 60
  if (h === 0) return `${m} min`
  return m === 0 ? `${h} h` : `${h} h ${m} min`
}

/** Texto neutro para baixo/moderado: só regista a hora, sem falar em tratamento. Null se a hora não foi dada. */
export function inicioRegistadoNeutro(janela: Pick<Janela, "minutos_desde_inicio" | "base_calculo"> | null): string | null {
  if (!janela || janela.minutos_desde_inicio === null || janela.minutos_desde_inicio === undefined) return null
  const quando = duracaoTexto(janela.minutos_desde_inicio)
  const base =
    janela.base_calculo === "ultima_vez_visto_bem"
      ? `Última vez que a pessoa foi vista bem: há ${quando}.`
      : `Início dos sintomas registado: há ${quando}.`
  return `${base} Fica no relatório para a equipa de saúde.`
}

export function classificar(tipo: TipoInicio, inicioIso?: string | null, ultimaVezIso?: string | null, agora: Date = new Date()): Janela {
  let ref: Date | null = null
  let base: Janela["base_calculo"] = "desconhecido"
  if (tipo === "exato" && inicioIso) { ref = new Date(inicioIso); base = "inicio_exato" }
  else if (tipo === "acordou_assim" && ultimaVezIso) { ref = new Date(ultimaVezIso); base = "ultima_vez_visto_bem" }
  if (!ref || Number.isNaN(ref.getTime())) return montar("indeterminado", null, "desconhecido", "alta", null)

  let m = Math.floor((agora.getTime() - ref.getTime()) / 60000)
  let aviso: string | null = null
  if (m < 0) { aviso = "Início no futuro - verifique o relógio do dispositivo."; m = 0 }
  if (m <= LIMIAR_TROMBOLISE_MIN) return montar("critico", m, base, "critica", aviso)
  if (m <= LIMIAR_TROMBECTOMIA_MIN) return montar("trombectomia_ideal", m, base, "alta", aviso)
  if (m <= LIMIAR_ESTENDIDO_MIN) return montar("janela_estendida", m, base, "media", aviso)
  return montar("suporte", m, base, "investigacao", aviso)
}

