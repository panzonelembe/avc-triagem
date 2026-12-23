import type { AlertSource, RiskLevel } from "@/lib/avc"
import type { Janela } from "@/lib/janela-terapeutica"

export const ABERTURA_MOTOR: Record<AlertSource, string> = {
  regra_alarme: "O resultado veio de uma regra de alarme, que tem precedência sobre o modelo.",
  regra_fast: "O resultado veio do critério clínico BE-FAST, que tem precedência sobre o modelo.",
  modelo_ml: "O BE-FAST e os sinais de alarme foram negativos, então o resultado veio do modelo estatístico.",
}

const FAIXA_PROB: [number, string][] = [
  [0.9, "muito alta"],
  [0.5, "alta"],
  [0.1, "intermediária"],
  [0.0, "baixa"],
]

export const ROTULO_JANELA: Record<string, string> = {
  critico: "dentro da janela de trombólise",
  trombectomia_ideal: "na janela de trombectomia, fora da trombólise",
  trombectomia_limite: "no limite da janela clássica de trombectomia",
  janela_estendida: "na janela estendida, dependente de imagem",
  indeterminado: "com início indeterminado, dependente de imagem",
  suporte: "fora das janelas de reperfusão",
}

// Baixo/moderado só acontecem com BE-FAST e alarme negativos: falar em
// trombólise ou trombectomia aqui contradiz o resultado. Espelho de narrativa.py.
export const RESULTADOS_SEM_SINAIS_AGUDOS: RiskLevel[] = ["baixo", "moderado"]
export const JANELA_NEUTRA =
  "sem sinais BE-FAST nem de alarme, as janelas de tratamento de emergência " +
  "não se aplicam a esta triagem"

function pontosTexto(n: number): string {
  return n === 1 ? "1 ponto" : `${n} pontos`
}

export function _faixa(p: number): string {
  for (const [limite, rotulo] of FAIXA_PROB) {
    if (p >= limite) return rotulo
  }
  return "baixa"
}

export function narrativa(
  fonte: AlertSource,
  resultado: RiskLevel,
  fatores: string[],
  direcoes: Record<string, string> | null,
  probabilidade: number | null,
  janela: Janela,
  basalFatores: string[],
  basalPontos: number,
): string {
  const partes: string[] = [ABERTURA_MOTOR[fonte]]

  if (fonte === "modelo_ml" && probabilidade !== null) {
    partes.push(`O modelo devolveu probabilidade ${probabilidade.toFixed(4)} (${_faixa(probabilidade)}).`)
    if (probabilidade >= 0.1 && probabilidade < 0.9) {
      partes.push(
        "Este valor está na zona intermediária: o modelo não é conclusivo, e a " +
          "decisão clínica deve pesar mais do que a probabilidade.",
      )
    }
    if (fatores.length > 0 && direcoes) {
      const acima = fatores.filter((f) => direcoes[f] === "acima")
      const abaixo = fatores.filter((f) => direcoes[f] === "abaixo")
      if (acima.length > 0) partes.push("Puxaram para cima: " + acima.join("; ") + ".")
      if (abaixo.length > 0) partes.push("Puxaram para baixo: " + abaixo.join("; ") + ".")
    } else if (fatores.length > 0) {
      partes.push("Fatores que mais pesaram: " + fatores.join("; ") + ".")
    }
  }

  if (basalFatores.length > 0) {
    partes.push(
      `O histórico somou ${pontosTexto(basalPontos)} de risco basal (${basalFatores.join("; ")}), ` +
        "que só eleva o piso e nunca reduz.",
    )
  }

  if (RESULTADOS_SEM_SINAIS_AGUDOS.includes(resultado)) {
    partes.push(`Quanto à janela: ${JANELA_NEUTRA}.`)
  } else {
    partes.push(`Quanto à janela: ${ROTULO_JANELA[janela.estado] ?? janela.estado}.`)
  }
  if (janela.aviso) {
    partes.push(janela.aviso)
  }

  if (resultado === "baixo") {
    partes.push(
      "Risco baixo não exclui AVC: se os sintomas piorarem ou surgirem novos sinais, repetir a triagem.",
    )
  }

  return partes.join(" ")
}

