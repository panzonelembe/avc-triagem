# 🗺️ DIAGRAMA ARQUITETURAL DETALHADO + CHECKLIST

## 1. FLUXO DE DADOS COMPLETO

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              APLICAÇÃO AVC-TRIAGEM                           │
│                                                                               │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                    INTERFACE DO UTILIZADOR (UI)                      │  │
│  │                      Frontend: Next.js/React/TS                      │  │
│  │  ┌────────────┬──────────────┬────────────────┬────────────────┐   │  │
│  │  │  Welcome   │   Wizard     │    Result      │   History      │   │  │
│  │  │  Screen    │   Screen     │    Screen      │   Dashboard    │   │  │
│  │  │            │   (5 steps)  │                │                │   │  │
│  │  └────────────┴──────────────┴────────────────┴────────────────┘   │  │
│  │                                 ↓                                    │  │
│  │  ┌──────────────────────────────────────────────────────────────┐  │  │
│  │  │              HTTP CLIENT FUNCTIONS (lib/avc.ts)              │  │  │
│  │  │                                                              │  │  │
│  │  │  ┌─────────────────────┐  ┌──────────────────────────────┐ │  │  │
│  │  │  │  submitAssessment() │  │  fetchHistory()              │ │  │  │
│  │  │  │  ▼                  │  │  ▼                           │ │  │  │
│  │  │  │  POST /api/avaliar  │  │  GET /api/historico          │ │  │  │
│  │  │  │  Body: WizardState  │  │  Query: ?limite=50           │ │  │  │
│  │  │  │  201 Created        │  │  200 OK                      │ │  │  │
│  │  │  └─────────────────────┘  └──────────────────────────────┘ │  │  │
│  │  └──────────────┬──────────────────────────────┬────────────────┘  │  │
│  └─────────────────┼──────────────────────────────┼────────────────────┘  │
│                    │ HTTP POST/GET                │                        │
│                    │ Port 5000                    │                        │
│                    ↓                              ↓                        │
│  ┌─────────────────────────────────────────────────────────────────────┐  │
│  │                      FLASK API BACKEND                              │  │
│  │                    (backend/api/routes.py)                          │  │
│  │                                                                     │  │
│  │  ┌──────────────────────────┐  ┌──────────────────────────────┐   │  │
│  │  │  POST /api/avaliar       │  │  GET /api/historico          │   │  │
│  │  │                          │  │                              │   │  │
│  │  │  1. Validação Payload    │  │  1. Fetch últimas 50         │   │  │
│  │  │     - Campos obrigatórios│  │     ✓ ORDER BY created_at    │   │  │
│  │  │     - Age (1-129)        │  │     ✓ DESC                   │   │  │
│  │  │     - JSON format        │  │                              │   │  │
│  │  │                          │  │  2. Adiciona mensagem        │   │  │
│  │  │  2. Aplica Regra FAST   │  │     via obter_mensagem()     │   │  │
│  │  │     if (face_caida OR   │  │                              │   │  │
│  │  │         braco_fraco OR  │  │  3. Retorna JSON             │   │  │
│  │  │         fala_alterada)  │  │                              │   │  │
│  │  │     ├─→ "emergencia_fast"│  │  ❌ FALTA:                   │   │  │
│  │  │     │   probabilidade=NULL  │  │  - Paginação              │   │  │
│  │  │     │   fonte="regra_fast"  │  │  - Filtragem              │   │  │
│  │  │     └─→ Não dispara ML  │  │  - Autenticação            │   │  │
│  │  │     else                │  └──────────────────────────────┘   │  │
│  │  │     ├─→ Chama ML Model  │                                     │  │
│  │  │                          │  ┌──────────────────────────────┐   │  │
│  │  │  3. Obtém Resultado     │  │  GET /health                 │   │  │
│  │  │     prever_risco(dados) │  │  Retorna: {"status":"ok"}    │   │  │
│  │  │     ↓                    │  │  Usado por: docker healthcheck   │  │
│  │  │     (ver bloco ML abaixo)│  └──────────────────────────────┘   │  │
│  │  │                          │                                     │  │
│  │  │  4. Obtém Mensagem      │                                     │  │
│  │  │     mensagens.py        │                                     │  │
│  │  │     resultado_risco →   │                                     │  │
│  │  │     mensagem descritiva │                                     │  │
│  │  │                          │                                     │  │
│  │  │  5. Insere em BD        │                                     │  │
│  │  │     inserir_avaliacao() │                                     │  │
│  │  │                          │                                     │  │
│  │  │  6. Retorna 201 JSON    │                                     │  │
│  │  │     ✓ id                │                                     │  │
│  │  │     ✓ resultado_risco   │                                     │  │
│  │  │     ✓ probabilidade     │                                     │  │
│  │  │     ✓ fonte_alerta      │                                     │  │
│  │  │     ✓ mensagem          │                                     │  │
│  │  │     ✓ disclaimer        │                                     │  │
│  │  └──────────────────────────┘                                     │  │
│  └─────────────────┬──────────────────────────────┬───────────────────┘  │
│                    │ SQL INSERT/SELECT            │                      │
│                    │ psycopg2 RealDictCursor      │                      │
│                    ↓                              ↓                      │
│  ┌─────────────────────────────────────────────────────────────────────┐  │
│  │                  POSTGRESQL DATABASE (Port 5432)                   │  │
│  │                                                                     │  │
│  │  ┌──────────────────────────────────────────────────────────────┐  │  │
│  │  │ Tabela: avaliacoes                                           │  │  │
│  │  │ ─────────────────────────────────────────────────────────────  │  │  │
│  │  │ id (SERIAL PK)                                               │  │  │
│  │  │ face_caida, braco_fraco, fala_alterada (BOOLEAN)            │  │  │
│  │  │ tempo_inicio_sintomas (VARCHAR)                              │  │  │
│  │  │ chest_pain, shortness_of_breath, ... (15× BOOLEAN)          │  │  │
│  │  │ age (INTEGER)                                                │  │  │
│  │  │ resultado_risco (VARCHAR: baixo|moderado|alto|emergencia_f) │  │  │
│  │  │ probabilidade (FLOAT nullable)                               │  │  │
│  │  │ fonte_alerta (VARCHAR: regra_fast|modelo_ml)                │  │  │
│  │  │ created_at (TIMESTAMP DEFAULT NOW())                         │  │  │
│  │  └──────────────────────────────────────────────────────────────┘  │  │
│  │                                                                     │  │
│  │  Total: 24 colunas                                                 │  │
│  │  Volume: ~1 registo por resultado de avaliação                     │  │
│  └─────────────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. FLUXO DO MODELO DE MACHINE LEARNING

```
┌────────────────────────────────────────────────────────────────────────┐
│                  SUBSISTEMA: PREDIÇÃO DE RISCO (ML)                    │
│                     Arquivo: predict.py                                 │
│                                                                        │
│  Input do Backend (a partir de /api/avaliar):                         │
│  ─────────────────                                                   │
│  {                                                                    │
│    "age": int (1-129),                                               │
│    "chest_pain": bool,                                               │
│    "shortness_of_breath": bool,                                      │
│    ... 13 mais sintomas ...                                          │
│  }                                                                    │
│        ↓                                                              │
│  ┌─────────────────────────────────────────────────────────────┐    │
│  │ Função: prever_risco(dados)                                │    │
│  │                                                             │    │
│  │ 1. Carrega modelo_final.pkl via joblib                    │    │
│  │    (feito uma vez no módulo import)                        │    │
│  │    Contém:                                                 │    │
│  │    ├─ model (XGBoost classifier)                           │    │
│  │    ├─ preprocessor (ColumnTransformer)                     │    │
│  │    ├─ feature_columns (ordem das features)                │    │
│  │    └─ model_name (metadata)                               │    │
│  │                                                             │    │
│  │ 2. Extrai 15 features esperadas (ordem EXACTA):           │    │
│  │    chest_pain, shortness_of_breath, irregular_heartbeat,  │    │
│  │    fatigue_weakness, dizziness, swelling_edema,           │    │
│  │    pain_neck_jaw_shoulder_back, excessive_sweating,       │    │
│  │    persistent_cough, nausea_vomiting, high_blood_pressure,│    │
│  │    chest_discomfort_activity, cold_hands_feet,            │    │
│  │    snoring_sleep_apnea, anxiety_feeling_of_doom           │    │
│  │                                                             │    │
│  │ 3. Cria DataFrame com features (1 linha)                  │    │
│  │    pd.DataFrame([{col1: val1, col2: val2, ...}])          │    │
│  │                                                             │    │
│  │ 4. Aplica preprocessador (StandardScaler no 'age')        │    │
│  │    X_transformado = preprocessor.transform(X)             │    │
│  │                                                             │    │
│  │ 5. Prediz probabilidade (XGBoost)                         │    │
│  │    predict_proba() → [prob_classe_0, prob_classe_1]       │    │
│  │    Usa: prob_classe_1 (probabilidade de risco AVC)        │    │
│  │                                                             │    │
│  │ 6. Classifica baseado em limiares:                        │    │
│  │    ┌─ LIMIAR_ALTO = 0.90 ─→ resultado = "alto"           │    │
│  │    ├─ LIMIAR_MODERADO = 0.10                             │    │
│  │    │  ├─ prob ≥ 0.90 → "alto"                             │    │
│  │    │  ├─ prob ≥ 0.10 → "moderado"                         │    │
│  │    │  └─ prob < 0.10 → "baixo"                            │    │
│  │    └─                                                      │    │
│  │                                                             │    │
│  │ 7. Arredonda probabilidade a 4 casas decimais             │    │
│  │    round(0.6234567, 4) → 0.6235                           │    │
│  │                                                             │    │
│  │ 8. Retorna tuple (resultado_risco, probabilidade)         │    │
│  └─────────────────────────────────────────────────────────────┘    │
│        ↓                                                              │
│  Output para Backend:                                                │
│  ("moderado", 0.4523)                                               │
│  ou ("alto", 0.9234)                                                │
│  ou ("baixo", 0.0812)                                               │
│                                                                        │
│  ❌ CRÍTICO: Se modelo_final.pkl não existir →                       │
│     joblib.load() falha → ImportError → rota inteira quebra         │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 3. FLUXO DA REGRA CLÍNICA FAST

```
┌──────────────────────────────────────────────────────────────┐
│              CRITÉRIO FAST (Face-Arm-Speech-Time)           │
│                    PRIORIDADE SOBRE ML                       │
│                                                              │
│  Input: face_caida, braco_fraco, fala_alterada (booleans)  │
│                                                              │
│  Lógica:                                                     │
│  ┌─────────────────────────────────────────────────────┐   │
│  │ if (face_caida OR braco_fraco OR fala_alterada):   │   │
│  │   resultado_risco = "emergencia_fast"               │   │
│  │   probabilidade = NULL                              │   │
│  │   fonte_alerta = "regra_fast"                       │   │
│  │   ✓ PULA O MODELO ML COMPLETAMENTE                 │   │
│  │ else:                                                │   │
│  │   Chama prever_risco() (veja acima)                │   │
│  │   resultado_risco = classificação ML                │   │
│  │   probabilidade = valor do modelo                   │   │
│  │   fonte_alerta = "modelo_ml"                        │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                              │
│  Propósito:                                                  │
│  - Triagem ultra-rápida para casos emergentes              │
│  - Alinha com protocolo clínico internacional              │
│  - Recomendação: Emergência 999 imediata                   │
│                                                              │
│  Resultado → Mensagem:                                       │
│  "Sinais compatíveis com AVC detectados (critério FAST ... │
│   Procure atendimento de EMERGÊNCIA imediatamente"        │
└──────────────────────────────────────────────────────────────┘
```

---

## 4. INTEGRAÇÕES E DEPENDÊNCIAS

```
┌─────────────────────────────────────────────────┐
│          DEPENDÊNCIAS FRONTEND                  │
│                                                  │
│  Core:                                           │
│  ├─ next@16.2.6                                │
│  ├─ react@19                                    │
│  └─ typescript@5.7.3                           │
│                                                  │
│  HTTP & State:                                  │
│  ├─ swr@2.4.2 (fetch com cache)                │
│  └─ framer-motion@12.43.0 (animações)          │
│                                                  │
│  UI:                                            │
│  ├─ tailwindcss@4.3.3                          │
│  ├─ @base-ui/react@1.5.0                       │
│  ├─ lucide-react@1.16.0 (icons)                │
│  └─ recharts@3.8.0 (gráficos)                  │
│                                                  │
│  Utilitários:                                   │
│  ├─ clsx@2.1.1                                 │
│  └─ class-variance-authority@0.7.1             │
└─────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────┐
│          DEPENDÊNCIAS BACKEND (Python)          │
│                                                  │
│  Web Framework:                                 │
│  ├─ Flask==3.0.3                               │
│  ├─ flask-cors==4.0.1 (CORS globalmente)       │
│  └─ python-dotenv==1.0.1 (.env loader)         │
│                                                  │
│  Database:                                       │
│  ├─ psycopg2-binary==2.9.9 (Postgres driver)   │
│  └─ yoyo-migrations==8.2.0 (migrations)        │
│                                                  │
│  Machine Learning:                              │
│  ├─ scikit-learn==1.5.1                        │
│  ├─ xgboost==2.1.0 (classificador)             │
│  ├─ pandas==2.2.2 (dataframes)                 │
│  ├─ numpy==1.26.4 (arrays)                     │
│  ├─ imbalanced-learn==0.12.3                   │
│  └─ joblib==1.4.2 (modelo serializado)         │
│                                                  │
│  Visualizações (dev/análise):                  │
│  ├─ matplotlib==3.9.0                          │
│  └─ seaborn==0.13.2                            │
└─────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────┐
│       DOCKER & INFRASTRUCTURE                   │
│                                                  │
│  docker-compose.yml:                            │
│  ├─ postgres:16                                │
│  │  ├─ Porta: 5432                             │
│  │  ├─ Env: POSTGRES_USER, PASSWORD, DB       │
│  │  └─ Vol: postgres_data (persistência)       │
│  │                                              │
│  └─ backend (custom Dockerfile)                │
│     ├─ Base: python:3.11-slim                 │
│     ├─ Porta: 5000                             │
│     ├─ Cmd: flask run --host=0.0.0.0           │
│     └─ Depends: db (healthcheck)               │
│                                                  │
│  Volumes:                                       │
│  └─ postgres_data: /var/lib/postgresql/data   │
└─────────────────────────────────────────────────┘
```

---

## 5. MATRIZ DE CONECTIVIDADE

| Componente | Chamadas | Recebe De | Erro Handling |
|---|---|---|---|
| **Frontend** (page.tsx) | submitAssessment() | POST 201 | try-catch, retry |
| | fetchHistory() | GET 200 | SWR com error state |
| **Backend** (routes.py) | /api/avaliar | POST JSON | 400/401/500 |
| | /api/historico | GET query | 200 JSON |
| **Database** (psycopg2) | INSERT avaliacoes | FK none | Transacional |
| | SELECT avaliacoes | WHERE order LIMIT | RealDictCursor |
| **Model ML** (predict.py) | prever_risco() | [15 features, age] | Throws exception |
| **Docker** (compose) | postgres:16 | app.env | healthcheck |
| | backend:5000 | Dockerfile | depends_on |

---

## ✅ CHECKLIST TÉCNICO DE INTEGRAÇÃO

### Camada de API (Backend)

- [x] Flask app criado com CORS
- [x] Blueprint /api registado
- [x] POST /api/avaliar implementado
- [x] GET /api/historico implementado
- [x] GET /health implementado
- [ ] Validação com Pydantic (TODO)
- [ ] Autenticação JWT (TODO)
- [ ] Rate limiting (TODO)
- [ ] Tratamento de exceções robusto (PARCIAL)
- [ ] Logging estruturado (TODO)
- [ ] Health check com validação BD (TODO)

### Camada de BD (Database)

- [x] PostgreSQL configurado em docker-compose
- [x] Tabela avaliacoes criada (migration 0001)
- [x] Migração 0002 (índice em created_at)
- [x] Conexão via psycopg2 + RealDictCursor
- [x] Função inserir_avaliacao()
- [x] Função listar_historico()
- [ ] Paginação implementada (TODO)
- [ ] Filtragem por data/resultado (TODO)
- [ ] Índices de performance (PARCIAL - só created_at)
- [ ] Backup automático (TODO)

### Camada de ML (Machine Learning)

- [x] Modelo XGBoost treinado
- [x] Artefacto serializado (joblib)
- [x] Preprocessador (StandardScaler)
- [x] Função prever_risco() implementada
- [x] Regra FAST integrada
- [x] Classificação por limiares
- [ ] Versionamento de modelo (TODO)
- [ ] Monitoramento de drift (TODO)
- [ ] Logging de predições (TODO)
- [ ] Fallback se model não existir (TODO)

### Camada de Frontend (Interface)

- [x] Next.js app criado
- [x] Componentes estruturados (welcome, wizard, result, history, dashboard)
- [x] Validação local de formulário
- [x] HTTP calls com SWR
- [x] States management (wizard, result, screen)
- [x] UI responsiva e animada
- [ ] Error boundaries (TODO)
- [ ] Offline support (TODO)
- [ ] PWA capabilities (TODO)
- [ ] Testes unitários (TODO)

### Integração Ponta-a-Ponta

- [x] Frontend consegue fazer POST /api/avaliar
- [x] Backend consegue processar request
- [x] Resultado retorna 201 com dados corretos
- [x] Frontend consegue fazer GET /api/historico
- [x] Histórico exibe dados da BD
- [x] Dashboard plota gráficos
- [x] CORS funciona
- [ ] Testes E2E (TODO)
- [ ] Performance testing (TODO)
- [ ] Security scanning (TODO)

### DevOps & Deployment

- [x] Docker Compose configurado
- [x] Dockerfile backend em python:3.11
- [x] Volumes para persistência
- [x] Health checks
- [x] Variáveis de ambiente
- [ ] CI/CD pipeline (TODO)
- [ ] Staging environment (TODO)
- [ ] Production checklist (TODO)
- [ ] Monitoring/alerting (TODO)

### Testes & Qualidade

- [ ] Unit tests backend (TODO - test_api.py vazio)
- [ ] Integration tests (TODO)
- [ ] E2E tests (TODO)
- [ ] Load testing (TODO)
- [ ] Security testing (OWASP) (TODO)
- [ ] Code coverage (TODO)
- [ ] Linting/formatting (PARCIAL - eslint configurado, pytest não)

### Documentação

- [x] README básico em RESUMO_EXECUTIVO.md
- [x] RELATORIO_INTEGRACAO_FRONTEND_BACKEND.md
- [ ] Swagger/OpenAPI (TODO)
- [ ] Postman collection (TODO)
- [ ] Architecture diagram (ESTE ARQUIVO)
- [ ] Deployment guide (TODO)
- [ ] API reference (TODO)

---

## 🚀 PRÓXIMOS PASSOS (Roadmap)

### Fase 1: Consolidação (Semana 1-2)
```
[ ] Adicionar testes automatizados (pytest + Jest)
[ ] Implementar autenticação JWT
[ ] Adicionar Pydantic validation
[ ] Rate limiting (Flask-Limiter)
[ ] Health check com BD check
```

### Fase 2: Mejoras (Semana 3-4)
```
[ ] Endpoint /api/stats (agregações)
[ ] Paginação em /api/historico
[ ] Logging estruturado (Python logging)
[ ] Error tracking (Sentry)
[ ] Cache Redis (opcional)
```

### Fase 3: Produção (Semana 5+)
```
[ ] Deploy em server (AWS/Azure/GCP)
[ ] SSL/TLS certificates
[ ] Monitoring e alerting (Prometheus/Grafana)
[ ] Backup automático BD
[ ] CI/CD pipeline (GitHub Actions)
[ ] Multi-environment (dev/staging/prod)
```

---

## 📋 QUICK REFERENCE - COMANDOS ÚTEIS

```bash
# Iniciar toda stack
docker-compose up

# Verificar logs backend
docker-compose logs -f backend

# Verificar logs database
docker-compose logs -f db

# Aceder base de dados
psql -U avc_user -d avc_triagem -h localhost

# Query de teste
SELECT COUNT(*) FROM avaliacoes;
SELECT * FROM avaliacoes ORDER BY created_at DESC LIMIT 5;

# Frontend dev (separa em novo terminal)
cd frontend && pnpm run dev

# Testar backend manualmente
curl http://localhost:5000/health
curl http://localhost:5000/api/historico

# POST avaliação
curl -X POST http://localhost:5000/api/avaliar \
  -H "Content-Type: application/json" \
  -d '{
    "face_caida": false,
    "braco_fraco": false,
    "fala_alterada": false,
    "age": 65,
    "tempo_inicio_sintomas": "1-3 horas",
    "chest_pain": true,
    "shortness_of_breath": false,
    ... (13 mais campos)
  }'
```

---

**FIM DO DIAGRAMA E CHECKLIST**  
*Referência técnica completa para desenvolvimento e deployment*
