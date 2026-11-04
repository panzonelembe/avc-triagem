# Resultados do Capítulo IV — CuidaAVC

Resultados gerados por execução do script; nenhum valor foi estimado ou preenchido manualmente.

- Dataset: `/home/noelmy/Documentos/avc-triagem/backend/data/stroke_risk_dataset.csv`
- Execução: 2026-11-01 23:49:06 +0100
- Semente de split/SMOTE/amostragem: 42; split estratificado 80/20.
- Python: 3.10.12
- Tamanho treino/teste observado: 56000 / 14000

## Tabelas e figuras

| Ficheiro | Conteúdo |
|---|---|
| `T4.2.csv` | Dimensão e classes por conjunto |
| `T4.3.csv` | Prevalência dos sintomas por classe |
| `F4.1.png` | Distribuição da idade por classe |
| `T4.4.csv` | Métricas do teste ao limiar 0,50 |
| `T4.5.csv` | Matrizes de confusão |
| `F4.2.png` | Curvas ROC e precisão–sensibilidade |
| `T4.6.csv` | Métricas sem cópia exacta no treino |
| `T4.7.csv` | Sensibilidade/especificidade por limiar |
| `T4.8.csv` | Ganho e SHAP médio absoluto |
| `F4.3.png` | Resumo SHAP das dez variáveis principais |
| `T4.9.csv` | Percentis da probabilidade prevista |
| `T4.10.csv` | Proporções por nível de risco |
| `F4.4.png` | Histograma das probabilidades |
| `T4.11_paridade.csv`, `T4.11_latencia.csv`, `T4.11_testes_api.csv` | Validação do sistema |
| `V1.csv`–`V4.csv` | Verificações adicionais |

As imagens foram produzidas a 300 dpi, largura 6,5 polegadas, fonte Liberation Serif e paleta monocromática.
Em T4.8, os dez registos apresentados são os maiores por ganho; a normalização percentual do ganho usa o total das 16 variáveis.

## Reprodutibilidade e validação

- O modelo foi carregado de uma cópia temporária do pickle. SHA-256 original antes: `d3c5c3e7e0b2be10e45639d5e57e7c6df86363eeed0127b99ccb26dbd3f98e5a`; depois: `d3c5c3e7e0b2be10e45639d5e57e7c6df86363eeed0127b99ccb26dbd3f98e5a`; inalterado: **True**.
- Contagens pós-SMOTE nas 15 colunas sintomáticas que não são 0/1: **0**.
- Verificação de corte entre Stroke Risk (%) e o alvo: `{"mínimo classe 1": 50.0, "máximo classe 0": 49.5, "máximo classe 1": 100.0, "mínimo classe 0": 5.0, "alvo é corte perfeito": true, "regra": "classe 1 se percentagem >= ponto de corte"}`.
- Base score efectivo do booster pickle: `{"valor efectivo": "5E-1", "valor numérico": 0.5, "é 0,5": true}`; é exactamente 0,5: **True**.
- Comparação XGBoost pickle vs treino em memória: `{"diferença absoluta máxima probabilidade": 0.0, "diferença absoluta média probabilidade": 0.0, "igual até tolerância 1e-7": true, "métricas pickle guardadas": {"accuracy": 0.9980714285714286, "precision": 0.9976933216168717, "recall": 0.9993398613708879, "f1": 0.9985159127136811, "auc": 0.9999212968504694, "confusion_matrix": {"tn": 4890, "fp": 21, "fn": 6, "tp": 9083}}, "diferença métricas teste vs guardadas": {"accuracy": 0.0, "precision": 0.0, "recall": 0.0, "f1": 0.0, "auc": 0.0}}`.
- Paridade JavaScript: `{"n": 200, "diferença absoluta máxima": 0.728093382971458, "diferença absoluta média": 0.009095185480316927, "SHA-256 frontend/lib/stroke-model-export.js": "7112dede7bb0f98939912e484f57270249ec7b341bd1a1659ea19a116515045b", "SHA-256 backend/models_ml/stroke_model_export.js": "AUSENTE", "hashes iguais": "NÃO COMPARÁVEL: artefacto backend ausente"}`.
- Hardware das medições: CPU Intel(R) Core(TM) i5-2520M CPU @ 2.50GHz; RAM 7.63 GiB; SO Linux-5.15.0-194-generic-x86_64-with-glibc2.35.
- Chamadas de latência: 1 000 medidas por caminho, após 100 chamadas de aquecimento descartadas (salvo falha explicitada na tabela).
- O endpoint foi testado via Flask test client com conexão, inserção e listagem de histórico substituídas por objectos/funções falsos; Gemini não foi chamado.
- HTTP real: não medido, porque não foi confirmada uma instância com base de testes isolada.

## Testes funcionais API

| Caso | Esperado | Obtido | Passou |
|---|---:|---:|---|
| GET /health | 200 | 200 | True |
| POST BE-FAST negativo | 201 | 201 | True |
| POST BE-FAST positivo | 201 | 201 | True |
| POST idade inválida | 400 | 400 | True |
| POST campo em falta | 400 | 400 | True |
| POST sexo inválido | 400 | 400 | True |
| GET /api/historico com BD falsa | 200 | 200 | True |
| POST /api/assistente pergunta vazia | 400 | 400 | True |
| Offline e sincronização no navegador | NÃO EXECUTADO | NÃO EXECUTADO | NÃO EXECUTADO |

## Latência medida

| Caminho | Média ms | Mediana ms | P95 ms | P99 ms | Estado |
|---|---:|---:|---:|---:|---|
| Predição backend em processo | 9.429396209 | 6.504841 | 34.1059747 | 40.79551219 | MEDIDO |
| Modelo JavaScript no Node.js | 0.07369888999999999 | 0.0616835 | 0.110678 | 0.169259 | MEDIDO |
| POST /api/avaliar via Flask test client (BD falsa) | 34.490576868000005 | 22.9140595 | 75.52567229999998 | 116.31572547 | MEDIDO |
| POST HTTP a servidor local | NÃO MEDIDO | NÃO MEDIDO | NÃO MEDIDO | NÃO MEDIDO | NÃO MEDIDO: não foi verificado um servidor local ligado a uma base de testes; uma avaliação POST poderia gravar na base real. |

## Árvore de decisão — max_depth=3

```text
|--- Idade <= -0.1208
|   |--- Idade <= -0.5965
|   |   |--- Ronco/apneia do sono <= 0.5000
|   |   |   |--- class: 0
|   |   |--- Ronco/apneia do sono >  0.5000
|   |   |   |--- class: 0
|   |--- Idade >  -0.5965
|   |   |--- Fadiga e fraqueza <= 0.5000
|   |   |   |--- class: 0
|   |   |--- Fadiga e fraqueza >  0.5000
|   |   |   |--- class: 0
|--- Idade >  -0.1208
|   |--- Idade <= 0.8307
|   |   |--- Tosse persistente <= 0.5000
|   |   |   |--- class: 1
|   |   |--- Tosse persistente >  0.5000
|   |   |   |--- class: 1
|   |--- Idade >  0.8307
|   |   |--- Fadiga e fraqueza <= 0.5000
|   |   |   |--- class: 1
|   |   |--- Fadiga e fraqueza >  0.5000
|   |   |   |--- class: 1

```

## ANOMALIAS

- O alvo é separável por corte perfeito em Stroke Risk (%): classe 1 se percentagem >= ponto de corte.
- A paridade entre pickle e modelo JavaScript falhou (diferença máxima superior a 1e-5).
- O artefacto backend/models_ml/stroke_model_export.js não existe; comparação SHA-256 indisponível.
- AUC-ROC de Regressão Logística igual ou praticamente igual a 1,0 no dataset sintético.
- O alvo binário apresenta corte perfeito em Stroke Risk (%); interpretar desempenho do modelo com cautela.

- Validação de ambiente: Backend unittest: Ran 0 tests; test_api.py está vazio (0 bytes).
- Validação de ambiente: Frontend build: FALHOU em frontend/lib/avc.ts:2, string constante não terminada (código preexistente preservado).
- Validação de ambiente: Frontend lint: FALHOU, eslint: not found; ESLint não está declarado nas dependências.
- Validação de ambiente: Docker: FALHOU acesso ao daemon por PermissionError(13) em /var/run/docker.sock; utilizador fora do grupo docker, sem socket rootless encontrado.

## Auditoria final — 2026-11-02

Os resultados e latências desta execução foram preservados. A auditoria posterior, incluindo latências repetidas, estado HTTP/Docker, investigação das anomalias e tabela de conformidade, está em [AUDITORIA_FINAL.md](AUDITORIA_FINAL.md); a comparação de latências está em [AUDITORIA_LATENCIA.csv](AUDITORIA_LATENCIA.csv). O Docker daemon e as portas 5000/5432 estão ativos, mas a listagem de containers é inacessível por permissões; `/health` responde 200 e `/api/historico?limite=0` responde 500. Não houve escrita na base de dados.
