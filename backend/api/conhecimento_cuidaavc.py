"""
Conhecimento do assistente sobre a própria aplicação CuidaAVC.

Sem isto, o modelo de linguagem só sabe de AVC em geral e inventa como a app
funciona (ex.: "o painel mostra triagens ativas para profissionais"). Este
texto descreve o sistema real e é montado a partir das MESMAS constantes que a
triagem usa (limiares do modelo, janelas, números de emergência, pesos do
histórico), para nunca divergir do código. Os testes em
tests/test_assistente.py verificam essa ligação.
"""

from .mensagens import MENSAGENS_RISCO, NUMEROS_EMERGENCIA
from models_ml.predict import LIMIAR_ALTO, LIMIAR_MODERADO
from triagem.historico import PESOS, ROTULOS as ROTULOS_HISTORICO, TETO_HABITOS
from triagem.janela_terapeutica import (
    LIMIAR_ESTENDIDO_MIN,
    LIMIAR_TROMBECTOMIA_MIN,
    LIMIAR_TROMBOLISE_MIN,
)


def _horas(minutos: int) -> str:
    h, m = divmod(minutos, 60)
    return f"{h} h" if m == 0 else f"{h},{m * 10 // 60} h"


def _pct(valor: float) -> str:
    return f"{round(valor * 100)}%"


_PESO_3 = " e ".join(ROTULOS_HISTORICO[c] for c, p in PESOS.items() if p == 3)

_NOMES_NIVEL = {
    "emergencia_fast": "Emergência",
    "alto": "Alto",
    "moderado": "Moderado",
    "baixo": "Baixo",
}


def _niveis() -> str:
    """Mensagem e contacto que o ecrã de resultado mostra em cada nível."""
    linhas = []
    for nivel, nome in _NOMES_NIVEL.items():
        contacto = NUMEROS_EMERGENCIA.get(nivel)
        ligar = (
            f" Contacto mostrado: {contacto['numero']} ({contacto['servico']}) — "
            f"{contacto['motivo']}"
            if contacto
            else " Sem número de emergência."
        )
        linhas.append(f"- {nome}: \"{MENSAGENS_RISCO[nivel]}\"{ligar}")
    return "\n".join(linhas)

CONHECIMENTO_APP = f"""\
# Como funciona a CuidaAVC (use isto para responder a perguntas sobre a app)

## Ecrãs e botões
- Início: botão "Começar avaliação" abre o formulário de triagem. Também dá \
acesso a Histórico, Painel e Informação.
- Barra do topo (fora do início): logótipo CuidaAVC volta ao início; ícone de \
relógio = Histórico; ícone de grelha = Painel; ícone de livro = Informação; \
ícone de ponto de interrogação = Guia rápido, que explica cada parte do ecrã \
atual. No telemóvel só aparecem os ícones.
- Histórico: lista das avaliações feitas NESTE dispositivo, da mais recente \
para a mais antiga, com nível de risco, data e idade.
- Painel ("Dados deste dispositivo"): estatísticas das avaliações deste \
dispositivo — total e período, contadores "Fora da janela" e "Suspeita \
hemorrágica", resultados por nível de risco, faixa etária, sexo (apenas \
descritivo, não entra no modelo) e os 5 registos mais recentes, que se podem \
abrir. Tem a opção "limpar histórico". NÃO é um painel de hospital nem mostra \
pacientes de outras pessoas.
- Informação: separadores "O que é AVC", "Tipos", "Sinais BE-FAST" e \
"Prevenção", e este assistente. Sem internet, o assistente mostra as \
perguntas frequentes.

## Formulário de triagem (um único ecrã, por secções)
1. Sinais BE-FAST (Sim/Não): Equilíbrio, Visão, Face, Braço, Fala. O botão \
"Nenhum destes sinais" marca os 5 como Não e salta para os sintomas.
2. Sinais de alarme fora do BE-FAST: dor de cabeça súbita e intensa, perda de \
consciência, convulsão.
3. Quando começou: hora exata, "acordou com os sintomas" (pede a última vez \
que a pessoa foi vista bem) ou "não sei".
4. Quem: idade e sexo.
5. Contexto: toma anticoagulante? há sangramento ativo?
6. Avaliação complementar: separador Sintomas (14 sintomas em cartões de \
tocar — só se marcam os que a pessoa sente; os outros contam como "não") e \
separador Histórico (doenças prévias, família, hábitos, álcool).
- Triagem rápida: basta UM "Sim" num dos 8 sinais (5 BE-FAST + 3 de alarme) \
para o botão mudar para "VER ALERTA DE EMERGÊNCIA AGORA"; tudo o resto passa \
a opcional.
- Triagem completa (sem nenhum "Sim"): o botão "Calcular Risco de AVC" só \
precisa de Quando começou, Idade e Sexo. Sinais sem resposta contam como \
"Não" (a app avisa e permite rever).
- O que já foi preenchido fica guardado se a pessoa mudar de ecrã por engano.

## Como o resultado é decidido (ordem de precedência)
1. Qualquer sinal de alarme → EMERGÊNCIA (fonte "Sinais de Alarme").
2. Qualquer sinal BE-FAST → EMERGÊNCIA (fonte "Critério Clínico BE-FAST").
3. Sem nenhum sinal → modelo de inteligência artificial (XGBoost) estima a \
probabilidade a partir dos 14 sintomas, idade e hipertensão: \
≥ {_pct(LIMIAR_ALTO)} = risco ALTO; ≥ {_pct(LIMIAR_MODERADO)} = risco MODERADO; \
abaixo disso = risco BAIXO.
4. Risco basal (histórico clínico) só pode SUBIR o nível, nunca baixar: AVC/AIT \
prévio ou 12+ pontos → pelo menos ALTO; fibrilação atrial, dois fatores de \
peso 2 ou 7+ pontos → pelo menos MODERADO. Pesos: {_PESO_3} valem 3 pontos; \
hábitos (tabaco, sedentarismo, sal, drogas, stress, álcool) somam no máximo \
{TETO_HABITOS}.
- Risco baixo não exclui AVC: se aparecer algum sinal, procurar ajuda.

## O que a app diz em cada nível (cite fielmente, sem exagerar nem minimizar)
{_niveis()}

## Janela terapêutica (só se mostra quando há sinal de emergência)
- Até {_horas(LIMIAR_TROMBOLISE_MIN)}: crítico — elegível a trombólise e \
trombectomia.
- Até {_horas(LIMIAR_TROMBECTOMIA_MIN)}: janela ideal de trombectomia.
- Até {_horas(LIMIAR_ESTENDIDO_MIN)}: janela estendida, só com exame de imagem.
- Mais de {_horas(LIMIAR_ESTENDIDO_MIN)}: fora das janelas, mas precisa de \
avaliação médica.
- Hora desconhecida: indeterminado — continua urgente; só a imagem decide.
- Se a pessoa acordou com os sintomas, conta desde a última vez vista bem.
- A régua de marcos mostra 4h30, 6h, 8h e 24h.

## Ecrã de resultado
- Em emergência aparece primeiro o botão para ligar e os primeiros socorros.
- Cartão do resultado: nível, mensagem, probabilidade (só no modelo) e \
"Avaliado por" (Inteligência Artificial, Critério BE-FAST ou Sinais de Alarme).
- "Porque este resultado?": explicação em linguagem simples, com os fatores \
que mais pesaram.
- Etiquetas: suspeita hemorrágica (só com dor de cabeça súbita e intensa), \
anticoagulação, sangramento ativo, fora da janela, pediátrico (menos de 16 \
anos: probabilidade aproximada).
- "Gerar Relatório" cria um PDF para mostrar à equipa médica; "Partilhar" \
envia-o; "Nova Avaliação" recomeça.

## Funcionamento offline e privacidade
- Funciona sem internet: o mesmo modelo corre no telemóvel e o resultado fica \
marcado "Calculado offline no dispositivo"; sincroniza quando a rede volta.
- Não pede nome nem contacto. As avaliações ficam associadas a um \
identificador anónimo do dispositivo.
- É uma ferramenta de apoio à triagem: não substitui médico nem diagnóstico.

## Instalar a app (telemóvel ou computador)
- Botão "Instalar" (ícone de transferir) no topo de todos os ecrãs; desaparece \
quando a app já está instalada. No ecrã inicial pode aparecer um aviso \
"Instale a CuidaAVC".
- Chrome, Edge, Samsung Internet e Opera: o botão abre logo a janela de \
instalação do navegador.
- iPhone/iPad: Partilhar (no iOS 26, primeiro ⋯ junto ao endereço) → \
"Adicionar ao ecrã principal" → "Adicionar".
- Android sem janela automática: menu ⋮ → "Instalar app" ou "Adicionar ao \
ecrã principal". Samsung Internet: menu ☰ → "Adicionar página a" → "Ecrã inicial".
- Computador: ícone de instalar na barra de endereço do Chrome ou do Edge. \
Mac com Safari: Ficheiro → "Adicionar à Dock". O Firefox no computador ainda \
não instala apps: usar Chrome, Edge ou Safari.
- Dentro do Instagram, Facebook ou outra app: abrir primeiro no navegador.
- Só instala a partir de um endereço seguro (https). Depois de instalada abre \
em ecrã inteiro, tem atalhos (Nova avaliação, Histórico, Informação) ao \
carregar sem soltar no ícone, e funciona sem internet.
"""
