# 📑 ÍNDICE DE DOCUMENTAÇÃO - AVC-Triagem

## 🎯 Comece Aqui (Recomendado)

### Para Leitura Rápida (5-10 minutos)
👉 **[RESUMO_EXECUTIVO.md](RESUMO_EXECUTIVO.md)**
- One-page overview
- Rotas conectadas
- Lógica de decisão
- Lacunas críticas resumidas
- Quick start

### Para Leitura Profunda (30-45 minutos)
👉 **[RELATORIO_INTEGRACAO_FRONTEND_BACKEND.md](RELATORIO_INTEGRACAO_FRONTEND_BACKEND.md)**
- Análise detalhada de cada rota (com linhas de código)
- Fluxo completo de dados
- Estrutura de BD explicada
- Mapeamento de tipos Frontend/Backend
- 20+ lacunas identificadas com prioridades
- Recomendações de melhoria categorizadas

### Para Referência Técnica (Desenvolvimento)
👉 **[DIAGRAMA_E_CHECKLIST.md](DIAGRAMA_E_CHECKLIST.md)**
- Diagrama arquitetural visual completo
- Fluxo de ML detalhado
- Fluxo da regra FAST
- Matriz de dependências
- Checklist técnico (56 items)
- Roadmap de implementação
- Comandos úteis

---

## 📂 Estrutura de Diretórios (Workspace)

```
avc-triagem/
│
├─ 📄 RESUMO_EXECUTIVO.md (LEIA ISTO PRIMEIRO!)
├─ 📄 RELATORIO_INTEGRACAO_FRONTEND_BACKEND.md
├─ 📄 DIAGRAMA_E_CHECKLIST.md
├─ 📄 INDEX_DOCUMENTACAO.md (ESTE ARQUIVO)
│
├─ backend/
│  ├─ app.py (Flask app com CORS)
│  ├─ config.py (vazio)
│  ├─ Dockerfile (python:3.11-slim)
│  ├─ requirements.txt (11 packages)
│  ├─ yoyo.ini (migrations config)
│  │
│  ├─ api/
│  │ ├─ __init__.py (blueprint /api)
│  │ ├─ routes.py (POST /avaliar, GET /historico)
│  │ └─ mensagens.py (resultado_risco → mensagem)
│  │
│  ├─ database/
│  │ ├─ db.py (get_connection com psycopg2)
│  │ ├─ queries.py (inserir_avaliacao, listar_historico)
│  │ └─ migrations/
│  │   ├─ 0001.create-avaliacoes-table.sql (24 colunas)
│  │   └─ 0002.add-index-created-at.sql
│  │
│  ├─ models_ml/
│  │ ├─ predict.py (XGBoost, prever_risco())
│  │ ├─ preprocessing.py
│  │ ├─ train_model.py
│  │ ├─ evaluate.py
│  │ ├─ feature_importance.py
│  │ ├─ analyze_thresholds.py
│  │ └─ data/
│  │   └─ stroke_risk_dataset.csv
│  │
│  └─ tests/
│    └─ test_api.py (VAZIO ❌)
│
├─ frontend/
│  ├─ package.json (~40 deps: next, react, swr, tailwind, recharts)
│  ├─ tsconfig.json
│  ├─ tailwind.config.js
│  ├─ next.config.mjs
│  │
│  ├─ app/
│  │ ├─ page.tsx (Orquestrador: welcome → wizard → result → history/dashboard)
│  │ ├─ layout.tsx
│  │ └─ globals.css
│  │
│  ├─ components/
│  │ ├─ avc/
│  │ │ ├─ app-header.tsx (Navegação)
│  │ │ ├─ welcome-screen.tsx
│  │ │ ├─ wizard-screen.tsx (Formulário 5-step)
│  │ │ ├─ loading-screen.tsx
│  │ │ ├─ result-screen.tsx (Mostra resultado + RadialGauge)
│  │ │ ├─ history-screen.tsx (Lista avaliações)
│  │ │ ├─ dashboard-screen.tsx (Gráficos: pie + area)
│  │ │ ├─ risk-badge.tsx
│  │ │ ├─ radial-gauge.tsx
│  │ │ ├─ heart-pulse.tsx
│  │ │ ├─ loading-screen.tsx
│  │ │ ├─ states.tsx (EmptyState, ErrorState)
│  │ │ └─ toggle-card.tsx
│  │ │
│  │ └─ ui/ (shadcn components)
│  │   ├─ button.tsx, card.tsx, input.tsx, etc...
│  │
│  ├─ lib/
│  │ ├─ avc.ts (submitAssessment(), fetchHistory(), tipos)
│  │ ├─ use-history.ts (Hook SWR para histórico)
│  │ └─ utils.ts
│  │
│  └─ public/ (assets)
│
├─ docker-compose.yml (postgres:16 + backend)
└─ .env (variáveis de ambiente)
```

---

## 🔗 MAPA DE FLUXOS

### Fluxo 1: Submeter Avaliação
```
Frontend (Wizard) 
  ↓ preencheu 5 steps
  ↓ clica "Avaliar"
  → lib/avc.ts: submitAssessment(state)
    ↓ POST /api/avaliar
    ↓ JSON: {18 booleans + age + tempo_inicio_sintomas}
    
Backend (routes.py: /api/avaliar)
  ↓ valida payload
  ↓ aplica regra FAST?
    ├─ SIM → resultado = "emergencia_fast"
    └─ NÃO → chama ML: prever_risco()
               ├─ carrega modelo_final.pkl
               ├─ extrai 15 features
               ├─ aplica preprocessor
               ├─ prediz probabilidade
               └─ classifica (limiares 0.90, 0.10)
  ↓ obtém mensagem (mensagens.py)
  ↓ insere em BD (database/queries.py)
  ↓ retorna 201 JSON

Frontend (result-screen.tsx)
  ↓ mostra resultado
  ↓ exibe gauge se ML
  ↓ botões: Nova Avaliação / Histórico / Painel
```

### Fluxo 2: Ver Histórico
```
Frontend (navigate → "history")
  ↓ componente: history-screen.tsx
  ↓ hook: useHistory() [lib/use-history.ts]
    ↓ SWR fetch: fetchHistory()
    ↓ GET /api/historico?limite=50

Backend (routes.py: /api/historico)
  ↓ SELECT * FROM avaliacoes ORDER BY created_at DESC LIMIT 50
  ↓ adiciona mensagem em cada registo
  ↓ retorna 200 JSON array

Frontend
  ↓ exibe lista em HistoryItem components
  ↓ cada item: expandir para ver mensagem completa
```

### Fluxo 3: Ver Painel (Dashboard)
```
Frontend (navigate → "dashboard")
  ↓ dashboard-screen.tsx
  ↓ useHistory() [mesmo hook que history]
  ↓ SWR traz histórico (já em cache)
  ↓ calcula agregações (aggregate function)
    ├─ total count
    ├─ alto + emergencia count
    ├─ distribuição por resultado_risco
    └─ timeline por dia
  ↓ renderiza:
    ├─ 3 StatCards (números)
    ├─ PieChart (distribuição)
    └─ AreaChart (timeline)
```

---

## 📊 TABELA: ROTAS vs COMPONENTES

| Rota Backend | HTTP | Componente Frontend | Função do Frontend |
|---|---|---|---|
| POST /api/avaliar | POST | wizard-screen.tsx | Envia dados |
|  | Response | result-screen.tsx | Mostra resultado |
| GET /api/historico | GET | history-screen.tsx | Lista avaliações |
|  | GET | dashboard-screen.tsx | Calcula stats |
| GET /health | GET | Docker compose | Healthcheck |

---

## 🔐 AUTENTICAÇÃO E SEGURANÇA (STATUS)

| Feature | Implementado | Risco |
|---|---|---|
| CORS | ✅ Sim (aberto) | 🔴 Alto (aceita qualquer origem) |
| JWT/Token | ❌ Não | 🔴 Alto (sem autentic.) |
| Rate Limiting | ❌ Não | 🔴 Alto (DDoS possível) |
| Validação Payload | ✅ Parcial (campos, age) | 🟠 Médio (sem tipos rigorosos) |
| Sanitização | ❌ Não | 🟠 Médio |
| Logging | ❌ Não | 🟠 Médio (sem auditoria) |
| Error Handling | ✅ Básico (400/500) | 🟡 Baixo |

---

## 🧪 TESTES (STATUS)

```
File: backend/tests/test_api.py
Status: ❌ VAZIO (0 linhas)

Recomendado:
├─ test_avaliar_fast_positivo() → POST /api/avaliar com FAST=True
├─ test_avaliar_ml_prediction() → POST /api/avaliar com FAST=False
├─ test_avaliar_validation_error() → POST com campos faltando
├─ test_historico_empty() → GET /api/historico sem dados
├─ test_historico_populated() → GET /api/historico com dados
├─ test_health_check() → GET /health
└─ test_prever_risco_smoke() → Testa modelo ML indiretamente
```

---

## 📈 DEPENDÊNCIAS (COUNTS)

**Backend (Python):**
- Core: 3 (Flask, cors, dotenv)
- Database: 2 (psycopg2, yoyo)
- ML: 6 (pandas, numpy, scikit-learn, xgboost, imbalanced-learn, joblib)
- Viz: 2 (matplotlib, seaborn)
- **Total: 13 packages**

**Frontend (JavaScript):**
- Core: 4 (next, react, react-dom, typescript)
- Styling: 3 (tailwindcss, clsx, class-variance-authority)
- HTTP: 1 (swr)
- Animation: 1 (framer-motion)
- UI: 2 (recharts, lucide-react)
- Dev: 5 (tailwindcss, postcss, build tools)
- **Total: ~16 direct, ~40 with transitive**

---

## 🚀 COMO COMECCAR

### 1️⃣ Clonar & Estruturar
```bash
cd /home/noelmy/Documentos/avc-triagem
# (já feito, só navigate)
```

### 2️⃣ Iniciar Containers
```bash
docker-compose up
# Aguarde até "db | database system is ready to accept connections"
# Backend irá listar em http://0.0.0.0:5000
```

### 3️⃣ Verificar Backend (novo terminal)
```bash
curl http://localhost:5000/health
curl http://localhost:5000/api/historico
# Devem retornar JSON
```

### 4️⃣ Iniciar Frontend (novo terminal)
```bash
cd frontend
pnpm install  # primeira vez apenas
pnpm run dev
# Abre em http://localhost:3000
```

### 5️⃣ Testar Ciclo Completo
```
1. Abrir http://localhost:3000
2. Clicar "Iniciar"
3. Preencher formulário (clique em yes/no, escolha idade)
4. Clicar "Avaliar"
5. Ver resultado em ~2 segundos
6. Clicar "Histórico" / "Painel"
```

---

## 🎓 LIÇÕES APRENDIDAS

### O que Funciona Bem ✅
- Integração frontend-backend limpa
- CORS bem configurado
- Modelo ML integrado corretamente
- UI responsiva e animada
- Histórico funcional
- Docker compose simplifica desenvolvimento

### O que Precisa Melhorar ❌
- Segurança (autenticação, CORS específico)
- Testes automatizados
- Validação rigorosa
- Documentação de API (Swagger)
- Logging e monitoramento
- Performance em scale (sem paginação, sem cache)

---

## 📞 REFERÊNCIAS RÁPIDAS

### Configuração
- **Base URL Frontend:** http://localhost:3000
- **Base URL Backend:** http://localhost:5000
- **DB Connection:** postgresql://avc_user:avc_pass@localhost:5432/avc_triagem
- **Modelo ML:** backend/models_ml/modelo_final.pkl

### Arquivos Críticos
- Backend routes: `backend/api/routes.py`
- Frontend HTTP: `frontend/lib/avc.ts`
- Database queries: `backend/database/queries.py`
- Frontend state: `frontend/app/page.tsx`

### Alterações Comuns

**Mudar porta backend:**
```
docker-compose.yml: ports: "5000:5000" → "8000:5000"
frontend/lib/avc.ts: API_BASE = "http://localhost:8000"
```

**Mudar limite histórico default:**
```
backend/api/routes.py: limite = request.args.get("limite", default=50, type=int)
→ default=100
```

**Mudar limiares ML:**
```
backend/models_ml/predict.py:
LIMIAR_ALTO = 0.90
LIMIAR_MODERADO = 0.10
```

---

## 🎯 PRÓXIMAS AÇÕES (Prioridade)

### 🔴 CRÍTICO (Esta Semana)
- [ ] Adicionar testes automatizados
- [ ] Implementar autenticação JWT
- [ ] Corrigir CORS para origem específica
- [ ] Adicionar rate limiting

### 🟠 IMPORTANTE (Próxima Semana)
- [ ] Endpoint /api/stats
- [ ] Paginação
- [ ] Logging
- [ ] Error tracking (Sentry)

### 🟡 NICE-TO-HAVE (Futuro)
- [ ] Exportação (CSV/PDF)
- [ ] Cache Redis
- [ ] Webhooks
- [ ] Multi-language

---

## 📞 DOCUMENTAÇÃO EXTERNA ÚTIL

- [Flask Documentation](https://flask.palletsprojects.com/)
- [Next.js Documentation](https://nextjs.org/docs)
- [PostgreSQL Documentation](https://www.postgresql.org/docs/)
- [XGBoost Python API](https://xgboost.readthedocs.io/)
- [SWR Documentation](https://swr.vercel.app/)

---

## 📝 NOTAS DE DESENVOLVIMENTO

### Ao Adicionar Nova Rota Backend
1. Criar função em `backend/api/routes.py` com decorator `@api_bp.route(...)`
2. Validar input (campos, tipos)
3. Processar lógica
4. Armazenar em BD se necessário
5. Retornar JSON com status code apropriado
6. Adicionar testes em `test_api.py`
7. Documentar em `DIAGRAMA_E_CHECKLIST.md`

### Ao Adicionar Nova Chamada Frontend
1. Adicionar função em `frontend/lib/avc.ts`
2. Exportar tipo de response
3. Importar em componente
4. Chamar dentro de try-catch ou com SWR hook
5. Mostrar loading/error/success states
6. Testar com network throttling (DevTools)

### Ao Modificar Modelo ML
1. Reexaminar thresholds (LIMIAR_ALTO, LIMIAR_MODERADO)
2. Atualizar versão em `_artefacto`
3. Testar com casos de teste (final do predict.py)
4. Update migrations se mudar schema BD
5. Executar testes antes de deploy

---

**FIM DO ÍNDICE**  
*Última atualização: 3 de Agosto de 2026*

---

## 🎯 RESUMO DOS 3 RELATÓRIOS FORNECIDOS

| Documento | Tamanho | Tempo de Leitura | Tipo | Público Alvo |
|---|---|---|---|---|
| **RESUMO_EXECUTIVO.md** | ~100 linhas | 5-10 min | One-pager | Todos |
| **RELATORIO_INTEGRACAO_FRONTEND_BACKEND.md** | ~240 linhas | 30-45 min | Análise Profunda | Devs/Arquitetos |
| **DIAGRAMA_E_CHECKLIST.md** | ~300 linhas | 20-30 min | Técnico/Referência | Devs/DevOps |
| **INDEX_DOCUMENTACAO.md** | Este arquivo | 10-15 min | Navegação | Todos |

✨ **Recomendação:** Comece por RESUMO_EXECUTIVO.md, depois mergulhe em documentos específicos conforme necessidade.
