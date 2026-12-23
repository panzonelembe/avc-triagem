import type { Screen } from "@/lib/avc"

/**
 * Guia rápido: uma explicação curta de cada parte do ecrã atual.
 *
 * Cada passo aponta para um elemento marcado com `data-guia="<alvo>"`. Passos
 * cujo elemento não está visível naquele momento (ex.: o banner de ligação num
 * resultado de risco baixo) são saltados automaticamente. Um passo sem alvo
 * aparece como cartão centrado (introdução).
 */
export interface PassoGuia {
  alvo?: string
  titulo: string
  texto: string
}

const GUIA_TOPO: PassoGuia[] = [
  { alvo: "topo-logo", titulo: "Voltar ao início", texto: "Toque no logótipo CuidaAVC para regressar ao ecrã inicial." },
  { alvo: "topo-historico", titulo: "Ícone do relógio: Histórico", texto: "Abre a lista das avaliações feitas neste telemóvel." },
  { alvo: "topo-painel", titulo: "Ícone da grelha: Painel", texto: "Mostra estatísticas das avaliações deste dispositivo." },
  { alvo: "topo-informacao", titulo: "Ícone do livro: Informação", texto: "Temas sobre AVC e um assistente para tirar dúvidas." },
  { alvo: "topo-instalar", titulo: "Instalar a app", texto: "Põe a CuidaAVC no ecrã principal do telemóvel ou no computador. Abre como uma app e funciona sem internet." },
  { alvo: "topo-guia", titulo: "Guia rápido", texto: "Toque neste ícone em qualquer ecrã para rever esta explicação." },
]

const GUIA_ECRA: Record<Screen, PassoGuia[]> = {
  welcome: [
    {
      titulo: "Guia rápido",
      texto: "Em poucos segundos mostro para que serve cada parte deste ecrã. Pode pausar, recuar ou fechar quando quiser.",
    },
    {
      alvo: "inicio-comecar",
      titulo: "Começar avaliação",
      texto: "Abre a triagem de AVC. Leva menos de 2 minutos; numa emergência basta marcar um sinal.",
    },
    {
      alvo: "inicio-atalhos",
      titulo: "Atalhos",
      texto: "Histórico e Painel mostram as avaliações deste telemóvel. Informação ensina sobre AVC e tem um assistente.",
    },
    {
      alvo: "inicio-garantias",
      titulo: "Rápido e confidencial",
      texto: "Não pede nome nem contacto. A triagem funciona mesmo sem internet.",
    },
    { alvo: "topo-instalar", titulo: "Instalar a app", texto: "Põe a CuidaAVC no ecrã principal do telemóvel ou no computador. Abre como uma app e funciona sem internet." },
    { alvo: "topo-guia", titulo: "Guia rápido", texto: "Toque neste ícone em qualquer ecrã para rever esta explicação." },
  ],
  wizard: [
    {
      titulo: "Formulário de triagem",
      texto: "Um só ecrã, de cima para baixo. Numa emergência, responda primeiro aos sinais.",
    },
    {
      alvo: "form-befast",
      titulo: "1. Sinais BE-FAST",
      texto: "Equilíbrio, Visão, Face, Braço e Fala. Um único «Sim» já indica emergência.",
    },
    {
      alvo: "form-nenhum",
      titulo: "Nenhum destes sinais",
      texto: "Se a pessoa não tem nenhum dos 5 sinais, toque aqui: marca todos como «Não» e avança.",
    },
    {
      alvo: "form-alarme",
      titulo: "2. Sinais de alarme",
      texto: "Dor de cabeça súbita e intensa, perda de consciência ou convulsão. Também são emergência.",
    },
    {
      alvo: "form-tempo",
      titulo: "3. Quando começou",
      texto: "A hora de início define a janela de tratamento. Se acordou assim, indique a última vez que estava bem.",
    },
    { alvo: "form-quem", titulo: "4. Quem", texto: "Idade e sexo. A idade entra no cálculo do risco." },
    {
      alvo: "form-contexto",
      titulo: "5. Contexto",
      texto: "Anticoagulantes e sangramento ativo mudam o tratamento que a equipa médica pode dar.",
    },
    {
      alvo: "form-complementar",
      titulo: "6. Avaliação complementar",
      texto: "Toque só nos sintomas que a pessoa sente agora. O separador Histórico regista doenças e hábitos.",
    },
    {
      alvo: "form-enviar",
      titulo: "Ver o resultado",
      texto: "Vermelho: há sinal de emergência e mostra já o que fazer. Verde: calcula o risco de AVC.",
    },
  ],
  loading: [],
  result: [
    {
      titulo: "O resultado",
      texto: "Veja o que cada parte significa. Numa emergência, ligue primeiro e leia depois.",
    },
    {
      alvo: "res-ligar",
      titulo: "Ligar agora",
      texto: "Liga diretamente para o número de emergência indicado para este nível de risco.",
    },
    {
      alvo: "res-primeiros-socorros",
      titulo: "Primeiros socorros",
      texto: "O que fazer, passo a passo, enquanto espera pelo socorro.",
    },
    {
      alvo: "res-janela",
      titulo: "Hora de início",
      texto: "Quanto tempo passou desde o início dos sintomas e que tratamentos ainda são possíveis.",
    },
    {
      alvo: "res-regua",
      titulo: "Régua de marcos",
      texto: "Os limites de 4h30, 6h, 8h e 24h, e quanto falta para o próximo.",
    },
    {
      alvo: "res-cartao",
      titulo: "Nível de risco",
      texto: "Emergência, Alto, Moderado ou Baixo, com a recomendação. A probabilidade só aparece quando vem do modelo.",
    },
    {
      alvo: "res-fonte",
      titulo: "Avaliado por",
      texto: "Quem decidiu o resultado: sinais de alarme, critério BE-FAST ou o modelo de inteligência artificial.",
    },
    {
      alvo: "res-porque",
      titulo: "Porque este resultado?",
      texto: "Explicação em linguagem simples dos fatores que mais pesaram.",
    },
    { alvo: "res-sinais", titulo: "Sinais identificados", texto: "Os sinais e fatores que levaram a este resultado." },
    {
      alvo: "res-basal",
      titulo: "Risco basal",
      texto: "Pontos do histórico clínico. Podem subir o nível de risco, nunca baixar.",
    },
    {
      alvo: "res-relatorio",
      titulo: "Relatório e partilha",
      texto: "Gera um PDF para mostrar à equipa médica ou enviar a alguém.",
    },
    { alvo: "res-nova", titulo: "Nova avaliação", texto: "Começa uma triagem nova, do zero." },
  ],
  history: [
    {
      titulo: "Histórico",
      texto: "Todas as avaliações feitas neste telemóvel, da mais recente para a mais antiga.",
    },
    {
      alvo: "hist-item",
      titulo: "Uma avaliação",
      texto: "Mostra o nível de risco e a data. Toque para abrir ou fechar os detalhes.",
    },
    {
      alvo: "hist-vazio",
      titulo: "Ainda sem avaliações",
      texto: "Quando fizer a primeira triagem, ela aparece aqui.",
    },
  ],
  dashboard: [
    {
      titulo: "Painel",
      texto: "Resumo das avaliações feitas neste dispositivo. Não mostra dados de outras pessoas.",
    },
    {
      alvo: "painel-resumo",
      titulo: "Total e período",
      texto: "Quantos registos existem e entre que datas. «limpar histórico» apaga-os deste telemóvel.",
    },
    {
      alvo: "painel-contadores",
      titulo: "Contadores",
      texto: "Quantas avaliações ficaram fora da janela de tratamento e quantas tiveram suspeita hemorrágica.",
    },
    {
      alvo: "painel-niveis",
      titulo: "Por nível de risco",
      texto: "Quantas avaliações deram Emergência, Alto, Moderado ou Baixo.",
    },
    { alvo: "painel-idade", titulo: "Faixa etária", texto: "Distribuição por idade. A idade entra no cálculo do modelo." },
    { alvo: "painel-sexo", titulo: "Sexo", texto: "Apenas descritivo: o sexo não entra no cálculo do risco." },
    {
      alvo: "painel-recentes",
      titulo: "Últimos registos",
      texto: "As 5 avaliações mais recentes. Toque numa para rever o resultado completo.",
    },
    {
      alvo: "painel-vazio",
      titulo: "Painel vazio",
      texto: "As estatísticas aparecem depois da primeira triagem feita neste telemóvel.",
    },
  ],
  informacao: [
    { titulo: "Informação", texto: "Aprenda sobre AVC e tire dúvidas com o assistente." },
    {
      alvo: "info-separadores",
      titulo: "Temas",
      texto: "O que é AVC, Tipos, Sinais BE-FAST e Prevenção. Toque num tema para o ler.",
    },
    { alvo: "info-conteudo", titulo: "Conteúdo", texto: "O texto do tema escolhido, em linguagem simples." },
    {
      alvo: "info-assistente",
      titulo: "Assistente",
      texto: "Responde a dúvidas sobre AVC e sobre como usar a app. Precisa de internet.",
    },
    { alvo: "info-sugestoes", titulo: "Perguntas sugeridas", texto: "Toque numa sugestão para perguntar logo." },
    {
      alvo: "info-pergunta",
      titulo: "Escrever uma pergunta",
      texto: "Escreva e toque na seta para enviar. Sem internet, aparecem as perguntas frequentes.",
    },
    { alvo: "info-limite", titulo: "Limite", texto: "Pode fazer até 6 perguntas por minuto." },
  ],
}

/** Passos do ecrã, seguidos da barra do topo (exceto no início, onde ela não tem menu). */
export function passosDoEcra(ecra: Screen): PassoGuia[] {
  const proprios = GUIA_ECRA[ecra] ?? []
  if (ecra === "welcome" || proprios.length === 0) return proprios
  return [...proprios, ...GUIA_TOPO]
}

export function ecraTemGuia(ecra: Screen): boolean {
  return passosDoEcra(ecra).length > 0
}

/** Tempo de leitura de um passo no modo automático (ms). */
export function duracaoPasso(passo: PassoGuia): number {
  const leitura = 2500 + (passo.titulo.length + passo.texto.length) * 35
  return Math.min(8000, Math.max(4000, leitura))
}

const CHAVE_VISTO = "cuidaavc.guia.visto.v1"

export function guiaJaVisto(): boolean {
  if (typeof window === "undefined") return true
  try {
    return window.localStorage.getItem(CHAVE_VISTO) === "1"
  } catch {
    return true
  }
}

export function marcarGuiaVisto(): void {
  try {
    window.localStorage.setItem(CHAVE_VISTO, "1")
  } catch {}
}
