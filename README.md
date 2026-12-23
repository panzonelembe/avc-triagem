# CuidaAVC — Sistema Inteligente de Triagem de AVC

> **Aviso importante:** O CuidaAVC é uma ferramenta educativa e de apoio à triagem inicial. **Não realiza diagnóstico médico**, não substitui avaliação clínica presencial e não deve atrasar o contacto com serviços de emergência em caso de suspeita de AVC.

## O que é e para quem

O **CuidaAVC** apoia cidadãos, familiares e equipas de primeira resposta na identificação precoce de sinais de Acidente Vascular Cerebral (AVC), combinando rastreio clínico rápido (BE-FAST e sinais de alarme), estratificação da janela terapêutica (trombólise e trombectomia), escore de risco basal por histórico e um modelo preditivo capaz de operar também **offline** no dispositivo.

## Arquitetura em três motores (e precedência)

A avaliação segue uma ordem estrita de precedência clínica — regras de emergência vêm sempre antes da estatística:

1. **Sinais de alarme (`regra_alarme`)** — cefaleia súbita e intensa, perda de consciência ou convulsão. Têm precedência máxima porque podem indicar AVC hemorrágico e não são excluídos por um BE-FAST negativo.
2. **Critério BE-FAST (`regra_fast`)** — alteração súbita de equilíbrio (*Balance*), visão (*Eyes*), face (*Face*), força no braço (*Arm*) ou fala (*Speech*). Classifica imediatamente como emergência sem depender do modelo estatístico.
3. **Modelo estatístico (`modelo_ml`) + risco basal** — acionado apenas quando BE-FAST e sinais de alarme são negativos. Usa XGBoost sobre 16 variáveis (idade e 15 sintomas, com `high_blood_pressure` alimentado por `pes_hta` do histórico) somado ao piso de risco basal (`historico.py`), que só pode elevar o nível de risco e nunca reduzi-lo.

A mesma conduta e o mesmo modelo (exportado via `m2cgen` com pós-processamento `Math.fround`) correm localmente no navegador em modo offline.

## Stack

- **Backend:** Python 3.10, Flask, PostgreSQL (`psycopg2`), `yoyo-migrations`, XGBoost, SHAP, `google-genai` (assistente educativo).
- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS, ShadCN UI, Framer Motion, IndexedDB (histórico local e fila de sincronização), PWA (`@ducanh2912/next-pwa`), `jsPDF`.

## Como rodar

### 1. Banco de dados e migrações

```bash
docker-compose up -d db
cd backend
yoyo apply --batch
```

### 2. Variáveis de ambiente

Copie [backend/.env.example](backend/.env.example) para `backend/.env` e preencha as variáveis (para uso local fora do Docker, ajuste o host de `DATABASE_URL` para `127.0.0.1`).

### 3. Backend

```bash
cd backend
.venv/bin/python app.py
```

### 4. Frontend

```bash
cd frontend
pnpm install
pnpm dev
```

Acesse `http://localhost:3000`.

## Como rodar os testes

### Backend e paridade online/offline

```bash
cd backend
.venv/bin/python -m pytest tests/ -v
```

Inclui `tests/test_paridade_offline.py`, que verifica o uso de `Math.fround` no modelo JS exportado, a ordem exata das colunas em `frontend/lib/prever-local.ts` e a paridade numérica em 300 casos aleatórios entre Python e Node.js (`m2cgen` deve estar instalado via `requirements-dev.txt`).

### Frontend

```bash
cd frontend
./node_modules/.bin/tsc --noEmit
pnpm build
```

## Solução de problemas

- **`docker-compose` 1.29 — `KeyError: 'ContainerConfig'`**: este erro ocorre ao recriar containers. Contorno: `docker-compose rm -f <serviço>` antes do `up`, ou usar o plugin `docker compose` v2.
- **`backend/.env` é obrigatório**: copie `backend/.env.example` para `backend/.env` e preencha as variáveis. Sem `GEMINI_API_KEY`, o assistente educativo responde 502 e o frontend cai automaticamente para as perguntas frequentes (FAQ). Sem `GEMINI_MODEL`, usa `gemini-3.5-flash-lite` e `gemini-flash-lite-latest`.

## Instalar como app (PWA)

A CuidaAVC instala-se como uma app em Android, iPhone/iPad, Windows, Mac, Linux e ChromeOS, pelo botão **Instalar** no topo da app. Depois de instalada, abre em ecrã inteiro, tem atalhos no ícone e funciona sem internet. Os navegadores só a instalam a partir de um endereço **https** (como o do Render) ou de `localhost`. Os passos por navegador, o funcionamento offline e como regenerar as imagens estão em [docs/INSTALAR_APP.md](docs/INSTALAR_APP.md).

## Publicar no Render

O [render.yaml](render.yaml) cria a base de dados, a API e o site de uma só vez (*New → Blueprint* no Render). O passo a passo, as versões fixadas e as limitações do plano gratuito estão em [docs/DEPLOY_RENDER.md](docs/DEPLOY_RENDER.md).

## Metodologia e limitações

Detalhes completos sobre os motores de decisão, distribuição de probabilidades, limiares, janelas terapêuticas, paridade `float32` e limitações clínicas estão documentados em [docs/METODOLOGIA_E_LIMITACOES.md](docs/METODOLOGIA_E_LIMITACOES.md).

