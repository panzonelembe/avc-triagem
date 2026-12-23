/**
 * Previsão de risco de AVC 100% local (sem servidor) - corre inteiramente
 * no browser/telemóvel, usando o modelo XGBoost exportado via m2cgen.
 */

import {
  type AlertSource,
  type AssessmentResult,
  type CampoSintoma,
  CAMPOS_BEFAST,
  type Payload,
  type RiskLevel,
} from "./avc"
import {
  ajustarMensagem,
  aplicarPiso,
  avisoPediatrico,
  avisoTerapeutico,
  montarTags,
} from "./conduta"
import { piso, pontuar } from "./historico"
import { classificar } from "./janela-terapeutica"
import { DISCLAIMER_PADRAO, obterMensagem, obterNumeroEmergencia } from "./mensagens"
import { narrativa } from "./narrativa"
import { alarmePositivo, notaHemorragica, sinaisPresentes } from "./sinais-alarme"
import { score as scoreModeloXGBoost } from "./stroke-model-export-f32"

// ---- Valores reais extraídos de modelo_final.pkl (exportar_modelo_js.py) ----
const MEDIA_IDADE = 50.03900426351258;
const DESVIO_IDADE = 21.019447081291176;
// ------------------------------------------------------------------

// Ordem EXACTA que o modelo espera (confirmar com o output do script -
// deve começar por "age" e seguir com os 15 sintomas na ordem original)
const ORDEM_COLUNAS = [
  "age",
  "chest_pain",
  "shortness_of_breath",
  "irregular_heartbeat",
  "fatigue_weakness",
  "dizziness",
  "swelling_edema",
  "pain_neck_jaw_shoulder_back",
  "excessive_sweating",
  "persistent_cough",
  "nausea_vomiting",
  "high_blood_pressure",
  "chest_discomfort_activity",
  "cold_hands_feet",
  "snoring_sleep_apnea",
  "anxiety_feeling_of_doom",
] as const;

const INDICE_HBP = ORDEM_COLUNAS.indexOf("high_blood_pressure")

// Limiares - IDÊNTICOS aos usados no backend (predict.py) - se um dia
// mudares um, muda o outro também, para online/offline nunca divergirem.
const LIMIAR_ALTO = 0.9
const LIMIAR_MODERADO = 0.1

const ROTULOS_BEFAST: Record<(typeof CAMPOS_BEFAST)[number], string> = {
  equilibrio_alterado: "Equilíbrio alterado (Balance)",
  visao_alterada: "Visão alterada (Eyes)",
  face_caida: "Rosto caído/assimétrico (Face)",
  braco_fraco: "Braço fraco (Arm)",
  fala_alterada: "Fala alterada (Speech)",
}

function rotulosBefastPresentes(payload: Payload): string[] {
  return CAMPOS_BEFAST.filter((c) => payload.befast[c] === true).map((c) => ROTULOS_BEFAST[c])
}

export async function preverLocal(payload: Payload): Promise<AssessmentResult> {
  const alarme = alarmePositivo(payload)
  const befast = CAMPOS_BEFAST.some((c) => payload.befast[c] === true)

  let resultado: RiskLevel
  let probabilidade: number | null
  let fonte: AlertSource
  let fatores: string[]

  if (alarme || befast) {
    resultado = "emergencia_fast"
    probabilidade = null
    fonte = alarme ? "regra_alarme" : "regra_fast"
    fatores = alarme ? sinaisPresentes(payload) : rotulosBefastPresentes(payload)
  } else {
    // Triagem completa: a API exige idade (400 sem ela); aqui o mesmo.
    const age = payload.age
    if (age === null || age === undefined) {
      throw new Error("Idade obrigatória na triagem completa.")
    }
    const hbp = payload.historico?.pes_hta === true
    const vetor = ORDEM_COLUNAS.map((col, idx) => {
      if (idx === 0) return Math.fround((age - MEDIA_IDADE) / DESVIO_IDADE)
      if (idx === INDICE_HBP) return Math.fround(hbp ? 1 : 0)
      return Math.fround(payload.sintomas?.[col as CampoSintoma] ? 1 : 0)
    })
    const p = Number(scoreModeloXGBoost(vetor)[1].toFixed(4))
    probabilidade = p
    resultado = p >= LIMIAR_ALTO ? "alto" : p >= LIMIAR_MODERADO ? "moderado" : "baixo"
    fonte = "modelo_ml"
    fatores = []
  }

  const [pontos, basalFatores] = pontuar(payload.historico ?? null)
  const pisoCalc = piso(pontos, payload.historico ?? null)
  resultado = aplicarPiso(resultado, pisoCalc)
  // Hora não informada (emergência rápida) = início desconhecido, como na API.
  const tempo = payload.tempo_inicio ?? { tipo: "desconhecido" as const, inicio_iso: null, ultima_vez_visto_bem_iso: null }
  const janela = classificar(tempo.tipo, tempo.inicio_iso, tempo.ultima_vez_visto_bem_iso)
  const age = payload.age ?? null
  const narrativaTxt = narrativa(fonte, resultado, fatores, null, probabilidade, janela, basalFatores, pontos)

  return {
    id: null,
    resultado_risco: resultado,
    probabilidade,
    fonte_alerta: fonte,
    mensagem: ajustarMensagem(obterMensagem(resultado), janela.estado),
    disclaimer: DISCLAIMER_PADRAO,
    fatores_contribuintes: fatores,
    sintomas_adicionais: [],
    explicacao_narrativa: narrativaTxt,
    emergencia_contacto: obterNumeroEmergencia(resultado),
    janela_terapeutica: janela,
    risco_basal: { pontos, fatores: basalFatores, piso_aplicado: pisoCalc },
    sinais_alarme: { positivo: alarme, presentes: sinaisPresentes(payload), nota: notaHemorragica(payload) },
    tags: montarTags(
      payload.cefaleia_subita_intensa === true,
      payload.anticoagulante === true,
      payload.sangramento_ativo === true,
      janela.estado,
      age,
    ),
    aviso_terapeutico: avisoTerapeutico(payload.anticoagulante === true, payload.sangramento_ativo === true),
    aviso_pediatrico: avisoPediatrico(age),
    calculado_offline: true,
  }
}
