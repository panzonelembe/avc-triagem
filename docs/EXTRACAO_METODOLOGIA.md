# Extracção factual para a Metodologia

## PASSO 0 - MAPA DO REPOSITÓRIO

| Facto | Valor exacto | Evidência (ficheiro:linha) | Estado (CONFIRMADO / INFERIDO / NÃO ENCONTRADO NO CÓDIGO) |
|---|---|---|---|
| Raiz analisada | `/home/noelmy/Documentos/avc-triagem` | Inventário do workspace; sem ficheiro/linha | CONFIRMADO |
| Árvore até 3 níveis (pastas e ficheiros-chave) | `backend/{api,database/migrations,data,models_ml,tests}`; `frontend/{app,components/avc,components/ui,lib,public}`; ficheiros de raiz `docker-compose.yml`, `DIAGRAMA_E_CHECKLIST.md`, `ENDPOINTS_REPORT.md`, `INDEX_DOCUMENTACAO.md`, `RELATORIO_INTEGRACAO_FRONTEND_BACKEND.md`, `RESUMO_EXECUTIVO.md` | `backend/app.py:1`; `backend/models_ml/train_model.py:1`; `frontend/app/page.tsx:1`; `docker-compose.yml:1`; documentação de raiz: respectivos ficheiros | CONFIRMADO |
| Ponto de entrada backend | `backend/app.py`, cria aplicação Flask e regista blueprint | `backend/app.py:1-23` | CONFIRMADO |
| Ponto de entrada frontend | `frontend/app/page.tsx` | `frontend/app/page.tsx:1` | CONFIRMADO |
| README | NÃO ENCONTRADO NO CÓDIGO | Pesquisa no inventário do workspace; sem ficheiro/linha | NÃO ENCONTRADO NO CÓDIGO |
| Documentação Markdown presente | Os cinco ficheiros de raiz acima e `backend/BACKEND_FULL_REPORT.md`, `backend/ENDPOINTS_REPORT.md` | Inventário do workspace; sem ficheiro/linha | CONFIRMADO |
| Notebooks `.ipynb` | NÃO ENCONTRADO NO CÓDIGO | Pesquisa no inventário do workspace; sem ficheiro/linha | NÃO ENCONTRADO NO CÓDIGO |
| Scripts de treino e análise | `train_model.py`, `preprocessing.py`, `evaluate.py`, `analyze_thresholds.py`, `predict.py`, `explain.py`, `feature_importance.py`, `exportar_modelo_js.py` | `backend/models_ml/train_model.py:1`; nomes confirmados no inventário do workspace | CONFIRMADO |
| Ficheiros Docker | `docker-compose.yml`, `backend/Dockerfile` | `docker-compose.yml:1`; `backend/Dockerfile:1` | CONFIRMADO |
| CI | NÃO ENCONTRADO NO CÓDIGO | Pesquisa no inventário do workspace; sem ficheiro/linha | NÃO ENCONTRADO NO CÓDIGO |
| Testes | `backend/tests/test_api.py`; não foi localizado ficheiro de teste frontend | `backend/tests/test_api.py:1`; inventário do workspace | CONFIRMADO |
| Metadados Git | A pasta analisada não contém `.git`; `git log` não pôde ser consultado. Primeiro/último commit, total de commits, autores, branches e cronologia: NÃO ENCONTRADO NO CÓDIGO | Inspecção do workspace; sem ficheiro/linha | NÃO ENCONTRADO NO CÓDIGO |
| Configuração de segredo | Existe referência a `.env` e variáveis secretas no código; valores não reproduzidos. Não foi encontrado ficheiro `.env` no inventário | `backend/app.py:3`; `backend/database/db.py:7-17`; `backend/api/assistente.py:45-58` | CONFIRMADO |

## 3.1 DESENHO E CARACTERIZAÇÃO DO ESTUDO

| Facto | Valor exacto | Evidência (ficheiro:linha) | Estado (CONFIRMADO / INFERIDO / NÃO ENCONTRADO NO CÓDIGO) |
|---|---|---|---|
| Objectivo literal num README | NÃO ENCONTRADO NO CÓDIGO (não existe README no workspace analisado) | Inventário do workspace; sem ficheiro/linha | NÃO ENCONTRADO NO CÓDIGO |
| Função observável do sistema | Recolher sintomas e dados demográficos, avaliar prioridade BE-FAST; quando BE-FAST é negativo, chamar classificador de risco ML; apresentar resultado e guardar avaliação | `backend/api/routes.py:26-109`; `frontend/components/avc/wizard-screen.tsx:57-99` | CONFIRMADO |
| Público indicado pelo texto do assistente | Pessoas sem formação médica; resposta educativa acessível a qualquer pessoa. Não fornece diagnóstico nem avalia caso específico | `backend/api/assistente.py:61-78` | CONFIRMADO |
| Utilizador da triagem | Formulário dirigido a quem responde sobre idade, sexo e sinais próprios; a existência de cuidador/profissional de saúde como utilizador específico: NÃO ENCONTRADO NO CÓDIGO | `frontend/components/avc/wizard-screen.tsx:57-75`; `backend/api/routes.py:18-25` | INFERIDO |
| Plataforma e requisito de instalação | Aplicação web Next.js; manifesto PWA presente. Instalação/distribuição em lojas móveis: NÃO ENCONTRADO NO CÓDIGO | `frontend/package.json:1`; `frontend/public/manifest.json:1` | CONFIRMADO |
| Modo sem ligação | Há predição local documentada no frontend e respostas FAQ estáticas offline; o assistente Gemini requer internet | `frontend/lib/prever-local.ts:1`; `backend/api/assistente.py:1-4`; detalhes na secção 3.4 | CONFIRMADO |
| Fluxo de uso | Ecrãs incluem boas-vindas, wizard, carregamento, resultado, histórico, painel e informação; wizard agrupa BE-FAST, coração/circulação, respiração/energia, outros sinais e idade/sexo | `frontend/app/page.tsx:1`; `frontend/components/avc/wizard-screen.tsx:57-99` | CONFIRMADO |
| Requisitos funcionais declarados em comentário | BE-FAST tem prioridade ao modelo; sistema educativo deve evitar diagnóstico | `backend/api/routes.py:55-76`; `backend/api/assistente.py:67-78` | CONFIRMADO |
| Requisitos não funcionais documentados | Há chamadas de API, aplicação web e suporte offline parcial; requisitos formais de disponibilidade, desempenho, acessibilidade, segurança ou SLA: NÃO ENCONTRADO NO CÓDIGO | `frontend/lib/avc.ts:1`; `frontend/lib/prever-local.ts:1`; pesquisa no inventário | NÃO ENCONTRADO NO CÓDIGO |
| Desenvolvimento por iterações, protótipos ou versões | NÃO ENCONTRADO NO CÓDIGO; não há histórico Git acessível e não foram localizados tags de versão do produto | Inspecção do workspace; sem ficheiro/linha | NÃO ENCONTRADO NO CÓDIGO |
| Etapas cronológicas com datas | NÃO ENCONTRADO NO CÓDIGO (histórico Git indisponível) | Inspecção do workspace; sem ficheiro/linha | NÃO ENCONTRADO NO CÓDIGO |
| Variável-alvo | `at_risk`, derivada do cabeçalho original `At Risk (Binary)` | `backend/models_ml/preprocessing.py:15-35` | CONFIRMADO |
| Coluna excluída para evitar leakage | `stroke_risk_percent` (`Stroke Risk (%)`), explicitamente excluída por potencial derivação/correlação com o alvo | `backend/models_ml/preprocessing.py:31-35` | CONFIRMADO |
| Features do classificador | 15 sintomas binários mais `age`, nesta ordem: `chest_pain`, `shortness_of_breath`, `irregular_heartbeat`, `fatigue_weakness`, `dizziness`, `swelling_edema`, `pain_neck_jaw_shoulder_back`, `excessive_sweating`, `persistent_cough`, `nausea_vomiting`, `high_blood_pressure`, `chest_discomfort_activity`, `cold_hands_feet`, `snoring_sleep_apnea`, `anxiety_feeling_of_doom`, `age` | `backend/models_ml/preprocessing.py:37-55` | CONFIRMADO |
| FAST/BE-FAST versus features do modelo | Cinco sinais BE-FAST (`equilibrio_alterado`, `visao_alterada`, `face_caida`, `braco_fraco`, `fala_alterada`) desencadeiam regra clínica e não constam nas 16 features ML; sexo também não é feature ML | `backend/api/routes.py:18-25`; `backend/api/routes.py:55-76`; `backend/models_ml/preprocessing.py:37-55` | CONFIRMADO |
| Limitações explícitas | Comentário do treino declara dataset sintético construído por modelagem estatística e alerta que a Logistic Regression pode reconstruir regra geradora em vez de generalizar clinicamente | `backend/models_ml/train_model.py:65-82` | CONFIRMADO |
| Outros limites declarados | Limiares são descritos no preditor como ajustáveis mediante validação clínica/orientação; validação clínica concluída: NÃO ENCONTRADO NO CÓDIGO | `backend/models_ml/predict.py:23-27` | CONFIRMADO |

## 3.2 FONTE E COLETA DE DADOS CLÍNICOS

| Facto | Valor exacto | Evidência (ficheiro:linha) | Estado (CONFIRMADO / INFERIDO / NÃO ENCONTRADO NO CÓDIGO) |
|---|---|---|---|
| Dataset fornecido no repositório | `backend/data/stroke_risk_dataset.csv`; 2 800 333 bytes; 70 000 linhas de dados + cabeçalho; 18 colunas | `backend/data/stroke_risk_dataset.csv:1`; dimensão e tamanho obtidos por leitura agregada e `stat` | CONFIRMADO |
| Nome atribuído à fonte | “Stroke Risk Prediction Dataset Based on Symptoms” | `backend/models_ml/train_model.py:86-88` | CONFIRMADO |
| Autor/fonte indicada | Mahatir Ahmed Tusher, Kaggle | `backend/models_ml/train_model.py:86-88` | CONFIRMADO |
| Versão, URL exacto e licença do dataset | NÃO ENCONTRADO NO CÓDIGO | Pesquisa no código/documentação e comentário de atribuição em `backend/models_ml/train_model.py:86-88` | NÃO ENCONTRADO NO CÓDIGO |
| Natureza declarada | Sintético, construído por modelagem estatística a partir de literatura médica; não baseado em registos reais de pacientes | `backend/models_ml/train_model.py:86-90` | CONFIRMADO |
| Número total de registos/colunas | 70 000 registos; 18 colunas | `backend/data/stroke_risk_dataset.csv:1` (contagem agregada da leitura integral) | CONFIRMADO |
| Valores em falta | 0 em cada uma das 18 colunas | `backend/data/stroke_risk_dataset.csv:1` (contagem agregada da leitura integral) | CONFIRMADO |
| Tipos observáveis do CSV | 15 sintomas com valores inteiros 0/1; `Age` inteiro; `Stroke Risk (%)` numérico decimal; `At Risk (Binary)` inteiro 0/1. Tipos pandas exactos: NÃO VERIFICÁVEIS, porque pandas não está instalado neste ambiente | `backend/data/stroke_risk_dataset.csv:1` (valores agregados); `backend/models_ml/preprocessing.py:65-69` (leitura pandas) | CONFIRMADO |
| Distribuição do alvo `At Risk (Binary)` | Classe 0: 24 556 (35,08%); classe 1: 45 444 (64,92%); total: 70 000 | `backend/data/stroke_risk_dataset.csv:1` (contagem agregada da leitura integral) | CONFIRMADO |
| Campo `Chest Pain` | Numérico binário 0/1; min 0, max 1; descrição independente/dicionário: NÃO ENCONTRADO NO CÓDIGO | `backend/data/stroke_risk_dataset.csv:1`; mapeamento `backend/models_ml/preprocessing.py:15-16` | CONFIRMADO |
| Campo `Shortness of Breath` | Numérico binário 0/1; min 0, max 1; descrição independente/dicionário: NÃO ENCONTRADO NO CÓDIGO | `backend/data/stroke_risk_dataset.csv:1`; `backend/models_ml/preprocessing.py:16-17` | CONFIRMADO |
| Campo `Irregular Heartbeat` | Numérico binário 0/1; min 0, max 1; descrição independente/dicionário: NÃO ENCONTRADO NO CÓDIGO | `backend/data/stroke_risk_dataset.csv:1`; `backend/models_ml/preprocessing.py:17-18` | CONFIRMADO |
| Campo `Fatigue & Weakness` | Numérico binário 0/1; min 0, max 1; descrição independente/dicionário: NÃO ENCONTRADO NO CÓDIGO | `backend/data/stroke_risk_dataset.csv:1`; `backend/models_ml/preprocessing.py:18-19` | CONFIRMADO |
| Campo `Dizziness` | Numérico binário 0/1; min 0, max 1; descrição independente/dicionário: NÃO ENCONTRADO NO CÓDIGO | `backend/data/stroke_risk_dataset.csv:1`; `backend/models_ml/preprocessing.py:19-20` | CONFIRMADO |
| Campo `Swelling (Edema)` | Numérico binário 0/1; min 0, max 1; descrição independente/dicionário: NÃO ENCONTRADO NO CÓDIGO | `backend/data/stroke_risk_dataset.csv:1`; `backend/models_ml/preprocessing.py:20-21` | CONFIRMADO |
| Campo `Pain in Neck/Jaw/Shoulder/Back` | Numérico binário 0/1; min 0, max 1; descrição independente/dicionário: NÃO ENCONTRADO NO CÓDIGO | `backend/data/stroke_risk_dataset.csv:1`; `backend/models_ml/preprocessing.py:21-22` | CONFIRMADO |
| Campo `Excessive Sweating` | Numérico binário 0/1; min 0, max 1; descrição independente/dicionário: NÃO ENCONTRADO NO CÓDIGO | `backend/data/stroke_risk_dataset.csv:1`; `backend/models_ml/preprocessing.py:22-23` | CONFIRMADO |
| Campo `Persistent Cough` | Numérico binário 0/1; min 0, max 1; descrição independente/dicionário: NÃO ENCONTRADO NO CÓDIGO | `backend/data/stroke_risk_dataset.csv:1`; `backend/models_ml/preprocessing.py:23-24` | CONFIRMADO |
| Campo `Nausea/Vomiting` | Numérico binário 0/1; min 0, max 1; descrição independente/dicionário: NÃO ENCONTRADO NO CÓDIGO | `backend/data/stroke_risk_dataset.csv:1`; `backend/models_ml/preprocessing.py:24-25` | CONFIRMADO |
| Campo `High Blood Pressure` | Numérico binário 0/1; min 0, max 1; descrição independente/dicionário: NÃO ENCONTRADO NO CÓDIGO | `backend/data/stroke_risk_dataset.csv:1`; `backend/models_ml/preprocessing.py:25-26` | CONFIRMADO |
| Campo `Chest Discomfort (Activity)` | Numérico binário 0/1; min 0, max 1; descrição independente/dicionário: NÃO ENCONTRADO NO CÓDIGO | `backend/data/stroke_risk_dataset.csv:1`; `backend/models_ml/preprocessing.py:26-27` | CONFIRMADO |
| Campo `Cold Hands/Feet` | Numérico binário 0/1; min 0, max 1; descrição independente/dicionário: NÃO ENCONTRADO NO CÓDIGO | `backend/data/stroke_risk_dataset.csv:1`; `backend/models_ml/preprocessing.py:27-28` | CONFIRMADO |
| Campo `Snoring/Sleep Apnea` | Numérico binário 0/1; min 0, max 1; descrição independente/dicionário: NÃO ENCONTRADO NO CÓDIGO | `backend/data/stroke_risk_dataset.csv:1`; `backend/models_ml/preprocessing.py:28-29` | CONFIRMADO |
| Campo `Anxiety/Feeling of Doom` | Numérico binário 0/1; min 0, max 1; descrição independente/dicionário: NÃO ENCONTRADO NO CÓDIGO | `backend/data/stroke_risk_dataset.csv:1`; `backend/models_ml/preprocessing.py:29-30` | CONFIRMADO |
| Campo `Age` | Inteiro; mínimo 18, máximo 90; 73 valores distintos observados | `backend/data/stroke_risk_dataset.csv:1` (estatística agregada); `backend/models_ml/preprocessing.py:29-30` | CONFIRMADO |
| Campo `Stroke Risk (%)` | Numérico; mínimo 5,0, máximo 100,0; 183 valores distintos observados; excluído das features | `backend/data/stroke_risk_dataset.csv:1`; `backend/models_ml/preprocessing.py:30-35` | CONFIRMADO |
| Campo `At Risk (Binary)` | Inteiro binário 0/1; classe 0 = 24 556, classe 1 = 45 444 | `backend/data/stroke_risk_dataset.csv:1` (contagem agregada); `backend/models_ml/preprocessing.py:30-35` | CONFIRMADO |
| Variáveis categóricas no dataset de treino | Nenhuma coluna textual/categórica observada; sintomas e alvo 0/1 | `backend/data/stroke_risk_dataset.csv:1` (valores agregados) | CONFIRMADO |
| Registos clínicos reais incluídos no repositório | Dataset de treino declarado sintético; não há exportação/dump de base de dados nem contagem/período de avaliações reais no workspace. Existência de dados numa instância externa de PostgreSQL: NÃO ENCONTRADO NO CÓDIGO | `backend/models_ml/train_model.py:86-90`; `backend/database/migrations/0001.create-avaliacoes-table.sql:1-35` | NÃO ENCONTRADO NO CÓDIGO |
| Período e casos positivos de AVC em registos reais | NÃO ENCONTRADO NO CÓDIGO; não existe base de dados clínica/exportada disponível para contagem | `backend/database/migrations/0001.create-avaliacoes-table.sql:34` (apenas define timestamp) | NÃO ENCONTRADO NO CÓDIGO |
| Inquérito de conhecimento sobre AVC | Formulários, respostas, perguntas, escalas, scripts, gráficos, amostra e resultados agregados: NÃO ENCONTRADO NO CÓDIGO | Inventário do workspace (sem ficheiro/linha) | NÃO ENCONTRADO NO CÓDIGO |
| Ingestão para treino | `pd.read_csv` em `data/stroke_risk_dataset.csv`; renomeia colunas para snake_case; selecciona explicitamente `FEATURE_COLUMNS` e `TARGET_COLUMN` | `backend/models_ml/preprocessing.py:65-88` | CONFIRMADO |
| Seed/importação dos dados | Seed de amostragem do split `random_state=42`; script específico de importação de dados: NÃO ENCONTRADO NO CÓDIGO | `backend/models_ml/preprocessing.py:78-89` | CONFIRMADO |
| Recolha na aplicação | POST `/api/avaliar`; campos obrigatórios incluem 5 sinais BE-FAST, `age`, `sexo` e 15 sintomas; `tempo_inicio_sintomas` é aceite/guardado, mas não consta de `CAMPOS_OBRIGATORIOS` | `backend/api/routes.py:18-25`; `backend/api/routes.py:30-54`; `backend/database/queries.py:1-15` | CONFIRMADO |
| Valores únicos dos sintomas e alvo | Em todas as 15 colunas de sintomas e na coluna alvo, valores observados: `0`, `1`; alvo 0/1 com distribuição acima | `backend/data/stroke_risk_dataset.csv:1` (agregação integral) | CONFIRMADO |

## 3.3 PRÉ-PROCESSAMENTO E GESTÃO DE DADOS

| Facto | Valor exacto | Evidência (ficheiro:linha) | Estado (CONFIRMADO / INFERIDO / NÃO ENCONTRADO NO CÓDIGO) |
|---|---|---|---|
| Pipeline 1: carregamento e nomes | `pd.read_csv`; aplica `COLUMN_RENAME_MAP` para snake_case | `backend/models_ml/preprocessing.py:65-69` | CONFIRMADO |
| Pipeline 2: features/alvo | `X=df[FEATURE_COLUMNS].copy()`; `y=df[TARGET_COLUMN].copy()`; exclui as colunas restantes, incluindo `stroke_risk_percent` | `backend/models_ml/preprocessing.py:37-63`; `backend/models_ml/preprocessing.py:72-75` | CONFIRMADO |
| Pipeline 3: split | `train_test_split(test_size=0.2, random_state=42, stratify=y)`; proporção 80% treino / 20% teste | `backend/models_ml/preprocessing.py:78-89` | CONFIRMADO |
| Quantidade resultante do split | 56 000 treino e 14 000 teste, inferido de 70 000 linhas e `test_size=0.2`; exacta alocação prevista sem execução da versão instalada de scikit-learn | `backend/models_ml/preprocessing.py:78-89`; `backend/data/stroke_risk_dataset.csv:1` | INFERIDO |
| Pipeline 4: SMOTE | `SMOTE(random_state=42)` aplicado apenas a `X_train,y_train`, após split e antes do scaler | `backend/models_ml/train_model.py:55-68` | CONFIRMADO |
| Parâmetros SMOTE | `random_state=42` explícito; `sampling_strategy` e `k_neighbors` não explícitos (usa defaults da versão `imbalanced-learn==0.12.3`, caso não substituídos) | `backend/models_ml/train_model.py:61-63`; `backend/requirements.txt:16-18` | CONFIRMADO |
| Possível leakage pela ordem de SMOTE | O scaler é ajustado após SMOTE; o código não aplica SMOTE ao teste, logo não há contaminação directa do teste pelo oversampling. Contudo, os vizinhos do SMOTE são calculados antes de escalar `age`; como `age` varia 18–90 e sintomas 0/1, a idade pode dominar a distância (INFERIDO) | `backend/models_ml/train_model.py:61-70`; `backend/models_ml/train_model.py:13-17`; `backend/data/stroke_risk_dataset.csv:1` | INFERIDO |
| SMOTE sobre indicadores binários | SMOTE interpolativo pode gerar valores fraccionários nos sintomas 0/1; não existe binarização posterior. Risco inferido da técnica aplicada a colunas binárias | `backend/models_ml/train_model.py:61-70`; `backend/models_ml/preprocessing.py:37-55` | INFERIDO |
| Leakage por duplicados | Foram encontrados 1 021 registos que repetem exactamente um registo anterior; o pipeline não remove duplicados nem agrupa antes do split. Não foi possível confirmar quantos atravessam treino/teste sem executar o split; risco de contaminação de avaliação | `backend/data/stroke_risk_dataset.csv:1` (contagem integral); `backend/models_ml/preprocessing.py:78-89` | INFERIDO |
| Preenchimento de missing | Nenhum imputador/tratamento de missing no código; o CSV observado tem 0 missing em cada coluna | `backend/models_ml/preprocessing.py:65-89`; `backend/data/stroke_risk_dataset.csv:1` (contagem integral) | CONFIRMADO |
| Remoção de duplicados | NÃO IMPLEMENTADA; contagem observada no CSV: 1 021 duplicados exactos após a primeira ocorrência | `backend/models_ml/preprocessing.py:65-89`; `backend/data/stroke_risk_dataset.csv:1` (contagem integral) | CONFIRMADO |
| Tratamento de outliers | NÃO ENCONTRADO NO CÓDIGO; não há detector, regra de corte ou winsorização no pipeline | `backend/models_ml/preprocessing.py:65-89`; `backend/models_ml/train_model.py:1-119` | NÃO ENCONTRADO NO CÓDIGO |
| Codificação de categorias | Não há categorias textuais no dataset de treino e não há encoder no pipeline | `backend/models_ml/preprocessing.py:37-75`; `backend/models_ml/train_model.py:13-22` | CONFIRMADO |
| Escalonamento | `ColumnTransformer` aplica `StandardScaler()` apenas a `age`, com `remainder="passthrough"` para as outras 15 features | `backend/models_ml/train_model.py:25-33` | CONFIRMADO |
| Engenharia/seleção de variáveis | Selecção manual pela lista de 16 `FEATURE_COLUMNS`; remove `stroke_risk_percent`; não há selecção automática nem engenharia de novas features no código | `backend/models_ml/preprocessing.py:31-63` | CONFIRMADO |
| Persistência dos artefactos ML | `joblib.dump` em `models_ml/modelo_final.pkl`; inclui classificador, preprocessor ajustado, ordem de features, nome do modelo, métricas do vencedor e resultados de todos os modelos | `backend/models_ml/train_model.py:107-119` | CONFIRMADO |
| Artefacto existente | `backend/models_ml/modelo_final.pkl`, 846 423 bytes; não foi carregado nem re-treinado | Inventário/`stat` do workspace; sem ficheiro/linha | CONFIRMADO |
| Bibliotecas Python e versões fixadas | Flask 3.0.3; flask-cors 4.0.1; python-dotenv 1.0.1; google-genai 2.18.0; psycopg2-binary 2.9.9; yoyo-migrations 8.2.0; pandas 2.2.2; numpy 1.26.4; scikit-learn 1.5.1; xgboost 2.1.0; imbalanced-learn 0.12.3; joblib 1.4.2; shap 0.46.0; matplotlib 3.9.0; seaborn 0.13.2 | `backend/requirements.txt:1-23` | CONFIRMADO |
| Pandas instalada no ambiente de análise | NÃO; `python3` apresentou `ModuleNotFoundError: No module named 'pandas'`; por isso não foi possível confirmar dtype inferido por pandas ou executar o pipeline | Saída do comando de leitura; sem ficheiro/linha | CONFIRMADO |
| PostgreSQL: tabela criada | `avaliacoes` | `backend/database/migrations/0001.create-avaliacoes-table.sql:1-35` | CONFIRMADO |
| Schema inicial: identificador e FAST | `id SERIAL PRIMARY KEY`; `face_caida BOOLEAN NOT NULL DEFAULT FALSE`; `braco_fraco BOOLEAN NOT NULL DEFAULT FALSE`; `fala_alterada BOOLEAN NOT NULL DEFAULT FALSE`; `tempo_inicio_sintomas VARCHAR(50)` nullable | `backend/database/migrations/0001.create-avaliacoes-table.sql:2-9` | CONFIRMADO |
| Schema inicial: features e idade | 15 colunas de sintomas (`chest_pain`, `shortness_of_breath`, `irregular_heartbeat`, `fatigue_weakness`, `dizziness`, `swelling_edema`, `pain_neck_jaw_shoulder_back`, `excessive_sweating`, `persistent_cough`, `nausea_vomiting`, `high_blood_pressure`, `chest_discomfort_activity`, `cold_hands_feet`, `snoring_sleep_apnea`, `anxiety_feeling_of_doom`), todas `BOOLEAN NOT NULL DEFAULT FALSE`; `age INTEGER NOT NULL` | `backend/database/migrations/0001.create-avaliacoes-table.sql:11-27` | CONFIRMADO |
| Schema inicial: resultado | `resultado_risco VARCHAR(20) NOT NULL`; `probabilidade FLOAT` nullable; `fonte_alerta VARCHAR(20) NOT NULL`; `created_at TIMESTAMP NOT NULL DEFAULT NOW()` | `backend/database/migrations/0001.create-avaliacoes-table.sql:29-35` | CONFIRMADO |
| Coluna adicional | Migração 0003 adiciona `sexo VARCHAR(20)` nullable e índice `idx_avaliacoes_sexo` em `sexo` | `backend/database/migrations/0003.add sexo column.sql:1-7` | CONFIRMADO |
| Total de colunas declarado pelas migrações não vazias | 26: 25 iniciais + `sexo`; não inclui os dois sinais BE-FAST adicionais requeridos actualmente pela API | `backend/database/migrations/0001.create-avaliacoes-table.sql:2-35`; `backend/database/migrations/0003.add sexo column.sql:5` | INFERIDO |
| Índices e restrições | PK em `id`; índice `idx_avaliacoes_sexo`; não são declaradas outras FKs, UNIQUE ou CHECK. Migração que promete índice `created_at` está vazia | `backend/database/migrations/0001.create-avaliacoes-table.sql:2-35`; `backend/database/migrations/0002.add-index-created-at.sql` (ficheiro vazio); `backend/database/migrations/0003.add sexo column.sql:7` | CONFIRMADO |
| Migração 0004 | Ficheiro `0004.add befast columns.sql` existe mas está vazio; portanto não declara `equilibrio_alterado` nem `visao_alterada` | `backend/database/migrations/0004.add befast columns.sql` (ficheiro vazio) | CONFIRMADO |
| Incompatibilidade API/schema | API/queries recebem e inserem `equilibrio_alterado` e `visao_alterada`, mas nenhuma migração não vazia cria essas colunas; inferência de falha de INSERT numa BD criada apenas por estas migrações | `backend/api/routes.py:18-25`; `backend/database/queries.py:20-40`; migrações 0001 e 0004 | INFERIDO |
| Ordem das migrações | 0001 create table; 0002 índice `created_at` (vazia); 0003 adiciona `sexo`/índice; 0004 BE-FAST (vazia) | Nomes dos ficheiros em `backend/database/migrations/`; conteúdo 0001 e 0003 citado acima | CONFIRMADO |
| Armazenamento de cada avaliação | Sintomas, idade, sexo, tempo de início, resultado, probabilidade, fonte de alerta e timestamp; ID sequencial | `backend/database/queries.py:20-51`; `backend/database/migrations/0001.create-avaliacoes-table.sql:2-35`; `backend/database/migrations/0003.add sexo column.sql:5` | CONFIRMADO |
| Identificadores pessoais no schema | `id` sequencial; não há coluna de nome, telefone, endereço ou identificador nacional na tabela declarada | `backend/database/migrations/0001.create-avaliacoes-table.sql:2-35`; `backend/database/migrations/0003.add sexo column.sql:5` | CONFIRMADO |
| Ligação de base de dados/migrações | `DATABASE_URL` vem do ambiente; `yoyo.ini` define conexão e tabela de migrações. O ficheiro contém credenciais hardcoded; valores omitidos por segurança | `backend/database/db.py:7-17`; `backend/yoyo.ini:1-6` | CONFIRMADO |
| Backups, retenção e versionamento de dados | Scripts/políticas de backup, expurgo/retention, versionamento de dataset e exportação de dados: NÃO ENCONTRADO NO CÓDIGO | Pesquisa no inventário do workspace | NÃO ENCONTRADO NO CÓDIGO |
| Volume de persistência Docker | Volume nomeado `postgres_data` montado em `/var/lib/postgresql/data`; volume do backend `./backend:/app` | `docker-compose.yml:13-15`; `docker-compose.yml:32-33` | CONFIRMADO |
| Script de importação/exportação de dados | NÃO ENCONTRADO NO CÓDIGO; scripts de modelo carregam o CSV, sem persistir/importar histórico clínico | `backend/models_ml/preprocessing.py:65-69`; inventário do workspace | NÃO ENCONTRADO NO CÓDIGO |

## 3.4 ARQUITETURA DO SISTEMA INTELIGENTE E MODELAGEM

| Facto | Valor exacto | Evidência (ficheiro:linha) | Estado (CONFIRMADO / INFERIDO / NÃO ENCONTRADO NO CÓDIGO) |
|---|---|---|---|
| Componentes | Frontend Next.js/React/TypeScript; backend Flask; PostgreSQL; modelo XGBoost no backend; exportação JavaScript local para offline | `frontend/package.json:1-27`; `backend/app.py:1-23`; `docker-compose.yml:3-40`; `backend/models_ml/predict.py:1-21`; `frontend/lib/prever-local.ts:1-6` | CONFIRMADO |
| Entrada→resultado online | Wizard cria payload → `submitAssessment` envia POST `/api/avaliar` → validação Flask → BE-FAST ou preditor XGBoost → explicação/mensagem → INSERT PostgreSQL → JSON 201 → ecrã resultado | `frontend/lib/avc.ts:165-229`; `backend/api/routes.py:30-109`; `backend/database/queries.py:20-51` | CONFIRMADO |
| Entrada→resultado offline | Browser executa regra BE-FAST local; caso negativo calcula XGBoost em JavaScript exportado; grava resultado e payload localmente em IndexedDB, marcando não sincronizado | `frontend/lib/avc.ts:174-230`; `frontend/lib/prever-local.ts:188-250`; `frontend/lib/local-history.ts:1-61` | CONFIRMADO |
| Diagrama do fluxo | Fluxo derivado das chamadas e persistência descritas nesta tabela | `frontend/lib/avc.ts:165-229`; `backend/api/routes.py:30-109`; `backend/database/queries.py:20-51` | CONFIRMADO |

```mermaid
flowchart TD
	U[Utilizador no browser/telemóvel] --> W[Wizard BE-FAST, sintomas, idade, sexo]
	W --> C{Ligação disponível?}
	C -->|Sim| POST[POST API avaliar]
	POST --> V[Validação Flask]
	V --> B{Algum sinal BE-FAST?}
	B -->|Sim| R1[Emergência: regra BE-FAST]
	B -->|Não| ML[Preprocessador + XGBoost servidor]
	ML --> R2[Probabilidade e nível]
	R1 --> DB[(PostgreSQL avaliacoes)]
	R2 --> DB
	DB --> JSON[Resposta JSON]
	C -->|Não ou falha/timeout| L{BE-FAST local positivo?}
	L -->|Sim| LR1[Emergência local]
	L -->|Não| JS[XGBoost exportado em JavaScript]
	JS --> LR2[Probabilidade e nível local]
	LR1 --> IDB[(IndexedDB: resultado + input, pendente)]
	LR2 --> IDB
	JSON --> UI[Ecrã de resultado]
	LR1 --> UI
	LR2 --> UI
	IDB --> SYNC[Evento browser online: tentativa POST]
	SYNC --> DB
```

| Facto | Valor exacto | Evidência (ficheiro:linha) | Estado (CONFIRMADO / INFERIDO / NÃO ENCONTRADO NO CÓDIGO) |
|---|---|---|---|
| Blueprint API | `api_bp`, prefixo `/api`; importa `routes` e `assistente` | `backend/api/__init__.py:1-7` | CONFIRMADO |
| Endpoint `GET /health` | Sem autenticação; JSON `{"status":"ok"}`, HTTP 200 | `backend/app.py:14-23` | CONFIRMADO |
| Endpoint `POST /api/avaliar` | JSON de entrada; 201 com `id`, `resultado_risco`, `probabilidade`, `fonte_alerta`, `mensagem`, `disclaimer`, `fatores_contribuintes`, `sintomas_adicionais`, `explicacao_narrativa`, `emergencia_contacto`; erros JSON 400 em corpo/payload inválidos | `backend/api/routes.py:30-109` | CONFIRMADO |
| Entrada obrigatória de avaliação | `face_caida`, `braco_fraco`, `fala_alterada`, `equilibrio_alterado`, `visao_alterada`, `age`, `sexo` e 15 campos de `SYMPTOM_COLUMNS`; `tempo_inicio_sintomas` não consta da lista obrigatória | `backend/api/routes.py:18-25`; `backend/database/queries.py:1-17` | CONFIRMADO |
| Validação de avaliação | JSON requerido; campos obrigatórios; `age` tem de ser `int` estrito e 1–129; `sexo` ∈ `{masculino,feminino,prefiro_nao_dizer}`. Não valida explicitamente tipo/valor dos restantes booleanos nem limites de tamanho para eles | `backend/api/routes.py:18-54` | CONFIRMADO |
| Endpoint `GET /api/historico` | Query `limite`, conversão `int`, default 50; retorna array JSON ordenado por `created_at DESC`, HTTP 200 | `backend/api/routes.py:112-125`; `backend/database/queries.py:54-68` | CONFIRMADO |
| Endpoint `POST /api/assistente` | JSON `{pergunta}`; limita pergunta a 500 caracteres; resposta 200 `{resposta}`; JSON/entrada inválida 400; falha Gemini 502 | `backend/api/assistente.py:81-92`; `backend/api/assistente.py:97-155` | CONFIRMADO |
| Resiliência assistente | `MAX_TENTATIVAS=3`; `ESPERA_BASE_SEGUNDOS=1.0`; retry para `ServerError` com esperas 1 s e 2 s; geração até 800 tokens | `backend/api/assistente.py:35-42`; `backend/api/assistente.py:97-120` | CONFIRMADO |
| Autenticação/autorização | Não há middleware, tokens, sessão ou papéis declarados nas rotas; histórico exposto sem identidade/filtro de utilizador | `backend/app.py:1-23`; `backend/api/routes.py:30-125` | CONFIRMADO |
| Tratamento de erros da API | Avaliação trata payload JSON inválido e erro de validação como 400; conexão/INSERT sem handler de erro específico; assistente responde 502 em erro do serviço | `backend/api/routes.py:30-109`; `backend/api/assistente.py:143-155` | CONFIRMADO |
| Configuração Flask/ambiente | `load_dotenv()`; lê `DATABASE_URL`; debug `True` no bloco `__main__`; container inicia `flask run`; versão Flask `3.0.3` | `backend/app.py:1-23`; `backend/database/db.py:7-17`; `backend/Dockerfile:1-11`; `backend/requirements.txt:1` | CONFIRMADO |
| Versão Python | Imagem `python:3.11-slim`; patch exacto do Python não fixado | `backend/Dockerfile:1` | CONFIRMADO |
| CORS | `CORS(app)` global sem lista de origens/opções explícita; Flask-CORS 4.0.1 | `backend/app.py:1-14`; `backend/requirements.txt:1-3` | CONFIRMADO |
| Serviços Docker | `db` com `postgres:16`; `backend` construído de `./backend`/`Dockerfile`; nomes de container `avc_postgres`, `avc_backend` | `docker-compose.yml:3-27` | CONFIRMADO |
| Portas e volumes Docker | DB `5432:5432`; backend `5000:5000`; volume persistente `postgres_data:/var/lib/postgresql/data`; bind `./backend:/app` | `docker-compose.yml:12-15`; `docker-compose.yml:31-34`; `docker-compose.yml:39-40` | CONFIRMADO |
| Variáveis de ambiente Docker | Nomes: `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `DATABASE_URL`, `FLASK_ENV`; os valores não são transcritos neste relatório | `docker-compose.yml:8-11`; `docker-compose.yml:28-30` | CONFIRMADO |
| Rede/healthcheck | Rede Docker implícita de Compose; `pg_isready`, interval 5 s, timeout 5 s, retries 5; backend espera `service_healthy` | `docker-compose.yml:16-20`; `docker-compose.yml:35-37` | CONFIRMADO |
| Frontend: stack declarada | Next `16.2.6`; React `^19`; React DOM `^19`; TypeScript `5.7.3`; pnpm lockfile versão 9.0. Node exacto: NÃO ENCONTRADO NO CÓDIGO | `frontend/package.json:20-22`; `frontend/package.json:29-36`; `frontend/pnpm-lock.yaml:1` | CONFIRMADO |
| Dependências de UI/API declaradas | `@base-ui/react ^1.5.0`; `framer-motion ^12.43.0`; `lucide-react ^1.16.0`; `recharts ^3.8.0`; `swr ^2.4.2`; Tailwind `^4.3.3`; `jspdf ^4.2.1` | `frontend/package.json:11-27`; `frontend/package.json:29-36` | CONFIRMADO |
| Navegação e ecrãs | Estado do tipo `Screen`: welcome, wizard, loading, result, history, dashboard, informacao; ecrãs condicionais no componente raiz | `frontend/lib/avc.ts:3`; `frontend/app/page.tsx:17-122` | CONFIRMADO |
| Comunicação HTTP | `API_BASE` configurado como endereço HTTPS de IP privado `192.168.0.135:5000`; avaliação POST JSON; histórico GET; assistente POST JSON; timeout de avaliação 5 000 ms e assistente default 20 000 ms | `frontend/lib/avc.ts:1`; `frontend/lib/avc.ts:165-229`; `frontend/lib/avc.ts:235-275` | CONFIRMADO |
| Histórico visível na UI | `useHistory()` usa SWR com chave `avc-local-history` e `getAllAssessments()` do IndexedDB; não chama `fetchHistory()` | `frontend/lib/use-history.ts:1-19`; `frontend/lib/local-history.ts:57-77`; `frontend/lib/avc.ts:235-243` | CONFIRMADO |
| Manifesto PWA | Nome `CuidaAVC - Smart Stroke Triage System`; `short_name=CuidaAVC`; `start_url=/`; `display=standalone`; ícones SVG, 192×192 e 512×512 | `frontend/public/manifest.json:1-29` | CONFIRMADO |
| Service worker/cache | `@ducanh2912/next-pwa`, `dest=public`, register, skipWaiting, reloadOnOnline; navegação `NetworkFirst` com timeout 3 s; Google Fonts `CacheFirst`/máx. 20; JS/CSS/woff `CacheFirst`/máx. 60/30 dias; fallback `/`; denylist de rotas `/api/` | `frontend/next.config.mjs:1-48` | CONFIRMADO |
| Cache da API | Nenhuma regra runtime de cache para API; denylist exclui `/api/` do fallback de navegação | `frontend/next.config.mjs:22-48` | CONFIRMADO |
| Localização e formato da predição offline | Browser/telemóvel, TypeScript + função JavaScript importada `stroke-model-export`; o exportador Python usa m2cgen para gerar código JS puro; não usa ONNX ou servidor quando offline | `frontend/lib/prever-local.ts:1-6`; `backend/models_ml/exportar_modelo_js.py:1-16`; `frontend/lib/prever-local.ts:203-240` | CONFIRMADO |
| Normalização de idade no modelo offline | `MEDIA_IDADE=50.03900426351258`; `DESVIO_IDADE=21.019447081291176`; fórmula `(age - MEDIA_IDADE) / DESVIO_IDADE` | `frontend/lib/prever-local.ts:9-11`; `frontend/lib/prever-local.ts:221-222` | CONFIRMADO |
| Sincronização offline | IndexedDB `avc-triagem`, object store `assessments`, key `localId` autoIncrement, índices `synced` e `created_at`; guarda `result`, `input`, `created_at`, flag `synced` | `frontend/lib/local-history.ts:5-30`; `frontend/lib/local-history.ts:45-61` | CONFIRMADO |
| Tentativa de sincronização | Listener `window.online`; percorre pendentes e POST `/api/avaliar` relativo, timeout 5 s; não há Background Sync API ou retry com agenda | `frontend/lib/local-history.ts:103-151` | CONFIRMADO |
| Limitação da sincronização | O submit normal usa `${API_BASE}/api/avaliar`, mas sync pendente usa `/api/avaliar` relativo à origem frontend; sem proxy/rewrite explícito no `next.config.mjs`, pode enviar para host errado (dependente do deployment) | `frontend/lib/avc.ts:186-193`; `frontend/lib/local-history.ts:103-117`; `frontend/next.config.mjs:1-60` | INFERIDO |
| Assistente educativo offline | FAQ estática `FAQ` usada como fallback quando offline, timeout ou erro backend; a chamada Gemini depende de rede | `frontend/components/avc/informacao-screen.tsx:18-80`; `frontend/components/avc/informacao-screen.tsx:95-113`; `backend/api/assistente.py:1-4` | CONFIRMADO |
| Algoritmo final | XGBoost `XGBClassifier`, seleccionado por decisão manual/fixada, não por maior métrica bruta; Logistic Regression e Random Forest são baselines | `backend/models_ml/train_model.py:32-51`; `backend/models_ml/train_model.py:80-104` | CONFIRMADO |
| Hiperparâmetros Logistic Regression | `max_iter=1000`, `class_weight="balanced"`, `random_state=42` | `backend/models_ml/train_model.py:32-36` | CONFIRMADO |
| Hiperparâmetros Random Forest | `n_estimators=300`, `class_weight="balanced"`, `random_state=42`, `n_jobs=-1`; restantes defaults da biblioteca | `backend/models_ml/train_model.py:37-42` | CONFIRMADO |
| Hiperparâmetros XGBoost | `n_estimators=300`, `max_depth=5`, `learning_rate=0.1`, `eval_metric="logloss"`, `random_state=42`, `n_jobs=-1`; restantes defaults da versão da biblioteca | `backend/models_ml/train_model.py:43-50`; `backend/requirements.txt:15-16` | CONFIRMADO |
| Pesquisa de hiperparâmetros | Grid search, random search, Optuna, CV de ajuste ou espaço de busca: NÃO ENCONTRADO NO CÓDIGO; os parâmetros acima estão escritos directamente em `get_models()` | `backend/models_ml/train_model.py:32-51` | NÃO ENCONTRADO NO CÓDIGO |
| Validação cruzada/early stopping | K-fold, stratified CV e early stopping: NÃO ENCONTRADO NO CÓDIGO | `backend/models_ml/train_model.py:54-119` | NÃO ENCONTRADO NO CÓDIGO |
| Artefacto/exportação | Artefacto servidor `modelo_final.pkl` via joblib; exportador gera `models_ml/stroke_model_export.js`, mas o frontend importa `./stroke-model-export` em `frontend/lib`; o script diz que requer cópia manual. Não há ficheiro de modelo ONNX | `backend/models_ml/train_model.py:18`; `backend/models_ml/train_model.py:107-119`; `backend/models_ml/exportar_modelo_js.py:18-20`; `frontend/lib/prever-local.ts:6` | CONFIRMADO |
| Limiar de risco online/offline | `probabilidade >= 0.90` → alto; `>= 0.10` → moderado; abaixo de 0.10 → baixo; FAST/BE-FAST positivo → `emergencia_fast`, sem probabilidade ML | `backend/models_ml/predict.py:23-34`; `backend/api/routes.py:55-76`; `frontend/lib/prever-local.ts:25-27`; `frontend/lib/prever-local.ts:207-235` | CONFIRMADO |
| Resultado visual | Mostra nível, mensagem, contacto de emergência quando existe, gauge se probabilidade não nula, explicação, disclaimer; acções relatório/partilha, nova avaliação, histórico e painel | `frontend/components/avc/result-screen.tsx:106-204`; `frontend/components/avc/result-screen.tsx:263-307` | CONFIRMADO |
| Aviso de não diagnóstico | Disclaimer: apoio à triagem inicial, não substitui avaliação, diagnóstico ou tratamento por médico/neurologista; também aparece no assistente | `backend/api/mensagens.py:40-43`; `frontend/components/avc/informacao-screen.tsx:132-139` | CONFIRMADO |
| Números de emergência | Backend associa BE-FAST a 111/CISP e alto/moderado a 112/INEMA; comentário explícito pede confirmação com orientadora e declara interpretação não verificada | `backend/api/mensagens.py:5-13`; `backend/api/mensagens.py:45-66` | CONFIRMADO |
| Explicabilidade online | `shap.TreeExplainer`; `explicar_previsao` retorna até 3 contribuições SHAP positivas de maior valor absoluto; usada quando BE-FAST negativo | `backend/models_ml/explain.py:11-15`; `backend/models_ml/explain.py:49-80`; `backend/api/routes.py:73-78` | CONFIRMADO |
| Explicabilidade offline | SHAP não disponível; `fatores_contribuintes=[]` para resultado ML local; comentário assume simplificação | `frontend/lib/prever-local.ts:230-240` | CONFIRMADO |
| Feature importance alternativa | Existe `feature_importance.py`; cálculo/visualização detalhada está no ficheiro. Uso num endpoint/UI: NÃO ENCONTRADO NO CÓDIGO | `backend/models_ml/feature_importance.py:1`; pesquisa no workspace | CONFIRMADO |
| Segurança: HTTPS | Frontend aponta para URL `https://...:5000`; Flask container executa `flask run` sem configuração TLS própria. Terminação HTTPS externa: NÃO ENCONTRADO NO CÓDIGO | `frontend/lib/avc.ts:1`; `backend/Dockerfile:10-11` | CONFIRMADO |
| Segurança: hashing, encriptação, rate limit, auditoria | Hash de palavras-passe, encriptação em repouso, rate limiting, trilho de auditoria e controlos de acesso: NÃO ENCONTRADO NO CÓDIGO | Pesquisa no código backend e configuração | NÃO ENCONTRADO NO CÓDIGO |
| Medições de desempenho | Tempo de resposta medido/testado no código ou em resultados guardados: NÃO ENCONTRADO NO CÓDIGO | Pesquisa no workspace; documentação existente sem artefacto medido citado | NÃO ENCONTRADO NO CÓDIGO |

## 3.5 MÉTRICAS DE AVALIAÇÃO E VALIDAÇÃO

| Facto | Valor exacto | Evidência (ficheiro:linha) | Estado (CONFIRMADO / INFERIDO / NÃO ENCONTRADO NO CÓDIGO) |
|---|---|---|---|
| Métricas computadas | Accuracy, precision, recall, F1, ROC-AUC e matriz de confusão TN/FP/FN/TP | `backend/models_ml/evaluate.py:18-38` | CONFIRMADO |
| Métricas priorizadas | Comentário declara `recall > AUC > F1 > accuracy`, justificando custo maior de falsos negativos | `backend/models_ml/evaluate.py:1-5` | CONFIRMADO |
| Métricas não implementadas | Especificidade, AUC-PR/average precision, Brier score, curva/calibração e intervalos de confiança: NÃO ENCONTRADO NO CÓDIGO | `backend/models_ml/evaluate.py:8-38` | NÃO ENCONTRADO NO CÓDIGO |
| Conjunto de avaliação | `X_test,y_test` do hold-out de 20%, estratificado, random state 42; todos os três modelos são avaliados nesse mesmo conjunto | `backend/models_ml/preprocessing.py:78-89`; `backend/models_ml/train_model.py:54-78` | CONFIRMADO |
| Independência do conjunto final | O hold-out não é usado em `fit` do modelo ou SMOTE, mas as métricas dos três candidatos são consultadas antes da selecção e a escolha ocorre no mesmo script; não há segundo conjunto independente. Há risco de viés de selecção/uso repetido do teste | `backend/models_ml/train_model.py:54-78`; `backend/models_ml/train_model.py:80-104` | INFERIDO |
| Predição usada nas métricas | `model.predict(X_test)` usa o limiar padrão do classificador; `predict_proba` usa classe 1 para ROC-AUC | `backend/models_ml/evaluate.py:18-32` | CONFIRMADO |
| Métricas por modelo impressas | Accuracy, precision, recall, F1 e AUC com quatro casas decimais; matrizes TN/FP/FN/TP são impressas | `backend/models_ml/evaluate.py:42-56` | CONFIRMADO |
| Resultados numéricos em ficheiro de texto | Tabela efectivamente executada/guardada em log, CSV ou relatório com scores e matrizes: NÃO ENCONTRADO NO CÓDIGO | `backend/models_ml/evaluate.py:42-56`; pesquisa dos ficheiros de resultados | NÃO ENCONTRADO NO CÓDIGO |
| Alegação numérica em comentário | Comentário afirma que Logistic Regression alcançou recall/AUC `1.0000` no dataset sintético; não apresenta conjunto de métricas completo nem log verificável | `backend/models_ml/train_model.py:86-96`; `backend/models_ml/train_model.py:101-105` | CONFIRMADO |
| Resultados guardados em artefacto binário | Código coloca `metrics` e `todos_os_resultados` no bundle `modelo_final.pkl`; os valores não foram lidos neste exame, por não abrir pickle nem executar código. Assim não se confirma a alegação apenas com o artefacto | `backend/models_ml/train_model.py:107-119` | CONFIRMADO |
| Script para reproduzir resultados | `backend/models_ml/train_model.py` volta a treinar os três candidatos, avalia no hold-out e imprime métricas; execução deliberadamente não realizada por pedido expresso | `backend/models_ml/train_model.py:54-78`; `backend/models_ml/evaluate.py:42-56` | CONFIRMADO |
| Cross-validation | NÃO ENCONTRADO NO CÓDIGO | `backend/models_ml/train_model.py:54-119` | NÃO ENCONTRADO NO CÓDIGO |
| Sobreajuste/generalização | A natureza sintética e a quase determinística geração do alvo são declaradas em comentário; o comentário refere recall/AUC perfeitos da Logistic Regression e alerta que reproduz a regra geradora. Não há validação externa clínica, pelo que generalização clínica não está demonstrada | `backend/models_ml/train_model.py:86-96`; ausência de conjunto externo nos scripts de treino | INFERIDO |
| Fuga de informação por coluna do risco percentual | O pipeline exclui intencionalmente `Stroke Risk (%)` por potencial derivação do alvo; isso reduz um risco de leakage explicitamente identificado | `backend/models_ml/preprocessing.py:31-35` | CONFIRMADO |
| Risco de avaliação por duplicados | 1 021 linhas CSV repetem exactamente um registo anterior e não há deduplicação pré-split; não foi calculada a intersecção treino/teste. Potencial leakage por duplicados, não confirmação de intersecção | `backend/data/stroke_risk_dataset.csv:1` (contagem integral); `backend/models_ml/preprocessing.py:65-89` | INFERIDO |
| Limiar usado para métricas | Métricas de classificação usam `model.predict()` sem configurar threshold customizado; para estimadores binários scikit-learn, regra default é decision threshold do estimador, em geral 0,5 para probabilidades. Threshold explicitado pelo projecto para métrica: NÃO ENCONTRADO NO CÓDIGO | `backend/models_ml/evaluate.py:18-32` | CONFIRMADO |
| Limiar operacional backend/frontend | `0.90` para alto; `0.10` para moderado; abaixo de `0.10` baixo. BE-FAST positivo prevalece e gera emergência sem probabilidade ML | `backend/models_ml/predict.py:23-34`; `backend/api/routes.py:55-76`; `frontend/lib/prever-local.ts:25-27` | CONFIRMADO |
| Discrepância limiar de exploração | `analyze_thresholds.py` refere limiares fixos `0.40/0.70`, enquanto a função de previsão e frontend usam `0.10/0.90`; script de análise não foi executado e não documenta qual conjunto final fundamentou os limiares operacionais | `backend/models_ml/analyze_thresholds.py:1-5`; `backend/models_ml/analyze_thresholds.py:32-39`; `backend/models_ml/predict.py:23-34` | CONFIRMADO |
| Critério de compromisso FP/FN | Justificação qualitativa favorece recall/sensibilidade; não há optimização quantitativa de custos, curva ROC/PR, especificidade ou validação clínica de threshold no código | `backend/models_ml/evaluate.py:1-5`; `backend/models_ml/predict.py:23-27` | CONFIRMADO |
| Comparadores | Logistic Regression e Random Forest comparados com XGBoost; sem baseline clínico/regra de risco comparada nas métricas ML | `backend/models_ml/train_model.py:32-51`; `backend/models_ml/train_model.py:74-104` | CONFIRMADO |
| Justificação da escolha XGBoost | Escolha fixada manualmente por robustez esperada a separabilidade artificial, explicabilidade feature importance/SHAP e desempenho alegadamente quase equivalente; não é optimização automatizada | `backend/models_ml/train_model.py:80-104` | CONFIRMADO |
| Testes backend | `backend/tests/test_api.py` existe mas tem 0 bytes; não contém testes unitários/de integração/API | `backend/tests/test_api.py` (ficheiro vazio; `wc -lc` = 0,0) | CONFIRMADO |
| Testes frontend/interface/offline | Ficheiros de teste de interface, unidade frontend, browser/offline ou desempenho: NÃO ENCONTRADO NO CÓDIGO | Inventário do workspace | NÃO ENCONTRADO NO CÓDIGO |
| Relatórios de execução/cobertura | Relatórios JUnit, coverage ou execução de testes: NÃO ENCONTRADO NO CÓDIGO | Inventário do workspace | NÃO ENCONTRADO NO CÓDIGO |
| Testes executados nesta análise | Nenhum teste ou treino executado; apenas leitura dos ficheiros e agregações CSV permitidas | Escopo de execução desta extracção | CONFIRMADO |
| Validação com utilizadores/especialistas | Protocolo, amostra, instrumentos ou resultados de validação com utilizadores/profissionais: NÃO ENCONTRADO NO CÓDIGO. Há apenas menções a orientação da orientadora e pedido de confirmação de números/limiares | `backend/api/mensagens.py:11-13`; `backend/models_ml/predict.py:23-27`; inventário de documentação | NÃO ENCONTRADO NO CÓDIGO |

## 3.6 ASPETOS ÉTICOS E CONFORMIDADE DE DADOS

| Facto | Valor exacto | Evidência (ficheiro:linha) | Estado (CONFIRMADO / INFERIDO / NÃO ENCONTRADO NO CÓDIGO) |
|---|---|---|---|
| Consentimento informado | Ecrã/campo/checkbox de consentimento, versão/data de consentimento ou registo de consentimento: NÃO ENCONTRADO NO CÓDIGO | Pesquisa no frontend/backend por `consent`, `consentimento` e `termos`; inventário do workspace | NÃO ENCONTRADO NO CÓDIGO |
| Termos de uso e aviso de privacidade | Página/documento de termos ou política de privacidade: NÃO ENCONTRADO NO CÓDIGO | Pesquisa no workspace por `termos de uso`, `privacy`, `privacidade` | NÃO ENCONTRADO NO CÓDIGO |
| Alegação visual de confidencialidade | Ecrã inicial exibe “Rápido e confidencial”; não foi encontrado mecanismo/documento que fundamente a alegação | `frontend/components/avc/welcome-screen.tsx:91-96`; pesquisa de privacidade no workspace | CONFIRMADO |
| Identificadores pessoais no modelo de dados | Schema não inclui nome, telefone, endereço ou identificador nacional; contém `id SERIAL`, `age`, `sexo`, sintomas e timestamp | `backend/database/migrations/0001.create-avaliacoes-table.sql:2-35`; `backend/database/migrations/0003.add sexo column.sql:5` | CONFIRMADO |
| Pseudonimização/anonimização | Processo explícito de anonimização, pseudonimização, remoção de identificadores ou chave de reidentificação: NÃO ENCONTRADO NO CÓDIGO | Pesquisa de `anonim`/`pseudonim` e schema SQL | NÃO ENCONTRADO NO CÓDIGO |
| Dados de saúde guardados no servidor | Sinais BE-FAST, 15 sintomas, idade, sexo, tempo de início, resultado de risco, probabilidade, fonte de alerta e timestamp; guardados em `avaliacoes` | `backend/database/queries.py:20-51`; `backend/database/migrations/0001.create-avaliacoes-table.sql:2-35`; `backend/database/migrations/0003.add sexo column.sql:5` | CONFIRMADO |
| Dados guardados no dispositivo | IndexedDB guarda `input` (payload), `result`, data e estado synced; sem rotina de expurgo localizada | `frontend/lib/local-history.ts:5-30`; `frontend/lib/local-history.ts:45-61` | CONFIRMADO |
| Prazo de conservação | Retenção no PostgreSQL e IndexedDB, política de expurgo ou prazo de eliminação: NÃO ENCONTRADO NO CÓDIGO | Pesquisa no workspace; `frontend/lib/local-history.ts:1-170` | NÃO ENCONTRADO NO CÓDIGO |
| Acesso ao histórico | GET `/api/historico` não exige autenticação nem filtra por utilizador; expõe dados clínicos agregados por avaliação a quem alcançar a API | `backend/api/routes.py:112-125`; `backend/database/queries.py:54-68` | CONFIRMADO |
| Eliminação/exportação individual | Endpoint ou fluxo para solicitar eliminação/exportação de dados pessoais: NÃO ENCONTRADO NO CÓDIGO; geração de relatório clínico do resultado não equivale a exportação da base de dados | `backend/api/routes.py:1-125`; inventário frontend | NÃO ENCONTRADO NO CÓDIGO |
| Encriptação em repouso | Configuração de encriptação PostgreSQL/volume ou IndexedDB: NÃO ENCONTRADO NO CÓDIGO | `docker-compose.yml:13-15`; `frontend/lib/local-history.ts:1-61`; pesquisa no workspace | NÃO ENCONTRADO NO CÓDIGO |
| Encriptação em trânsito | Frontend usa `https://...:5000`; Docker executa Flask sem TLS configurado. Certificado/terminação TLS no deployment: NÃO ENCONTRADO NO CÓDIGO | `frontend/lib/avc.ts:1`; `backend/Dockerfile:10-11` | CONFIRMADO |
| Controlo de acesso e papéis | Autenticação, autorização, contas, perfis, papéis ou isolamento por utilizador: NÃO ENCONTRADO NO CÓDIGO | `backend/app.py:1-23`; `backend/api/routes.py:30-125` | NÃO ENCONTRADO NO CÓDIGO |
| Hash de palavras-passe | Não há autenticação/palavras-passe no código; hashing: NÃO ENCONTRADO NO CÓDIGO | Pesquisa no backend | NÃO ENCONTRADO NO CÓDIGO |
| Registo de auditoria/logs | Logger do assistente regista erros; em resposta MAX_TOKENS, o warning inclui a pergunta recebida com `%r`; trilho de auditoria das avaliações e acessos: NÃO ENCONTRADO NO CÓDIGO | `backend/api/assistente.py:109-117`; `backend/api/assistente.py:143-150` | CONFIRMADO |
| Envio a serviço externo | Pergunta do utilizador é enviada a `client.models.generate_content` do Google Gemini; retenção/uso pelo fornecedor e consentimento para esse envio: NÃO ENCONTRADO NO CÓDIGO | `backend/api/assistente.py:97-107`; `backend/api/assistente.py:61-78` | CONFIRMADO |
| Aviso de não diagnóstico | Mensagem declara que é apoio à triagem e não substitui avaliação, diagnóstico ou tratamento por médico/neurologista | `backend/api/mensagens.py:40-43`; `frontend/components/avc/informacao-screen.tsx:132-139` | CONFIRMADO |
| Ética, autorizações e licença | Parecer de comité de ética, protocolo, autorização institucional, autorização para recolha ou licença de dados: NÃO ENCONTRADO NO CÓDIGO | Pesquisa no workspace; comentário Kaggle `backend/models_ml/train_model.py:86-90` | NÃO ENCONTRADO NO CÓDIGO |
| Viés: idade | Dataset de treino observado cobre 18–90; interface/API permite idades 1–129; comportamento fora da faixa de treino é extrapolação (INFERIDO) | `backend/data/stroke_risk_dataset.csv:1` (agregado); `backend/api/routes.py:30-38`; `frontend/components/avc/wizard-screen.tsx:270-390` | INFERIDO |
| Viés: sexo | `sexo` é recolhido e guardado para distribuição/visualização, mas não integra o dataset fornecido nem as 16 features do modelo | `backend/database/migrations/0003.add sexo column.sql:1-7`; `backend/models_ml/preprocessing.py:37-55` | CONFIRMADO |
| Viés: região/população | Coluna de região/etnia, amostragem representativa por país/população ou validação externa: NÃO ENCONTRADO NO CÓDIGO; comentário caracteriza dados de treino como sintéticos | `backend/models_ml/train_model.py:86-90`; cabeçalho `backend/data/stroke_risk_dataset.csv:1` | NÃO ENCONTRADO NO CÓDIGO |
| Equidade | Métricas por subgrupo, fairness constraints ou auditoria de viés: NÃO ENCONTRADO NO CÓDIGO | Pesquisa no código de treino/avaliação | NÃO ENCONTRADO NO CÓDIGO |

## LACUNAS

| Facto | Valor exacto | Evidência (ficheiro:linha) | Estado (CONFIRMADO / INFERIDO / NÃO ENCONTRADO NO CÓDIGO) |
|---|---|---|---|
| PASSO 0 - README, notebooks e CI | NÃO ENCONTRADO NO CÓDIGO | Inventário do workspace | NÃO ENCONTRADO NO CÓDIGO |
| PASSO 0 - histórico Git | Datas do primeiro/último commit, número de commits, nomes de autores, branches e cronologia: NÃO ENCONTRADO NO CÓDIGO porque não há `.git` na raiz analisada | Inspecção da raiz e `git log` sem repositório | NÃO ENCONTRADO NO CÓDIGO |
| 3.1 - desenho e utilizadores | Objectivo literal de README; perfil formal de utilizador; requisitos não funcionais; iterações, protótipos, datas e etapas históricas; validação clínica: NÃO ENCONTRADO NO CÓDIGO | `frontend/components/avc/wizard-screen.tsx:57-75`; histórico Git indisponível | NÃO ENCONTRADO NO CÓDIGO |
| 3.2 - fonte/dados | URL, versão e licença Kaggle; descrição formal de cada variável; dtypes pandas (pandas não instalado); registos reais externos, período e casos positivos; inquérito/perguntas/escalas/amostra; licença/autorização: NÃO ENCONTRADO NO CÓDIGO | `backend/models_ml/train_model.py:86-90`; `backend/data/stroke_risk_dataset.csv:1`; inventário do workspace | NÃO ENCONTRADO NO CÓDIGO |
| 3.3 - processamento e BD | Política para outliers; cross-check train/test dos duplicados; política de backup, retention, versionamento e exportação; estado real de BD externa; eventual migrations history; importador de dados: NÃO ENCONTRADO NO CÓDIGO | `backend/models_ml/preprocessing.py:65-89`; `backend/database/migrations/`; inventário | NÃO ENCONTRADO NO CÓDIGO |
| 3.4 - deployment e segurança | Versão exacta de Node; TLS/certificados de deployment; autenticação/autorizações; rate limit; hashing/encriptação; política de logs; desempenho medido; configuração de produção: NÃO ENCONTRADO NO CÓDIGO | `frontend/package.json:1-42`; `backend/app.py:1-23`; `backend/Dockerfile:1-11` | NÃO ENCONTRADO NO CÓDIGO |
| 3.4 - modelo offline | Proveniência/hash da exportação JavaScript versus pickle, instrução de cópia manual executada, dependência/versão exacta de m2cgen e validação numérica de equivalência online/offline: NÃO ENCONTRADO NO CÓDIGO | `backend/models_ml/exportar_modelo_js.py:1-16`; `frontend/lib/prever-local.ts:1-6` | NÃO ENCONTRADO NO CÓDIGO |
| 3.5 - avaliação | Ficheiro de resultados numéricos executados, scores completos por modelo e matrizes; CV; conjunto externo; threshold escolhido por validação clínica; especificidade/AUC-PR/Brier/calibração; relatório de testes/cobertura; validação com utilizadores/especialistas: NÃO ENCONTRADO NO CÓDIGO | `backend/models_ml/evaluate.py:18-56`; `backend/models_ml/train_model.py:54-119`; inventário | NÃO ENCONTRADO NO CÓDIGO |
| 3.6 - ética e privacidade | Consentimento, termos, política de privacidade/retention, anonimização, pedidos de acesso/eliminação, encriptação, papéis, auditoria, aprovação ética, autorização institucional, licença de dados e avaliação de equidade: NÃO ENCONTRADO NO CÓDIGO | Pesquisa no workspace; schema SQL e rotas citados em 3.6 | NÃO ENCONTRADO NO CÓDIGO |

## ALERTAS

| Facto | Valor exacto | Evidência (ficheiro:linha) | Estado (CONFIRMADO / INFERIDO / NÃO ENCONTRADO NO CÓDIGO) |
|---|---|---|---|
| Validade externa limitada | Dataset declarado sintético e derivado de literatura; não demonstra desempenho em pacientes reais. O código reconhece risco de a Logistic Regression reconstruir regra geradora | `backend/models_ml/train_model.py:86-96` | CONFIRMADO |
| Seleção no conjunto de teste | O mesmo hold-out é usado para comparar candidatos antes da escolha manual de XGBoost; estimativa pode ficar optimista | `backend/models_ml/train_model.py:54-78`; `backend/models_ml/train_model.py:80-104` | INFERIDO |
| Registos duplicados | 1 021 linhas repetidas exactas; sem deduplicação/agrupamento antes do split, risco de observações repetidas nos dois subconjuntos | `backend/data/stroke_risk_dataset.csv:1` (agregado); `backend/models_ml/preprocessing.py:65-89` | INFERIDO |
| SMOTE antes de escalar | Distâncias do SMOTE calculadas com idade não escalada e sintomas binários; pode influenciar sintéticos e produzir sintomas fraccionários | `backend/models_ml/train_model.py:58-69`; `backend/models_ml/train_model.py:25-29` | INFERIDO |
| Desequilíbrio não reflectido pela nota | Distribuição observada 35,08% / 64,92%; comentário do split descreve dataset como aproximadamente equilibrado | `backend/data/stroke_risk_dataset.csv:1` (agregado); `backend/models_ml/preprocessing.py:80-83` | CONFIRMADO |
| Limiar não coerente entre scripts | Preditor usa 0,10/0,90; `analyze_thresholds.py` discute 0,40/0,70; não há resultados gravados da análise | `backend/models_ml/predict.py:23-34`; `backend/models_ml/analyze_thresholds.py:1-5`; `backend/models_ml/analyze_thresholds.py:32-39` | CONFIRMADO |
| Esquema da BD incompleto para a API | API/INSERT incluem `equilibrio_alterado` e `visao_alterada`; migração 0004 vazia e migração 0001 não contém estas colunas. Uma BD construída só pelas migrações pode falhar no INSERT | `backend/api/routes.py:18-25`; `backend/database/queries.py:20-40`; `backend/database/migrations/0004.add befast columns.sql` (vazia) | INFERIDO |
| Resultados sem verificação | Não há métricas completas exportadas para texto; comentário de recall/AUC 1,0000 não substitui resultados guardados e auditáveis | `backend/models_ml/train_model.py:86-96`; `backend/models_ml/evaluate.py:42-56` | CONFIRMADO |
| Testes ausentes | Teste backend está vazio (0 bytes), sem testes frontend/integração/offline, CI ou cobertura localizada | `backend/tests/test_api.py` (vazio); inventário do workspace | CONFIRMADO |
| Privacidade de avaliações | API sem autenticação expõe histórico clínico; sem política de retenção/eliminação, encriptação em repouso ou isolamento por utilizador identificado | `backend/api/routes.py:112-125`; `backend/database/queries.py:54-68`; `backend/database/migrations/0001.create-avaliacoes-table.sql:2-35` | CONFIRMADO |
| Persistência local sem expiração | IndexedDB guarda payload e resultado; não há função de apagar ou prazo de retenção localizada | `frontend/lib/local-history.ts:1-61`; `frontend/lib/local-history.ts:63-170` | CONFIRMADO |
| Alegação de confidencialidade | UI declara “confidencial”, mas não foi encontrada evidência de consentimento, encriptação/identidade ou garantia operacional | `frontend/components/avc/welcome-screen.tsx:91-96`; pesquisa ética/privacidade | CONFIRMADO |
| Segredos e defaults de credenciais | `yoyo.ini` contém credenciais hardcoded; Compose contém defaults de credenciais; `GEMINI_API_KEY` e `DATABASE_URL` são variáveis referidas. Valores omitidos neste relatório | `backend/yoyo.ini:1-6`; `docker-compose.yml:8-11`; `backend/api/assistente.py:45-58`; `backend/database/db.py:7-17` | CONFIRMADO |
| Debug/integração de segurança | `app.run(..., debug=True)` no entrypoint de desenvolvimento; CORS global sem allowlist observável | `backend/app.py:8-23` | CONFIRMADO |
| Sincronização offline | Sync usa caminho relativo `/api/avaliar`, não `${API_BASE}`; pode enviar ao host frontend sem rewrite/proxy | `frontend/lib/local-history.ts:103-117`; `frontend/lib/avc.ts:186-193`; `frontend/next.config.mjs:1-60` | INFERIDO |
| Equivalência online/offline | Modelo offline é uma exportação manual separada; SHAP ausente offline e não há teste de paridade do score. A equivalência dos artefactos/decisões não está verificada | `backend/models_ml/exportar_modelo_js.py:1-16`; `frontend/lib/prever-local.ts:230-240`; testes ausentes | INFERIDO |
| Idades fora da distribuição de treino | Dados observados têm idades 18–90; entrada API aceita 1–129; predições fora da faixa observada não têm validação documentada | `backend/data/stroke_risk_dataset.csv:1` (agregado); `backend/api/routes.py:34-38` | INFERIDO |
| Contactos de emergência | Números 111/112 e atribuição CISP/INEMA estão explicitamente marcados pelo código como interpretação por confirmar com orientadora | `backend/api/mensagens.py:5-13`; `backend/api/mensagens.py:45-66` | CONFIRMADO |
| Credenciais do assistente | Perguntas são transmitidas ao Gemini; logging pode incluir a pergunta em caso de resposta truncada. Política de retenção do fornecedor não especificada | `backend/api/assistente.py:97-117` | CONFIRMADO |

## PERGUNTAS PARA O AUTOR

| Facto | Valor exacto | Evidência (ficheiro:linha) | Estado (CONFIRMADO / INFERIDO / NÃO ENCONTRADO NO CÓDIGO) |
|---|---|---|---|
| 1. Dataset | Qual é o URL, versão e licença exactos do dataset Kaggle e existe autorização para o uso pretendido? | `backend/models_ml/train_model.py:86-90` | NÃO ENCONTRADO NO CÓDIGO |
| 2. Verdade-terreno | Qual é a regra geradora exacta do rótulo `At Risk (Binary)` e que significado clínico tem a probabilidade percentual? | `backend/models_ml/preprocessing.py:31-35`; `backend/models_ml/train_model.py:86-96` | NÃO ENCONTRADO NO CÓDIGO |
| 3. Registos reais | Foram recolhidas avaliações de pessoas reais? Se sim, em que período, com que autorização e quantos casos positivos/negativos agregados? | `backend/database/migrations/0001.create-avaliacoes-table.sql:34` | NÃO ENCONTRADO NO CÓDIGO |
| 4. Inquérito | Existiu estudo/inquérito de conhecimento sobre AVC? Onde estão instrumento, amostra, escalas e análise agregada? | Inventário do workspace | NÃO ENCONTRADO NO CÓDIGO |
| 5. Histórico de desenvolvimento | Pode disponibilizar a raiz Git/remote e autorizar a consulta de commits, tags, branches e cronologia? | `.git` ausente na raiz analisada | NÃO ENCONTRADO NO CÓDIGO |
| 6. Aprovação ética | Houve aprovação de comité, autorização institucional ou consentimento informado? Qual protocolo/documento? | Pesquisa ética no workspace | NÃO ENCONTRADO NO CÓDIGO |
| 7. Validação clínica | Que profissionais e utilizadores validaram regras, thresholds, mensagens e números de emergência; com que protocolo e resultados? | `backend/api/mensagens.py:11-13`; `backend/models_ml/predict.py:23-27` | NÃO ENCONTRADO NO CÓDIGO |
| 8. Resultado de treino | Existem logs/resultados originais por modelo (métricas e matriz) que sustentem os comentários? Em que conjunto foram calculados? | `backend/models_ml/train_model.py:86-105` | NÃO ENCONTRADO NO CÓDIGO |
| 9. Threshold | Qual conjunto/critério justificou 0,10/0,90 e como se resolve a divergência com 0,40/0,70 do script de análise? | `backend/models_ml/predict.py:23-34`; `backend/models_ml/analyze_thresholds.py:1-5` | NÃO ENCONTRADO NO CÓDIGO |
| 10. Duplicados | Os 1 021 duplicados foram intencionais? Há um identificador de origem para agrupar antes do split? | Dataset agregado; `backend/models_ml/preprocessing.py:65-89` | NÃO ENCONTRADO NO CÓDIGO |
| 11. Migrações | Qual é a migração de produção que cria `equilibrio_alterado` e `visao_alterada` e índice `created_at`, já que os ficheiros 0002/0004 estão vazios? | `backend/database/migrations/0002.add-index-created-at.sql`; `backend/database/migrations/0004.add befast columns.sql` | NÃO ENCONTRADO NO CÓDIGO |
| 12. Equivalência do offline | Como foi gerado/copied o JS actualmente importado e há comparação automatizada de probabilidades com o pickle? | `backend/models_ml/exportar_modelo_js.py:18-20`; `frontend/lib/prever-local.ts:6` | NÃO ENCONTRADO NO CÓDIGO |
| 13. Privacidade e retenção | Qual prazo de conservação no servidor/dispositivo e quem pode aceder, apagar ou exportar uma avaliação? | `backend/database/migrations/0001.create-avaliacoes-table.sql:2-35`; `frontend/lib/local-history.ts:1-61` | NÃO ENCONTRADO NO CÓDIGO |
| 14. Segurança de deployment | Onde são terminados TLS e gestão de segredos, e quais controlos de acesso/logging estão activos em produção? | `backend/Dockerfile:10-11`; `backend/yoyo.ini:1-6`; `backend/app.py:1-23` | NÃO ENCONTRADO NO CÓDIGO |
| 15. População e equidade | Para que população/população etária/sexo/geografia o sistema foi validado e que análise de desempenho por subgrupo foi feita? | `backend/data/stroke_risk_dataset.csv:1`; `backend/models_ml/preprocessing.py:37-55` | NÃO ENCONTRADO NO CÓDIGO |

## FICHEIROS-CHAVE

| Facto | Valor exacto | Evidência (ficheiro:linha) | Estado (CONFIRMADO / INFERIDO / NÃO ENCONTRADO NO CÓDIGO) |
|---|---|---|---|
| 1. Pipeline e split | `backend/models_ml/preprocessing.py` - fonte de dados, renomeação, features/alvo, split | `backend/models_ml/preprocessing.py:1-104` | CONFIRMADO |
| 2. Treino e modelo seleccionado | `backend/models_ml/train_model.py` - algoritmos, parâmetros, SMOTE, escolha e bundle | `backend/models_ml/train_model.py:1-124` | CONFIRMADO |
| 3. Dataset | `backend/data/stroke_risk_dataset.csv` - dados de treino (70 000 × 18) | `backend/data/stroke_risk_dataset.csv:1` | CONFIRMADO |
| 4. Métricas | `backend/models_ml/evaluate.py` - métricas e comparação | `backend/models_ml/evaluate.py:1-56` | CONFIRMADO |
| 5. Threshold analysis | `backend/models_ml/analyze_thresholds.py` - limiares alternativos e análise não executada | `backend/models_ml/analyze_thresholds.py:1-54` | CONFIRMADO |
| 6. Predição backend | `backend/models_ml/predict.py` - artefacto, features e classificação | `backend/models_ml/predict.py:1-65` | CONFIRMADO |
| 7. Rotas API | `backend/api/routes.py` - validação, BE-FAST, resposta e histórico | `backend/api/routes.py:1-125` | CONFIRMADO |
| 8. Migração principal | `backend/database/migrations/0001.create-avaliacoes-table.sql` - schema inicial clínico | `backend/database/migrations/0001.create-avaliacoes-table.sql:1-35` | CONFIRMADO |
| 9. Migração sexo | `backend/database/migrations/0003.add sexo column.sql` - campo sexo e índice | `backend/database/migrations/0003.add sexo column.sql:1-7` | CONFIRMADO |
| 10. Queries/persistência | `backend/database/queries.py` - INSERT e SELECT histórico | `backend/database/queries.py:1-68` | CONFIRMADO |
| 11. Cliente e offline | `frontend/lib/avc.ts` - API, fallback e timeouts | `frontend/lib/avc.ts:1-275` | CONFIRMADO |
| 12. Preditor local | `frontend/lib/prever-local.ts` - regra, export JS e limiares offline | `frontend/lib/prever-local.ts:1-250` | CONFIRMADO |
| 13. Histórico local | `frontend/lib/local-history.ts` - IndexedDB e sincronização pendente | `frontend/lib/local-history.ts:1-170` | CONFIRMADO |
| 14. PWA | `frontend/next.config.mjs` - service worker e cache | `frontend/next.config.mjs:1-60` | CONFIRMADO |
| 15. Dependências/infraestrutura | `backend/requirements.txt`, `frontend/package.json`, `docker-compose.yml` - versões e serviços | `backend/requirements.txt:1-23`; `frontend/package.json:1-43`; `docker-compose.yml:1-40` | CONFIRMADO |




