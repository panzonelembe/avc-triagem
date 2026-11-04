# ⚡ RESUMO EXECUTIVO - AVC-Triagem (One-Page)

## 🎯 Projeto em Uma Frase
**Aplicação web de triagem de risco de AVC:**  
Frontend (Next.js/React) coleta sintomas → Backend (Flask) valida + aplica regra FAST + modelo ML → BD (PostgreSQL) armazena → UI exibe resultado

---

## 🔗 Rotas Conectadas

### ✅ Frontend → Backend
```
submitAssessment()
└─ POST http://localhost:5000/api/avaliar
   Envia: 18 booleans + age + tempo_inicio_sintomas
   Retorna: id, resultado_risco, probabilidade, mensagem, disclaimer

fetchHistory()
└─ GET http://localhost:5000/api/historico?limite=50
   Retorna: Array[{ id, resultado_risco, created_at, age, ... }]
```

---

## 🧠 Lógica de Decisão

```
usuário preenche formulário (18 sintomas + age)
        ↓
    VALIDAÇÃO (age 1-129, todos campos presentes)
        ↓
    REGRA FAST? (face_caida OR braco_fraco OR fala_alterada)
    ├─ SIM → "emergencia_fast" | probabilidade=null | fonte="regra_fast"
    └─ NÃO → Modelo XGBoost
             ├─ entrada: 15 sintomas + age
             ├─ output: probabilidade (0-1)
             └─ classificar:
                ├─ ≥0.90 → "alto"
                ├─ ≥0.10 → "moderado"
                └─ <0.10 → "baixo"
        ↓
    ARMAZENAR em BD (tabela "avaliacoes")
        ↓
    EXIBIR resultado ao utilizador
```

---

## 📊 Dados Armazenados

**Tabela: avaliacoes**
- 3 campos FAST (boolean)
- 15 sintomas (boolean)
- 1 campo tempo_inicio_sintomas (string)
- 1 campo age (integer)
- 3 campos resultado (resultado_risco, probabilidade, fonte_alerta)
- 1 timestamp created_at

**Total: 24 colunas por avaliação**

---

## 🛑 Lacunas Críticas Identificadas

| # | Lacuna | Impacto | Prioridade |
|---|--------|--------|-----------|
| 1 | Sem testes automatizados | Regressions desconhecidas | 🔴 |
| 2 | Sem autenticação/user_id | Qualquer um acessa histórico | 🔴 |
| 3 | CORS aberto para qualquer origem | Security risk | 🔴 |
| 4 | Sem rate limiting | DDoS possível | 🔴 |
| 5 | Sem validação rigorosa de tipos | Crashes possíveis | 🟠 |
| 6 | Dashboard sem endpoint /api/stats | Cálculos redundantes no FE | 🟠 |
| 7 | Sem paginação em /api/historico | Performance com muitos dados | 🟠 |
| 8 | Sem logging/auditoria | Impossível debugar em produção | 🟠 |
| 9 | Modelo ML sem versionamento | Reprodutibilidade comprometida | 🟡 |
| 10 | Health check não valida BD | Falso positivo possível | 🟡 |

---

## ✅ O que Funciona Bem

- ✅ Validação de entrada funcional (campos obrigatórios, age)
- ✅ Integração CORS funcionando
- ✅ Modelo ML carregado e fazendo predições
- ✅ Armazenamento persistente em BD
- ✅ UI responsiva e intuitiva
- ✅ Histórico exibido corretamente
- ✅ Dashboard com gráficos visuais

---

## 🔧 Para Começar (Quick Start)

```bash
# Terminal 1: Containers (Backend + DB)
cd /home/noelmy/Documentos/avc-triagem
docker-compose up

# Terminal 2: Frontend
cd frontend
pnpm install
pnpm run dev

# Abrir: http://localhost:3000
```

**Testar:** Preencher formulário → Clicar "Avaliar" → Ver resultado

---

## 📋 Primeiro Vale a Pena Fazer

### Semana 1:
1. Adicionar testes em `test_api.py`
2. Implementar JWT authentication
3. Adicionar Pydantic para validação

### Semana 2:
4. Rate limiting (Flask-Limiter)
5. Endpoint `/api/stats` para dashboard
6. Logging estruturado

### Depois:
7. Paginação em `/api/historico`
8. Filtragem avançada
9. Cache Redis
10. Monitoramento/Alertas

---

## 📁 Arquivos Principais

```
backend/
├─ app.py (Flask app com CORS)
├─ api/routes.py (POST /avaliar, GET /historico)
├─ models_ml/predict.py (XGBoost prediction)
├─ database/queries.py (SQL queries)
└─ database/db.py (Conexão Postgres)

frontend/
├─ app/page.tsx (Orquestrador principal)
├─ lib/avc.ts (HTTP client funcs)
├─ components/avc/wizard-screen.tsx (Formulário)
├─ components/avc/result-screen.tsx (Resultado)
└─ components/avc/history-screen.tsx (Histórico)
```

---

## 📊 Estatísticas Rápidas

- **Backend Routes:** 3 (2 principais + 1 health)
- **Frontend Chamadas HTTP:** 2 (submit + fetch)
- **Campos do Formulário:** 20 (18 boolean + age + tempo)
- **Colunas BD:** 24
- **Modelos de Risco:** 4 (emergencia_fast, alto, moderado, baixo)
- **Requisitos Python:** 11 packages
- **Requisitos Node:** ~40 packages (node_modules)
- **Tempo Resposta POST:** ~500ms (depende ML)
- **Limite Histórico:** 50 registos por default

---

## 🎨 Tipos de Risco e Cores

```
emergencia_fast ──────→ 🔴 Vermelho (URGENTE)
alto ─────────────────→ 🟠 Laranja (ALTO)
moderado ─────────────→ 🟡 Amarelo (MÉDIO)
baixo ────────────────→ 🟢 Verde (BAIXO)
```

---

## 📞 Referência Rápida

- **Backend URL:** http://localhost:5000
- **Frontend URL:** http://localhost:3000
- **Database:** postgresql://avc_user:avc_pass@localhost:5432/avc_triagem
- **Modelo ML:** backend/models_ml/modelo_final.pkl
- **Migrations:** backend/database/migrations/
- **Config Frontend:** frontend/lib/avc.ts (API_BASE)

---

**Para análise completa, veja:** `RELATORIO_INTEGRACAO_FRONTEND_BACKEND.md` (240 linhas, 100% detalhes)
