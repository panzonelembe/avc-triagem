export type InfoTab = "o_que_e" | "tipos" | "sinais" | "prevencao"

export interface InfoTabDef {
  id: InfoTab
  label: string
}

export const INFO_TABS: InfoTabDef[] = [
  { id: "o_que_e", label: "O que é AVC" },
  { id: "tipos", label: "Tipos" },
  { id: "sinais", label: "Sinais BE-FAST" },
  { id: "prevencao", label: "Prevenção" },
]

export interface InfoParagraph {
  heading?: string
  text: string
}

export const INFO_CONTENT: Record<InfoTab, InfoParagraph[]> = {
  o_que_e: [
    {
      text: "Um Acidente Vascular Cerebral (AVC) acontece quando o fluxo de sangue para uma parte do cérebro é interrompido ou reduzido, impedindo que o tecido cerebral receba oxigénio e nutrientes. Em poucos minutos, as células do cérebro começam a morrer.",
    },
    {
      heading: "Porque é uma emergência",
      text: "O AVC é uma emergência médica. Quanto mais rápido a pessoa receber tratamento, menor é o risco de danos permanentes, incapacidade ou morte. Existe uma janela de tempo crítica — frequentemente nas primeiras horas — em que os tratamentos são mais eficazes. Por isso, reconhecer os sinais e ligar imediatamente para a emergência pode salvar vidas.",
    },
    {
      heading: "O que pode causar",
      text: "O AVC pode resultar de um coágulo que bloqueia um vaso sanguíneo ou da rutura de um vaso dentro do cérebro. Fatores como pressão arterial elevada, diabetes, colesterol alto, tabagismo e problemas cardíacos aumentam o risco.",
    },
  ],
  tipos: [
    {
      heading: "AVC isquémico",
      text: "É o tipo mais comum, responsável pela maioria dos casos. Ocorre quando um coágulo bloqueia uma artéria que leva sangue ao cérebro. O coágulo pode formar-se no próprio vaso ou viajar a partir de outra parte do corpo, como o coração.",
    },
    {
      heading: "AVC hemorrágico",
      text: "Ocorre quando um vaso sanguíneo no cérebro rebenta e provoca uma hemorragia. É frequentemente associado a pressão arterial muito elevada ou a fragilidades nos vasos. Costuma ser mais grave e exige atenção médica imediata.",
    },
    {
      heading: "Acidente Isquémico Transitório (AIT)",
      text: "Por vezes chamado de \"mini-AVC\", é uma interrupção temporária do fluxo sanguíneo cujos sintomas desaparecem em minutos ou horas. Embora passe, é um aviso sério: indica um risco elevado de vir a sofrer um AVC completo e deve ser sempre avaliado por um médico.",
    },
  ],
  sinais: [
    {
      text: "BE-FAST é um método simples para reconhecer rapidamente um possível AVC. Cada letra corresponde a um sinal a observar. Se notar qualquer um deles, aja de imediato.",
    },
    {
      heading: "B — Balance (Equilíbrio)",
      text: "Perda súbita de equilíbrio, tonturas ou dificuldade em andar sem explicação.",
    },
    {
      heading: "E — Eyes (Visão)",
      text: "Perda de visão súbita, visão turva ou dupla, num ou nos dois olhos.",
    },
    {
      heading: "F — Face (Rosto)",
      text: "O rosto fica caído ou assimétrico de um lado. Peça à pessoa para sorrir e observe se um dos lados não se mexe.",
    },
    {
      heading: "A — Arms (Braços)",
      text: "Fraqueza ou dormência num braço. Peça para levantar os dois braços e veja se um deles cai.",
    },
    {
      heading: "S — Speech (Fala)",
      text: "Fala enrolada, confusa ou difícil de compreender. Peça para repetir uma frase simples.",
    },
    {
      heading: "T — Time (Tempo)",
      text: "Se reconhecer qualquer destes sinais, ligue imediatamente para a emergência. Anote a hora em que os sintomas começaram — essa informação é essencial para o tratamento.",
    },
  ],
  prevencao: [
    {
      text: "Grande parte dos AVC pode ser prevenida com hábitos de vida saudáveis e controlo dos fatores de risco. Pequenas mudanças fazem uma grande diferença ao longo do tempo.",
    },
    {
      heading: "Controle a pressão arterial",
      text: "A pressão arterial elevada é o principal fator de risco. Meça-a regularmente e siga as indicações do seu médico para a manter controlada.",
    },
    {
      heading: "Cuide do coração e do metabolismo",
      text: "Mantenha o colesterol e a glicemia dentro dos valores recomendados, e trate arritmias como a fibrilhação auricular, que aumentam o risco de coágulos.",
    },
    {
      heading: "Adote hábitos saudáveis",
      text: "Não fume, modere o consumo de álcool, pratique atividade física regular, mantenha um peso saudável e siga uma alimentação rica em fruta, vegetais e pouco sal.",
    },
    {
      heading: "Faça vigilância médica",
      text: "Consultas regulares ajudam a detetar e controlar fatores de risco antes que se tornem perigosos, especialmente se tiver histórico familiar de AVC.",
    },
  ],
}

export interface FaqPair {
  pergunta: string
  resposta: string
}

export const FAQ: FaqPair[] = [
  {
    pergunta: "Como instalo a CuidaAVC no telemóvel ou no computador?",
    resposta:
      "Toque em «Instalar» no topo da app: onde o navegador permite (Chrome, Edge, Samsung Internet), abre logo a janela de instalação; nos outros mostra os passos certos. No iPhone e iPad: Partilhar → «Adicionar ao ecrã principal». No Mac com Safari: Ficheiro → «Adicionar à Dock». Depois de instalada, abre como uma app e funciona sem internet.",
  },
  {
    pergunta: "O que é um AVC?",
    resposta:
      "Um AVC (Acidente Vascular Cerebral) acontece quando o sangue deixa de chegar corretamente a uma parte do cérebro, por bloqueio ou hemorragia. Sem oxigénio, as células cerebrais começam a morrer em minutos, por isso é uma emergência médica.",
  },
  {
    pergunta: "Qual a diferença entre AVC isquémico e hemorrágico?",
    resposta:
      "O AVC isquémico é causado por um coágulo que bloqueia um vaso sanguíneo e é o tipo mais comum. O AVC hemorrágico ocorre quando um vaso rebenta e sangra dentro do cérebro; costuma ser mais grave e está muitas vezes ligado a pressão arterial muito elevada.",
  },
  {
    pergunta: "Quais são os sinais BE-FAST?",
    resposta:
      "B de Equilíbrio (perda súbita de equilíbrio), E de Visão (perda ou alteração súbita da visão), F de Rosto (rosto caído de um lado), A de Braços (fraqueza num braço), S de Fala (fala enrolada) e T de Tempo (ligar já para a emergência e registar a hora de início).",
  },
  {
    pergunta: "Quais são os principais fatores de risco?",
    resposta:
      "Pressão arterial elevada, diabetes, colesterol alto, tabagismo, consumo excessivo de álcool, sedentarismo, obesidade, arritmias cardíacas como a fibrilhação auricular e histórico familiar de AVC.",
  },
  {
    pergunta: "Como posso prevenir um AVC?",
    resposta:
      "Controle a pressão arterial, o colesterol e a glicemia, não fume, modere o álcool, faça exercício regular, mantenha um peso saudável, coma bem (pouco sal) e faça vigilância médica regular.",
  },
  {
    pergunta: "O que devo fazer numa emergência de AVC?",
    resposta:
      "Ligue imediatamente para o número de emergência. Anote a hora em que os sintomas começaram, mantenha a pessoa calma e deitada de lado, não lhe dê comida nem bebida e não espere para ver se os sintomas passam.",
  },
  {
    pergunta: "É possível recuperar de um AVC?",
    resposta:
      "Sim. Muitas pessoas recuperam, sobretudo quando o tratamento é rápido. A reabilitação com fisioterapia, terapia da fala e apoio psicológico ajuda a recuperar funções. Quanto mais cedo o tratamento, melhores as hipóteses de recuperação.",
  },
  {
    pergunta: "Quem tem maior risco de AVC?",
    resposta:
      "O risco aumenta com a idade, mas o AVC pode ocorrer em qualquer idade. Têm maior risco pessoas com pressão arterial alta, diabetes, doenças cardíacas, fumadores, e quem já teve um AVC ou um mini-AVC (AIT).",
  },
]
