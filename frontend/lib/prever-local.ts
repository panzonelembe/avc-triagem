/**
 * Previsão de risco de AVC 100% local (sem servidor) - corre inteiramente
 * no browser/telemóvel, usando o modelo XGBoost exportado via m2cgen.
 */

import { score as scoreModeloXGBoost } from "./stroke-model-export-f32";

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

// Limiares - IDÊNTICOS aos usados no backend (predict.py) - se um dia
// mudares um, muda o outro também, para online/offline nunca divergirem.
const LIMIAR_ALTO = 0.9;
const LIMIAR_MODERADO = 0.1;

// Mensagens - cópia das mesmas do backend (api/mensagens.py) - mantidas
// sincronizadas manualmente, já que aqui correm sem rede.
const MENSAGENS_RISCO: Record<string, string> = {
  emergencia_fast:
    "Sinais compatíveis com AVC detectados (critério BE-FAST positivo). " +
    "Procure atendimento médico de EMERGÊNCIA imediatamente — ligue para " +
    "os serviços de emergência ou dirija-se à unidade hospitalar mais " +
    "próxima. Cada minuto conta.",
  alto:
    "Risco elevado de AVC identificado pelo sistema. Recomenda-se procurar " +
    "avaliação médica com urgência, mesmo que os sintomas pareçam leves.",
  moderado:
    "Risco moderado identificado. Recomenda-se agendar consulta médica nos " +
    "próximos dias e continuar a observar a evolução dos sintomas.",
  baixo:
    "Risco baixo no momento desta avaliação. Continue a monitorizar sintomas " +
    "e a manter hábitos saudáveis: pratique exercício regular, evite " +
    "tabaco e excesso de sal, e controle a pressão arterial e o açúcar " +
    "no sangue.",
};

const NUMEROS_EMERGENCIA: Record<
  string,
  { numero: string; servico: string; motivo: string; prioridade: string }
> = {
  emergencia_fast: {
    numero: "111",
    servico: "CISP",
    motivo: "Resposta mais rápida - situação de emergência extrema.",
    prioridade: "critica",
  },
  alto: {
    numero: "112",
    servico: "INEMA",
    motivo: "Situação a tender para emergência - contacto recomendado.",
    prioridade: "alta",
  },
  moderado: {
    numero: "112",
    servico: "INEMA",
    motivo: "Situação a tender para emergência - contacto recomendado.",
    prioridade: "media",
  },
};

const DISCLAIMER =
  "Esta é uma ferramenta de apoio à triagem inicial e não substitui " +
  "avaliação, diagnóstico ou tratamento por um médico ou neurologista.";

const FEATURE_LABELS: Record<string, string> = {
  age: "Idade",
  chest_pain: "Dor no peito",
  shortness_of_breath: "Falta de ar",
  irregular_heartbeat: "Batimento cardíaco irregular",
  fatigue_weakness: "Fadiga e fraqueza",
  dizziness: "Tontura",
  swelling_edema: "Inchaço (edema)",
  pain_neck_jaw_shoulder_back: "Dor no pescoço/mandíbula/ombro/costas",
  excessive_sweating: "Sudorese excessiva",
  persistent_cough: "Tosse persistente",
  nausea_vomiting: "Náusea/vómito",
  high_blood_pressure: "Pressão arterial elevada",
  chest_discomfort_activity: "Desconforto no peito durante actividade",
  cold_hands_feet: "Mãos/pés frios",
  snoring_sleep_apnea: "Ronco/apneia do sono",
  anxiety_feeling_of_doom: "Ansiedade/sensação de perigo iminente",
};

const SINAIS_BEFAST: Record<string, string> = {
  equilibrio_alterado: "Equilíbrio alterado (Balance)",
  visao_alterada: "Visão alterada (Eyes)",
  face_caida: "Rosto caído/assimétrico (Face)",
  braco_fraco: "Braço fraco (Arm)",
  fala_alterada: "Fala alterada (Speech)",
};

// Tipo de entrada - mesmo shape que já usas no payload do /api/avaliar
export interface DadosAvaliacao {
  face_caida: boolean;
  braco_fraco: boolean;
  fala_alterada: boolean;
  equilibrio_alterado: boolean;
  visao_alterada: boolean;
  tempo_inicio_sintomas: string;
  sexo: string;
  age: number;
  chest_pain: boolean;
  shortness_of_breath: boolean;
  irregular_heartbeat: boolean;
  fatigue_weakness: boolean;
  dizziness: boolean;
  swelling_edema: boolean;
  pain_neck_jaw_shoulder_back: boolean;
  excessive_sweating: boolean;
  persistent_cough: boolean;
  nausea_vomiting: boolean;
  high_blood_pressure: boolean;
  chest_discomfort_activity: boolean;
  cold_hands_feet: boolean;
  snoring_sleep_apnea: boolean;
  anxiety_feeling_of_doom: boolean;
}

function classificarRisco(probabilidade: number): string {
  if (probabilidade >= LIMIAR_ALTO) return "alto";
  if (probabilidade >= LIMIAR_MODERADO) return "moderado";
  return "baixo";
}

function sintomasSecundariosPresentes(dados: DadosAvaliacao): string[] {
  return Object.entries(FEATURE_LABELS)
    .filter(([campo]) => campo !== "age" && (dados as any)[campo])
    .map(([, label]) => label);
}

function explicarBefast(dados: DadosAvaliacao): string[] {
  return Object.entries(SINAIS_BEFAST)
    .filter(([campo]) => (dados as any)[campo])
    .map(([, label]) => label);
}

function gerarNarrativaLocal(
  resultadoRisco: string,
  fatoresCriticos: string[],
  sintomasAdicionais: string[]
): string {
  if (resultadoRisco === "emergencia_fast") {
    let texto = `Este resultado foi classificado como EMERGÊNCIA porque foram identificados os seguintes sinais de alerta (critério BE-FAST): ${fatoresCriticos.join(", ")}.`;
    if (sintomasAdicionais.length > 0) {
      texto += ` Foram também reportados os seguintes sintomas adicionais: ${sintomasAdicionais.join(", ")}.`;
    }
    return texto;
  }
  if (sintomasAdicionais.length === 0) {
    return "Não foram identificados sinais de emergência nem sintomas significativos nesta avaliação.";
  }
  return `Este resultado foi calculado localmente (modo offline), com base na combinação dos sintomas reportados: ${sintomasAdicionais.join(", ")}.`;
}

export interface ResultadoAvaliacao {
  resultado_risco: string;
  probabilidade: number | null;
  fonte_alerta: string;
  mensagem: string;
  disclaimer: string;
  fatores_contribuintes: string[];
  sintomas_adicionais: string[];
  explicacao_narrativa: string;
  emergencia_contacto: {
    numero: string;
    servico: string;
    motivo: string;
    prioridade: string;
  } | null;
  calculado_offline: boolean; // true = sem servidor, útil para mostrares um badge "Modo offline" na UI
}

/**
 * Ponto de entrada principal - calcula o risco inteiramente no
 * dispositivo, sem nenhuma chamada de rede.
 */
export function preverRiscoLocal(dados: DadosAvaliacao): ResultadoAvaliacao {
  const befastPositivo =
    dados.face_caida ||
    dados.braco_fraco ||
    dados.fala_alterada ||
    dados.equilibrio_alterado ||
    dados.visao_alterada;

  const sintomasExtra = sintomasSecundariosPresentes(dados);

  let resultadoRisco: string;
  let probabilidade: number | null;
  let fonteAlerta: string;
  let fatoresContribuintes: string[];

  if (befastPositivo) {
    resultadoRisco = "emergencia_fast";
    probabilidade = null;
    fonteAlerta = "regra_fast";
    fatoresContribuintes = explicarBefast(dados);
  } else {
    const idadeNormalizada = (dados.age - MEDIA_IDADE) / DESVIO_IDADE;
    const entrada = ORDEM_COLUNAS.map((coluna) =>
      coluna === "age" ? idadeNormalizada : ((dados as any)[coluna] ? 1 : 0)
    );

    const scores = scoreModeloXGBoost(entrada);
    // m2cgen para classificação binária devolve tipicamente
    // [prob_classe_0, prob_classe_1] - a classe 1 é "em risco"
    probabilidade = scores[1];
    resultadoRisco = classificarRisco(probabilidade);
    fonteAlerta = "modelo_ml";
    fatoresContribuintes = []; // explicabilidade SHAP não está disponível offline (simplificação assumida)
  }

  const narrativa = gerarNarrativaLocal(
    resultadoRisco,
    fatoresContribuintes,
    sintomasExtra
  );

  return {
    resultado_risco: resultadoRisco,
    probabilidade,
    fonte_alerta: fonteAlerta,
    mensagem: MENSAGENS_RISCO[resultadoRisco] ?? "",
    disclaimer: DISCLAIMER,
    fatores_contribuintes: fatoresContribuintes,
    sintomas_adicionais: sintomasExtra,
    explicacao_narrativa: narrativa,
    emergencia_contacto: NUMEROS_EMERGENCIA[resultadoRisco] ?? null,
    calculado_offline: true,
  };
}
