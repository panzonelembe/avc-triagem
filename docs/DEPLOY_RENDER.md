# Publicar a CuidaAVC no Render

O ficheiro [`render.yaml`](../render.yaml), na raiz do repositório, é um *Blueprint* do Render.
Cria de uma só vez os três serviços, todos na região de Frankfurt (a mais próxima de Angola):

| Serviço | O que é | Pasta |
|---|---|---|
| `cuidaavc-db` | PostgreSQL 16 (só acessível pela rede privada do Render) | — |
| `cuidaavc-api` | API Flask (gunicorn): triagem, modelo XGBoost, histórico e assistente | `backend/` |
| `cuidaavc` | Site Next.js (PWA). Encaminha `/api/*` para a API | `frontend/` |

## Antes de começar

1. O código tem de estar no GitHub, no ramo que o Render vai usar (por exemplo, `main`).
   O Render só vê o que foi enviado com `git push`.
2. Tenha à mão a chave do Gemini (`GEMINI_API_KEY`), do Google AI Studio.
   Use a mesma do `backend/.env` ou crie uma nova para produção.
   **Nunca a ponha no repositório.**

## Passo a passo

1. Em <https://dashboard.render.com>, carregue em **New → Blueprint**.
2. Escolha o repositório `avc-triagem` e o ramo. O Render lê o `render.yaml` e mostra os três serviços.
3. Preencha os dois valores que o Render pede:
   - `GEMINI_API_KEY` (serviço `cuidaavc-api`): a chave do Gemini.
   - `BACKEND_API_ORIGIN` (serviço `cuidaavc`): o URL **público** da API, sem barra no fim.
     Normalmente é `https://cuidaavc-api.onrender.com`.
4. Carregue em **Apply**. O primeiro deploy demora cerca de 5 a 10 minutos.
   O site é o que mais demora, por causa do build do Next.js.
5. Confirme que tudo está a funcionar:
   - `https://cuidaavc-api.onrender.com/health` deve devolver `{"db":"ok","modelo":"ok","status":"ok"}`.
   - Abra `https://cuidaavc.onrender.com`, faça uma triagem e uma pergunta ao assistente.

### Se o URL da API for diferente

Se o nome `cuidaavc-api` já estiver ocupado no Render, o URL leva um sufixo (por exemplo,
`https://cuidaavc-api-x7k2.onrender.com`). Copie o URL certo da página do serviço e corrija-o:
**cuidaavc → Environment → `BACKEND_API_ORIGIN`**. O Render volta a construir o site sozinho.
O valor tem de ser reconstruído, porque entra no build do Next.js.

## O que acontece em cada deploy

- **API**: `pip install -r requirements.txt` e depois `scripts/iniciar_producao.sh`. O script:
  1. aplica as migrações pendentes do yoyo (`database/migrations`), com segurança para repetir;
  2. arranca o gunicorn na porta `$PORT`, com 1 processo e 4 threads.
- **Site**: `pnpm install --frozen-lockfile` e `pnpm run build`, com o pnpm 12.6.0. Depois corre `next start`.
- O Render só volta a publicar um serviço quando mudam ficheiros da pasta dele
  (`backend/` ou `frontend/`).

## Instalar a app a partir do Render

Depois do deploy, abra o endereço `https://` do site no telemóvel ou no computador e toque em **Instalar** no topo. Como o endereço é https, a instalação funciona em qualquer dispositivo, e a app passa a abrir sem internet. Os passos por navegador estão em [INSTALAR_APP.md](INSTALAR_APP.md). Num site acabado de acordar (plano gratuito), a primeira visita pode demorar cerca de 1 minuto. Depois de instalada, a app abre logo a partir da cópia guardada no dispositivo.

## Versões fixadas (não alterar sem testar)

| Onde | Valor | Porquê |
|---|---|---|
| `PYTHON_VERSION` | `3.11.11` | O Render usa o 3.14 por omissão, e o `numpy 1.26` e o modelo treinado não funcionam nele |
| `NODE_VERSION` | `24` | A mesma versão usada no desenvolvimento |
| pnpm | `12.6.0` | A versão que gerou o `pnpm-lock.yaml` |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Responde em 1 a 6 s. O `gemini-3.8-flash` devolvia 503 ou demorava mais de um minuto |

## Limitações do plano gratuito (importante numa app de emergência)

| Limitação | Efeito na CuidaAVC | Como mitigar |
|---|---|---|
| Os serviços adormecem após **15 min sem visitas** e demoram **cerca de 1 min** a acordar | A primeira visita depois de uma pausa fica lenta. Se a API estiver a dormir, a triagem é calculada offline no telemóvel e sincroniza depois | Passar pelo menos o site (`cuidaavc`) para o plano **Starter** |
| A base de dados gratuita **expira 30 dias** após a criação (mais 14 dias de tolerância, depois é apagada). Não tem backups | Perde-se o histórico guardado no servidor | Passar a BD para um plano pago antes dos 30 dias |
| Só 1 BD gratuita por conta, com 1 GB | Suficiente para a fase de testes | — |
| 512 MB de memória | A API usa cerca de 320 MB com o modelo carregado. Por isso corre só 1 processo | Não aumentar `WEB_CONCURRENCY` no plano gratuito |

Os serviços gratuitos **não recebem tráfego da rede privada**, por isso o site chama a API pelo
URL público. Num plano pago, `BACKEND_API_ORIGIN` pode passar a usar o endereço interno do Render.

## Variáveis de ambiente

API (`cuidaavc-api`):

| Variável | Origem |
|---|---|
| `DATABASE_URL` | Automática, vem da BD `cuidaavc-db` |
| `GEMINI_API_KEY` | Pedida na criação. É segredo |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` |
| `GEMINI_MODELOS_RESERVA` | Opcional: modelos de reserva separados por vírgula (por omissão, `gemini-3.5-flash-lite,gemini-flash-lite-latest`) |
| `WEB_CONCURRENCY`, `DB_POOL_MIN`, `DB_POOL_MAX` | `1`, `1`, `5` |
| `CORS_ORIGINS` | Não é preciso: o browser fala só com o site, e é o site que chama a API |

Site (`cuidaavc`): `BACKEND_API_ORIGIN` (pedida), `NODE_VERSION`, `NEXT_TELEMETRY_DISABLED`.

## Resolução de problemas

| Sintoma | Causa provável |
|---|---|
| `/health` devolve `"db":"erro"` | A BD ainda está a ser criada, ou o `DATABASE_URL` não está ligado à BD |
| `/health` devolve `"modelo":"erro"` | O `models_ml/modelo_final.pkl` não está no repositório, ou foi feito com outra versão do scikit-learn |
| O site abre, mas a triagem diz sempre "calculado offline" | O `BACKEND_API_ORIGIN` está errado ou a API está a dormir. Corrija o URL ou aguarde 1 min |
| O assistente mostra sempre as perguntas frequentes | Falta a `GEMINI_API_KEY` ou ela é inválida. Veja os logs da API (`Assistente indisponível: …`) |
| O build do site falha com `ERR_PNPM_IGNORED_BUILDS` | Alguém removeu as decisões `allowBuilds` do `frontend/pnpm-workspace.yaml` |

## Testar a configuração de produção localmente

```bash
# API como no Render (porta 5001), contra uma BD de testes
cd backend
DATABASE_URL=postgresql://avc_user:avc_pass@127.0.0.1:5432/<bd_de_testes> PORT=5001 \
  PATH="$PWD/.venv/bin:$PATH" bash scripts/iniciar_producao.sh

# Site como no Render (porta 3002), a apontar para essa API
cd frontend
BACKEND_API_ORIGIN=http://127.0.0.1:5001 pnpm run build
PORT=3002 npm run start
```
