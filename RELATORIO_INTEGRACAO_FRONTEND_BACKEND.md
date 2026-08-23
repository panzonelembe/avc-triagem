# 📋 RELATÓRIO COMPLETO: ANÁLISE DE INTEGRAÇÃO FRONTEND-BACKEND
**Projeto:** AVC-Triagem  
**Data:** 3 de Agosto de 2026  
**Escopo:** Análise completa de rotas, fluxos de dados e identificação de lacunas

---

## 📊 VISÃO GERAL DA ARQUITETURA

```
┌─────────────────────────────────────────────────────────────────┐
│                     FRONTEND (Next.js 16 / React 19)             │
│  ├─ Port: 3000 (dev) / Next.js default                         │
│  ├─ Linguagem: TypeScript                                        │
│  ├─ Styling: Tailwind CSS + Framer Motion (animações)          │
│  ├─ HTTP Client: SWR (stale-while-revalidate)                  │
│  └─ API Base: http://localhost:5000                            │
└─────────────────────────────────────────────────────────────────┘
                           ↕ HTTP REST
┌─────────────────────────────────────────────────────────────────┐
│                   BACKEND (Flask 3 / Python 3.11)                │
│  ├─ Port: 5000                                                  │
│  ├─ Entrypoint: app.py (create_app())                          │
│  ├─ CORS: Ativado globalmente (permite qualquer origem)        │
│  ├─ Blueprint: /api (url_prefix="/api")                        │
│  └─ Base URL para rotas: http://localhost:5000/api             │
└─────────────────────────────────────────────────────────────────┘
                           ↕ SQL
┌─────────────────────────────────────────────────────────────────┐
│            DATABASE (PostgreSQL 16 - via Docker)                 │
│  ├─ Container: avc_postgres                                     │
│  ├─ Port: 5432                                                  │
│  ├─ Tabela principal: avaliacoes                                │
│  └─ Library: psycopg2 (cursor factory: RealDictCursor)         │
└─────────────────────────────────────────────────────────────────┘
```

---

## 🔗 ROTAS IMPLEMENTADAS (Backend)

### ✅ ROTA 1: `POST /api/avaliar` - Registar Avaliação e Obter Resultado
**Arquivo:** `backend/api/routes.py` (linhas 26-69)  
**Status:** ✅ Implementada  
**Método HTTP:** POST

#### Requisição (Body - JSON):
```json
{
  "face_caida": boolean,
  "braco_fraco": boolean,
  "fala_alterada": boolean,
  "tempo_inicio_sintomas": "string",
  "age": integer (1-129),
  
  // 15 sintomas adicionais (todos boolean):
  "chest_pain": boolean,
  "shortness_of_breath": boolean,
  "irregular_heartbeat": boolean,
  "fatigue_weakness": boolean,
  "dizziness": boolean,
  "swelling_edema": boolean,
  "pain_neck_jaw_shoulder_back": boolean,
  "excessive_sweating": boolean,
  "persistent_cough": boolean,
  "nausea_vomiting": boolean,
  "high_blood_pressure": boolean,
  "chest_discomfort_activity": boolean,
  "cold_hands_feet": boolean,
  "snoring_sleep_apnea": boolean,
  "anxiety_feeling_of_doom": boolean
}
```

#### Validações no Backend:
- ✅ Todos os campos obrigatórios presentes (CAMPOS_OBRIGATORIOS)
- ✅ Campo 'age' é inteiro entre 1-129
- ✅ Body é JSON válido
- ❌ **LACUNA:** Sem validação de tipos (boolean verificado apenas implicitamente)
- ❌ **LACUNA:** Sem limite de taxa (rate limiting)
- ❌ **LACUNA:** Sem autenticação/autorização

#### Lógica de Negócio:
1. **Regra FAST (Prioridade 1):**
   ```
   if (face_caida OR braco_fraco OR fala_alterada) → resultado_risco = "emergencia_fast"
   ```
   - Fonte: `regra_fast`
   - Probabilidade: `null`

2. **Modelo ML (Se FAST negativo):**
   - Carrega: `backend/models_ml/modelo_final.pkl` (XGBoost)
   - Preprocessamento: StandardScaler aplicado ao 'age'
   - Saída: (resultado_risco, probabilidade)
   - Fonte: `modelo_ml`
   - Classificação:
     - `resultado_risco = "alto"` se probabilidade ≥ 0.90
     - `resultado_risco = "moderado"` se probabilidade ≥ 0.10
     - `resultado_risco = "baixo"` se probabilidade < 0.10

#### Resposta (HTTP 201 Created):
```json
{
  "id": integer,
  "resultado_risco": "emergencia_fast" | "alto" | "moderado" | "baixo",
  "probabilidade": float | null,
  "fonte_alerta": "regra_fast" | "modelo_ml",
  "mensagem": "string descritivo",
  "disclaimer": "string padrão"
}
```

#### Armazenamento em BD:
- Tabela: `avaliacoes`
- Colunas inseridas: Todos os campos recebidos + resultado_risco, probabilidade, fonte_alerta, created_at (automático)
- Função: `inserir_avaliacao()` (queries.py, linhas 18-56)

#### Fluxo Completo:
```
Frontend (POST /avaliar) 
    ↓
[Validação Flask] ← Verifica campos obrigatórios, age válido
    ↓
[Lógica FAST] ← Verifica face_caida, braco_fraco, fala_alterada
    ├─ SIM (FAST positivo) → resultado = "emergencia_fast"
    └─ NÃO → Chama modelo ML
           ↓
         [prever_risco()] 
           ├─ Carrega modelo_final.pkl
           ├─ Prepara features (ordem EXACTA)
           ├─ Preprocessa (StandardScaler no age)
           ├─ Prediz probabilidade
           └─ Classifica resultado (limiares)
    ↓
[Obtém Mensagem] ← mensagens.py[resultado_risco]
    ↓
[Insere em BD] ← database/queries.py[inserir_avaliacao]
    ↓
[Responde 201] ← JSON com resultado completo
```

---

### ✅ ROTA 2: `GET /api/historico` - Listar Histórico de Avaliações
**Arquivo:** `backend/api/routes.py` (linhas 72-92)  
**Status:** ✅ Implementada  
**Método HTTP:** GET

#### Parâmetros Query:
```
?limite=50  (default: 50, type: int)
```

#### Resposta (HTTP 200 OK):
```json
[
  {
    "id": integer,
    "face_caida": boolean,
    "braco_fraco": boolean,
    "fala_alterada": boolean,
    "tempo_inicio_sintomas": "string" | null,
    "age": integer,
    "resultado_risco": "emergencia_fast" | "alto" | "moderado" | "baixo",
    "probabilidade": float | null,
    "fonte_alerta": "regra_fast" | "modelo_ml",
    "created_at": "ISO 8601 timestamp",
    "mensagem": "string descritivo" // ← Adicionada no backend antes de enviar
  },
  ...
]
```

#### Lógica:
- Ordem: DESC por created_at (mais recentes primeiro)
- Limite: Máximo 50 registos por default
- Mensagem: Obtida via `obter_mensagem(resultado_risco)` para cada registo
- ❌ **LACUNA:** Sem paginação (offset/page)
- ❌ **LACUNA:** Sem filtragem (por data, resultado, age)
- ❌ **LACUNA:** Sem autenticação (deveria filtrar por utilizador?)

#### Função BD: `listar_historico()` (queries.py, linhas 79-94)
- SELECT com todas as colunas
- ORDER BY created_at DESC
- LIMIT aplicado

---

### ✅ ROTA 3: `GET /health` - Health Check
**Arquivo:** `backend/app.py` (linhas 14-16)  
**Status:** ✅ Implementada  
**Método HTTP:** GET

#### Resposta (HTTP 200):
```json
{"status": "ok"}
```

#### Uso: 
- Docker health check no docker-compose.yml
- Verificar se backend está pronto

#### ❌ **LACUNA:** Sem verificação de estado da BD

---

## 🔀 FLUXO DE CHAMADAS DO FRONTEND

### 📱 Componentes e Suas Funções

#### **1. `app/page.tsx` - Orquestrador Principal**
- Gerencia estado global da aplicação
- Telas disponíveis:
  - `"welcome"` - Inicial
  - `"wizard"` - Formulário
  - `"loading"` - Spinner
  - `"result"` - Resultado avaliação
  - `"history"` - Histórico
  - `"dashboard"` - Painel estatístico

#### **2. `components/avc/wizard-screen.tsx` - Formulário**
- 5 passos de preenchimento:
  1. Sinais FAST (3 perguntas)
  2. Coração e Circulação (5 perguntas)
  3. Respiração e Energia (5 perguntas)
  4. Outros Sinais (5 perguntas)
  5. Idade (1 campo)
- Validação local:
  - Age entre 1-129
  - Todos os booleanos presentes
- Chamada: `onSubmit()` → dispara `runAssessment()`

#### **3. `lib/avc.ts` - Funções HTTP**
```typescript
// Função: submitAssessment(state: WizardState)
// POST http://localhost:5000/api/avaliar
// Header: Content-Type: application/json
// Body: Payload validado (veja abaixo)
// Retorna: AssessmentResult (id, resultado_risco, probabilidade, mensagem, disclaimer)
// Erro: Throw Error se HTTP não 200

// Função: fetchHistory()
// GET http://localhost:5000/api/historico
// Sem headers customizados
// Retorna: Array[HistoryEntry]
// Erro: Throw Error se HTTP não 200
```

#### **4. `lib/use-history.ts` - Hook SWR**
```typescript
// Hook para fetch reativo do histórico
// usa fetchHistory() internamente
// Cache key: "avc-historico"
// Opcões:
//   - revalidateOnFocus: false
//   - shouldRetryOnError: false
// Retorna: { history, isLoading, error, reload }
```

#### **5. `components/avc/result-screen.tsx` - Resultado**
- Mostra resultado_risco em card colorido
- Exibe mensagem e disclaimer
- Mostra RadialGauge se probabilidade !== null
- Botões:
  - "Nova Avaliação" → resetar wizard
  - "Histórico" → navigate("history")
  - "Painel" → navigate("dashboard")

#### **6. `components/avc/history-screen.tsx` - Histórico**
- Chama `useHistory()`
- Mostra loading, erro ou lista de HistoryItem
- Cada item mostra:
  - Risk badge (colorido)
  - Data (formatada pt-PT)
  - Idade
  - Fonte (IA ou Regra FAST)
  - Mensagem (expansível)

#### **7. `components/avc/dashboard-screen.tsx` - Painel**
- Chama `useHistory()`
- Mostra 3 StatCards:
  - Total de avaliações
  - Contagem de alto risco + emergência
  - Risco mais comum
- Gráficos:
  - PieChart: Distribuição por resultado_risco
  - AreaChart: Timeline de avaliações por dia
- ❌ **LACUNA:** Sem API de dados agregados (calcula no frontend)

---

## 📡 MAPEAMENTO DE CHAMADAS HTTP

### ✅ Chamada 1: Submit Avaliação
```
Frontend File: lib/avc.ts
Function: submitAssessment(state: WizardState)
├─ Método: POST
├─ URL: http://localhost:5000/api/avaliar
├─ Header: Content-Type: application/json
├─ Body: WizardState transformado via buildPayload()
│         └─ Todos os campos booleanos + age (numérico)
└─ Resposta: AssessmentResult
   ├─ id (número da avaliação)
   ├─ resultado_risco ("emergencia_fast"|"alto"|"moderado"|"baixo")
   ├─ probabilidade (null ou float 0-1)
   ├─ fonte_alerta ("regra_fast"|"modelo_ml")
   ├─ mensagem (string descritivo)
   └─ disclaimer (string padrão)

Triggerado por:
- app/page.tsx → runAssessment() ← wizard-screen.tsx → onSubmit()

Após sucesso:
- Armazena result no state
- Recarrega histórico via useHistory().reload()
- Navega para "result"
- Exibe em result-screen.tsx

Tratamento de erro:
- Captura em try-catch
- Armazena em submitError
- Navega para ErrorState
```

### ✅ Chamada 2: Fetch Histórico
```
Frontend File: lib/avc.ts / lib/use-history.ts
Function: fetchHistory() ← useHistory() hook
├─ Método: GET
├─ URL: http://localhost:5000/api/historico
├─ Query Params: (nenhum, usa default limite=50)
└─ Resposta: Array[HistoryEntry]
   └─ Mesmo objeto que /api/avaliar retorna (id, created_at adicionado)

Triggerado por:
- Carregamento automático via hook SWR
- Recarregamento manual: reload()
  ├─ Após submit avaliação
  ├─ Ao navegar para "history"
  └─ Ao navegar para "dashboard"

Usado em:
- history-screen.tsx ← lista avaliações anteriores
- dashboard-screen.tsx ← calcula estatísticas
- Sempre que useHistory() é chamado

Comportamento SWR:
- Cache persistente durante sessão
- Sem revalidação ao focar janela
- Sem retry automático em erro
```

### ✅ Chamada 3: Health Check (Implícita)
```
Frontend File: Não chamada diretamente pelo frontend
Backend File: app.py linha 14-16
├─ Método: GET
├─ URL: http://localhost:5000/health
└─ Resposta: {"status": "ok"}

Uso: Somente pelo Docker Compose
```

---

## 🗄️ ESTRUTURA DE DADOS

### 📄 Tabela: `avaliacoes`
**Arquivo Definição:** `backend/database/migrations/0001.create-avaliacoes-table.sql`

```sql
CREATE TABLE avaliacoes (
    id SERIAL PRIMARY KEY,
    
    -- FAST Criteria (Regra Clínica)
    face_caida BOOLEAN NOT NULL DEFAULT FALSE,
    braco_fraco BOOLEAN NOT NULL DEFAULT FALSE,
    fala_alterada BOOLEAN NOT NULL DEFAULT FALSE,
    tempo_inicio_sintomas VARCHAR(50),
    
    -- 15 Sintomas (Features ML)
    chest_pain BOOLEAN NOT NULL DEFAULT FALSE,
    shortness_of_breath BOOLEAN NOT NULL DEFAULT FALSE,
    irregular_heartbeat BOOLEAN NOT NULL DEFAULT FALSE,
    fatigue_weakness BOOLEAN NOT NULL DEFAULT FALSE,
    dizziness BOOLEAN NOT NULL DEFAULT FALSE,
    swelling_edema BOOLEAN NOT NULL DEFAULT FALSE,
    pain_neck_jaw_shoulder_back BOOLEAN NOT NULL DEFAULT FALSE,
    excessive_sweating BOOLEAN NOT NULL DEFAULT FALSE,
    persistent_cough BOOLEAN NOT NULL DEFAULT FALSE,
    nausea_vomiting BOOLEAN NOT NULL DEFAULT FALSE,
    high_blood_pressure BOOLEAN NOT NULL DEFAULT FALSE,
    chest_discomfort_activity BOOLEAN NOT NULL DEFAULT FALSE,
    cold_hands_feet BOOLEAN NOT NULL DEFAULT FALSE,
    snoring_sleep_apnea BOOLEAN NOT NULL DEFAULT FALSE,
    anxiety_feeling_of_doom BOOLEAN NOT NULL DEFAULT FALSE,
    
    -- Metadata
    age INTEGER NOT NULL,
    
    -- Resultados (Output)
    resultado_risco VARCHAR(20) NOT NULL,   -- baixo|moderado|alto|emergencia_fast
    probabilidade FLOAT,                     -- 0.0 a 1.0, NULL se FAST
    fonte_alerta VARCHAR(20) NOT NULL,       -- modelo_ml|regra_fast
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
```

**Total de Colunas:** 24
- 3 FAST + 1 tempo = 4 colunas
- 15 sintomas = 15 colunas
- 1 age = 1 coluna
- Resultado + probabilidade + fonte + timestamp = 4 colunas

---

## 🤖 MODELO DE MACHINE LEARNING

**Arquivo:** `backend/models_ml/predict.py`

### Características do Modelo:
- **Tipo:** XGBoost (Classificador Binário)
- **Artefacto:** `modelo_final.pkl` (joblib)
- **Features esperadas:** 15 (SYMPTOM_COLUMNS)
  ```python
  SYMPTOM_COLUMNS = [
      "chest_pain", "shortness_of_breath", "irregular_heartbeat",
      "fatigue_weakness", "dizziness", "swelling_edema",
      "pain_neck_jaw_shoulder_back", "excessive_sweating",
      "persistent_cough", "nausea_vomiting", "high_blood_pressure",
      "chest_discomfort_activity", "cold_hands_feet",
      "snoring_sleep_apnea", "anxiety_feeling_of_doom"
  ]
  ```
- **Feature Adicional:** age (via preprocessador StandardScaler)
- **Preprocessamento:** ColumnTransformer com StandardScaler no 'age'

### Função Principal: `prever_risco(dados: dict) → (resultado_risco, probabilidade)`
```python
1. Extrai 15 sintomas + age do payload validado
2. Cria DataFrame com ordem EXACTA de features
3. Aplica preprocessador (StandardScaler no age)
4. Chama model.predict_proba() → retorna [classe_0, classe_1]
5. Toma probabilidade da classe_1 (risco AVC)
6. Classifica baseado em limiares:
   - ≥ 0.90 → "alto"
   - ≥ 0.10 → "moderado"
   - < 0.10 → "baixo"
7. Retorna (resultado_risco, probabilidade arredondada a 4 casas decimais)
```

### Limiares de Decisão (Ajustáveis):
```python
LIMIAR_ALTO = 0.90       # Probabilidade para "alto"
LIMIAR_MODERADO = 0.10   # Probabilidade para "moderado"
# Abaixo de 0.10 → "baixo"
```

### ❌ LACUNAS:
- Sem versionamento de modelo
- Sem logging de predições para auditoria
- Sem verificação de OOD (Out Of Distribution)
- **CRÍTICO:** Se modelo_final.pkl não existir, toda a rota falha (ImportError em runtime)

---

## 🎨 MAPEAMENTO DE TIPOS (Frontend)

**Arquivo:** `frontend/lib/avc.ts`

```typescript
// Níveis de Risco
type RiskLevel = "emergencia_fast" | "alto" | "moderado" | "baixo"

// Fonte da Avaliação
type AlertSource = "regra_fast" | "modelo_ml"

// Campos Booleanos (18 total)
type BooleanField = 
  // FAST (3)
  | "face_caida" | "braco_fraco" | "fala_alterada"
  // Coração (5)
  | "chest_pain" | "irregular_heartbeat" | "high_blood_pressure"
  | "chest_discomfort_activity" | "cold_hands_feet"
  // Respiração (5)
  | "shortness_of_breath" | "fatigue_weakness" | "snoring_sleep_apnea"
  | "persistent_cough" | "excessive_sweating"
  // Outros (5)
  | "dizziness" | "swelling_edema" | "pain_neck_jaw_shoulder_back"
  | "nausea_vomiting" | "anxiety_feeling_of_doom"

// Estado do Formulário
interface WizardState {
  [key in BooleanField]: boolean
  tempo_inicio_sintomas: string
  age: number | ""
}

// Resultado da Avaliação
interface AssessmentResult {
  resultado_risco: RiskLevel
  mensagem: string
  probabilidade: number | null
  fonte_alerta: AlertSource
  disclaimer: string
}

// Entrada do Histórico
interface HistoryEntry extends AssessmentResult {
  id?: number | string
  created_at: string
  age: number
}

// Configuração Visual
interface RiskConfig {
  level: RiskLevel
  label: string          // ex: "Emergência"
  short: string          // ex: "Emergência"
  color: string          // CSS variable
  soft: string           // soft background
  fg: string             // foreground color
}
```

### Mapeamento RiskConfig (Cores e Labels):
```typescript
emergencia_fast: {
  label: "Emergência",
  short: "Emergência",
  color: var(--risk-emergency),
  soft: var(--risk-emergency-soft),
  fg: var(--risk-emergency-foreground)
}
alto: {
  label: "Risco Alto",
  short: "Alto",
  color: var(--risk-high),
  soft: var(--risk-high-soft),
  fg: var(--risk-high-foreground)
}
moderado: {
  label: "Risco Moderado",
  short: "Moderado",
  color: var(--risk-moderate),
  soft: var(--risk-moderate-soft),
  fg: var(--risk-moderate-foreground)
}
baixo: {
  label: "Risco Baixo",
  short: "Baixo",
  color: var(--risk-low),
  soft: var(--risk-low-soft),
  fg: var(--risk-low-foreground)
}
```

---

## 🔐 SEGURANÇA E INTEGRAÇÃO

### ✅ O que está configurado:
1. **CORS:** Ativado globalmente em `backend/app.py`
   ```python
   CORS(app)  # Aceita requisições de qualquer origem
   ```

2. **Validação de Entrada:**
   - Campos obrigatórios verificados
   - Tipo age verificado (int 1-129)
   - Body JSON validado

3. **Erro Handling:**
   - JSON inválido → 400
   - Campos em falta → 400
   - Age inválido → 400
   - Sucesso → 201
   - Erro interno → 500 (não tratado especificamente)

### ❌ O que FALTA:
1. **Autenticação:**
   - Sem login/logout
   - Sem tokens (JWT)
   - Sem user context
   - ⚠️ Qualquer um pode aceder a /api/historico

2. **Autorização:**
   - Sem verificação de quem criou avaliação
   - Sem roles/permissions

3. **Rate Limiting:**
   - Sem limite de requisições por IP/user
   - Sem throttling

4. **Validação Avançada:**
   - Sem tipagem rigorosa de boolean
   - Sem sanitização de strings
   - Sem validação de tamanho de payload

5. **CORS:**
   - Aceita qualquer origem (security risk)
   - Deveria ser `CORS(app, origins=["http://localhost:3000"])`

6. **Logging/Auditoria:**
   - Sem logging de requisições
   - Sem rastreamento de mudanças
   - Sem alertas de atividade suspeita

---

## 📊 ROTAS EXPOSTAS - RESUMO FINAL

| METHOD | Route | Status | Frontend | BD | ML | Autenticação |
|--------|-------|--------|----------|----|----|--------------|
| POST | /api/avaliar | ✅ | submitAssessment() | ✅ | ✅ | ❌ |
| GET | /api/historico | ✅ | fetchHistory() | ✅ | ❌ | ❌ |
| GET | /health | ✅ | Não | ❌ | ❌ | ❌ |

---

## 🚨 LACUNAS IDENTIFICADAS

### Críticas (Impactam Funcionalidade):
1. ❌ **Sem testes automatizados** (`tests/test_api.py` está vazio)
2. ❌ **Sem validação de tipos no backend** (boolean não verificado explicitamente)
3. ❌ **Modelo ML não versionado** (sem tag de versão no pickle)
4. ❌ **Sem tratamento de erro se modelo_final.pkl não existir**
5. ❌ **Dashboard calcula agregações no frontend** (deveria ter endpoint `/api/dashboard` ou `/api/stats`)

### Segurança:
6. ❌ **Sem autenticação/autorização**
7. ❌ **CORS aberto para todas as origens**
8. ❌ **Sem rate limiting**
9. ❌ **Sem validação de payload size**
10. ❌ **Sem sanitização de input**

### Usabilidade Backend:
11. ❌ **Sem paginação em /api/historico** (sempre top 50)
12. ❌ **Sem filtragem em /api/historico** (por data, resultado, idade)
13. ❌ **Sem busca/search**
14. ❌ **Sem exportação (CSV, PDF)**
15. ❌ **Health check não valida BD**

### Observabilidade:
16. ❌ **Sem logging estruturado**
17. ❌ **Sem métricas (Prometheus)**
18. ❌ **Sem rastreamento de erros (Sentry)**
19. ❌ **Sem logs de auditoria**
20. ❌ **Sem monitoring do modelo ML**

### Frontend:
21. ❌ **Dashboard sem dados agregados do backend**
22. ❌ **Sem cache strategy explícita (além do SWR padrão)**
23. ❌ **Sem offline support**
24. ❌ **Sem retry logic personalizado**

---

## 🔧 COMO UNIR BACKEND E FRONTEND - GUIA PRÁTICO

### Pré-requisitos:
```bash
# Terminal 1: Backend
cd /home/noelmy/Documentos/avc-triagem
docker-compose up

# Terminal 2: Frontend
cd frontend
npm install  # ou pnpm install
npm run dev  # Port 3000
```

### Verificar Conexão:
```bash
# Terminal: Verificar Backend operacional
curl http://localhost:5000/health
# Resposta esperada: {"status":"ok"}

# Terminal: Verificar CORS
curl -X GET http://localhost:5000/api/historico -H "Origin: http://localhost:3000"
# Sem erro CORS = ✅ Funcionando
```

### Fluxo Completo de Teste:
```
1. Abrir http://localhost:3000
2. Clicar "Iniciar"
3. Preencher formulário (todas perguntas)
4. Clicar "Avaliar"
5. Observar:
   - Loading spinner por mínimo 1.8s
   - Resultado exibido com card colorido
   - Mensagem descritiva
   - Gauge com probabilidade (se ML)
6. Clicar "Histórico"
7. Verificar avaliação listad (mais recente no topo)
8. Clicar "Painel"
9. Ver gráficos com 1 item
```

---

## 📝 RECOMENDAÇÕES DE MELHORIAS (Por Prioridade)

### 🔴 Prioridade Alta (Implementar Imediatamente):
1. **Testes Automatizados** - Adicionar testes em `test_api.py`
   ```bash
   python -m pytest backend/tests/ -v
   ```

2. **Autenticação Básica** (JWT + Flask-JWT-Extended)
   - Adicionar login endpoint
   - Verificar token em cada rota
   - Filtrar histórico por user_id

3. **Validação Rigorosa** (Pydantic ou similiar)
   ```python
   from pydantic import BaseModel, validator
   class AvaliacaoRequest(BaseModel):
       face_caida: bool
       braco_fraco: bool
       fala_alterada: bool
       age: int = Field(gt=0, le=129)
       # ... resto dos campos
   ```

4. **Rate Limiting** (Flask-Limiter)
   ```python
   from flask_limiter import Limiter
   limiter = Limiter(app, key_func=lambda: request.remote_addr)
   @api_bp.route("/avaliar", methods=["POST"])
   @limiter.limit("10/minute")
   def avaliar():
       ...
   ```

### 🟠 Prioridade Média (Implementar em Breve):
5. **Dashboard endpoint** - `/api/stats` ou `/api/dashboard/summary`
   - Retorna: { total, alto_risco_count, moderado_count, ... }
   - Evita cálculos no frontend

6. **Paginação** - Adicionar offset/page/page_size a `/api/historico`

7. **Logging Estruturado** - Python logging com JSON formatter

8. **Error Tracking** - Integrar Sentry para capturar exceções

### 🟡 Prioridade Baixa (Melhorias Futuras):
9. **Exportação** - Endpoint POST `/api/export` (CSV/PDF)
10. **Busca Avançada** - Filtros por data, resultado, idade
11. **Modelo ML Versionado** - MLflow ou DVC para versionamento
12. **Cache Redis** - Cachear histórico completo
13. **Webhooks** - Notificar sistemas externos em emergência
14. **Multi-language** - i18n para UI e mensagens

---

## 📦 STACK TECNOLÓGICO RESUMO

### Frontend:
- **Framework:** Next.js 16
- **UI Library:** React 19
- **Linguagem:** TypeScript 5.7
- **Styling:** Tailwind CSS 4 + Framer Motion
- **HTTP:** SWR 2
- **Components:** shadcn/ui (customizados)
- **Icons:** Lucide React
- **Charts:** Recharts

### Backend:
- **Framework:** Flask 3
- **CORS:** flask-cors
- **Ambiente:** python-dotenv
- **DB:** PostgreSQL 16 + psycopg2
- **Migrations:** yoyo-migrations
- **ML:** pandas + numpy + scikit-learn + XGBoost
- **Serialização Models:** joblib

### Infrastructure:
- **Containerização:** Docker + Docker Compose
- **Orchestração:** docker-compose.yml
- **Volumes:** postgres_data (persistência)

---

## 🎯 CHECKLIST DE INTEGRAÇÃO

- [x] Backend expõe 2 rotas principais (POST /api/avaliar, GET /api/historico)
- [x] Frontend consome ambas as rotas via HTTP
- [x] CORS configurado
- [x] Validação básica existe
- [x] Modelo ML integrado
- [x] Histórico persistido na BD
- [x] UI responde aos dados de BE
- [ ] Testes automatizados
- [ ] Autenticação implementada
- [ ] Rate limiting implementado
- [ ] Logging estruturado
- [ ] Documentação de API (Swagger/OpenAPI)
- [ ] Monitoramento em produção

---

## 📞 CONTATOS E REFERÊNCIAS

- **Documentação Backend Routes:** `backend/api/routes.py`
- **Documentação Modelos:** `backend/models_ml/predict.py`
- **Documentação Frontend API:** `frontend/lib/avc.ts`
- **Docker Compose Config:** `docker-compose.yml`
- **Migrações DB:** `backend/database/migrations/`

---

**FIM DO RELATÓRIO**  
*Análise completa realizada em 3 de Agosto de 2026*
