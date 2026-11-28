export const TETO_HABITOS = 4

export const PESOS: Record<string, number> = {
  pes_avc_ait: 3,
  pes_fibrilacao_atrial: 3,
  pes_estenose_carotidea: 2,
  pes_anemia_falciforme: 2,
  pes_trombopatia: 2,
  pes_cardiopatia_isquemica: 1,
  pes_dislipidemia: 1,
  pes_dm: 1,
  pes_hiv: 1,
  pes_vdrl: 1,
  pes_estenose_renal: 1,
  pes_uso_farmacos: 1,
  fam_avc_ait: 1,
  fam_malformacao_vascular: 1,
}

export const HABITOS: Record<string, number> = {
  tabagismo: 1,
  sedentarismo: 1,
  excesso_sal: 1,
  drogas: 1,
  estresse: 1,
}

export const PESO_ALCOOL: Record<string, number> = {
  alto: 2,
  medio: 1,
  baixo: 0,
}

export const ROTULOS: Record<string, string> = {
  pes_avc_ait: "AVC ou AIT prévio",
  pes_fibrilacao_atrial: "fibrilação atrial",
  pes_estenose_carotidea: "estenose carotídea",
  pes_anemia_falciforme: "anemia falciforme",
  pes_trombopatia: "trombopatia",
  pes_cardiopatia_isquemica: "cardiopatia isquêmica",
  pes_dislipidemia: "dislipidemia",
  pes_dm: "diabetes",
  pes_hiv: "HIV",
  pes_vdrl: "VDRL positivo",
  pes_estenose_renal: "estenose renal",
  pes_uso_farmacos: "uso de fármacos",
  fam_avc_ait: "familiar de 1º grau com AVC/AIT",
  fam_malformacao_vascular: "familiar com malformação vascular",
  tabagismo: "tabagismo",
  sedentarismo: "sedentarismo",
  excesso_sal: "excesso de sal",
  drogas: "uso de drogas",
  estresse: "estresse",
}

const ROTULOS_ALCOOL: Record<string, string> = {
  alto: "álcool em excesso",
  medio: "álcool moderado",
  baixo: "álcool baixo",
}

export type HistoricoInput = Record<string, boolean | string | undefined | null>

export function pontuar(historico?: HistoricoInput | null): [number, string[]] {
  const h = historico ?? {}
  let pontos = 0
  const fatores: string[] = []

  for (const [campo, peso] of Object.entries(PESOS)) {
    if (h[campo] === true) {
      pontos += peso
      fatores.push(ROTULOS[campo])
    }
  }

  let habitos = 0
  for (const [campo, peso] of Object.entries(HABITOS)) {
    if (h[campo] === true) {
      habitos += peso
      fatores.push(ROTULOS[campo])
    }
  }

  const alcool = typeof h.alcool === "string" ? h.alcool : ""
  const pesoAlcool = PESO_ALCOOL[alcool] ?? 0
  if (pesoAlcool) {
    habitos += pesoAlcool
    fatores.push(ROTULOS_ALCOOL[alcool])
  }

  return [pontos + Math.min(habitos, TETO_HABITOS), fatores]
}

function contarPeso2(historico: HistoricoInput): number {
  let count = 0
  for (const [campo, peso] of Object.entries(PESOS)) {
    if (peso >= 2 && historico[campo] === true) count += 1
  }
  return count
}

export function piso(pontos: number, historico?: HistoricoInput | null): "alto" | "moderado" | null {
  const h = historico ?? {}
  if (h.pes_avc_ait === true || pontos >= 12) return "alto"
  if (h.pes_fibrilacao_atrial === true || contarPeso2(h) >= 2 || pontos >= 7) return "moderado"
  return null
}

