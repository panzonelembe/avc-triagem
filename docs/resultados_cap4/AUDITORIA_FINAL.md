# Auditoria final do Capítulo IV

Data da auditoria: 2026-11-02. Os resultados originais em T4.2–T4.11, F4.1–F4.4 e V1–V4 foram preservados; este documento acrescenta verificações sobre os artefactos existentes e uma repetição de latências.

## Conformidade

| Critério | Estado | Evidência e observação |
|---|---|---|
| Tabelas T4.2–T4.10 e verificações V1–V4 | Cumprido | CSVs presentes, não vazios e com cardinalidades esperadas. As verificações foram reproduzidas a partir do CSV e pipeline com `random_state=42`; split estratificado 80/20 e SMOTE com seed 42. |
| Figuras F4.1–F4.4 | Cumprido | PNGs presentes; 1950 px de largura (6,5 pol.) e 300 dpi. Foram verificados em escala de cinzentos e Liberation Serif. |
| T4.11 funcional via Flask test client | Cumprido | 8 casos passaram; inserção, histórico e conexão foram substituídos por objetos falsos. Gemini não foi chamado. |
| Latência Python, Node e test client | Cumprido | 100 chamadas de aquecimento descartadas e 1 000 medições por modalidade. Valores anteriores e repetidos em `AUDITORIA_LATENCIA.csv`. |
| Latência do POST HTTP no serviço ativo | Não executado | A rota de avaliação válida chama `inserir_avaliacao` e faz commit. Não é seguro medir sem uma base de testes isolada; não foi enviado POST válido. |
| API Flask no host | Parcialmente cumprido | `GET /health` respondeu HTTP 200; POST com payload vazio respondeu 400 antes de previsão/persistência. Não se pode atribuir com certeza o processo ao container porque o Docker socket está inacessível. |
| Containers ativos e estado individual | Não executado | `dockerd` está ativo (PID 1645), portas 5000 e 5432 estão em LISTEN, mas `docker ps` e Compose falham com `PermissionError(13)` no socket `root:docker`. O utilizador não pertence ao grupo `docker`; não foram alteradas permissões. |
| Comunicação Backend–PostgreSQL | Falhou na verificação de leitura | `GET /api/historico?limite=0` respondeu HTTP 500. A resposta não permite distinguir conexão, credenciais ou incompatibilidade de schema. A rota seleciona colunas ausentes nas migrações entregues (incluindo os sinais BE-FAST); esta é uma hipótese plausível, não causa confirmada sem logs/acesso read-only direto. Nenhuma escrita foi feita. |
| Carregamento do pickle | Parcialmente cumprido | Uma cópia temporária do pickle foi carregada e produziu probabilidade finita com 16 features; hash SHA-256 permaneceu igual. Não foi possível confirmar o estado interno do processo do container. |
| Integridade de artefactos/dados/configuração | Cumprido | SHA-256 do pickle `d3c5c3e7…d3f98e5a`, JS frontend `7112dede…515045b`, dataset `6a5d136c…c39e655`, `package.json` e pnpm lock mantidos. Sem POST válido, migração ou operação destrutiva. |
| Reprodução numérica e sementes | Cumprido | O gerador fixa split e SMOTE em 42, estratifica o split e usa `sample(random_state=42)`. Os CSVs guardam saídas de execução; nesta auditoria, os resultados anteriores foram verificados, não recalculados nem substituídos. |

## Latência repetida

As medições foram feitas no mesmo host: Intel Core i5-2520M @ 2,50 GHz, 7,63 GiB RAM, Linux 5.15. Valores de média, mediana, P95 e P99 anteriores e atuais constam de `AUDITORIA_LATENCIA.csv`. A medição do Flask test client usa persistência falsa. O POST HTTP real não foi medido por segurança.

| Modalidade | Média (ms) | Mediana (ms) | P95 (ms) | P99 (ms) |
|---|---:|---:|---:|---:|
| Predição Python em processo | 11,8148 | 9,1575 | 35,5415 | 47,3256 |
| Predição JavaScript em Node.js | 0,0870 | 0,0639 | 0,1400 | 0,2320 |
| POST Flask test client, persistência falsa | 38,4142 | 26,2435 | 85,9651 | 111,5094 |
| POST HTTP no serviço ativo | NÃO EXECUTADO | NÃO EXECUTADO | NÃO EXECUTADO | NÃO EXECUTADO |

## Anomalias

### Paridade JavaScript

Em 200 amostras do teste, a diferença absoluta máxima permanece 0,7280934 e a média 0,0090952. A normalização da idade coincide com o scaler do pickle; a ordem das 16 variáveis transformadas também coincide. A contagem de splits para cada índice `f0`–`f15` no JavaScript coincide exatamente com a contagem do booster. Estes factos afastam uma diferença simples de ordem ou escala, mas não explicam a divergência numérica. O próprio exportador indica que a cópia para o frontend é manual; `backend/models_ml/stroke_model_export.js` não existe, logo não há segundo artefacto/hash nem proveniência suficiente para provar que o JS corresponde ao pickle. **Causa exata não isolada; anomalia permanece.**

O booster tem `base_score` efetivo `0.5` e objetivo `binary:logistic`. Na mesma amostra, as margens convertidas do JavaScript não coincidem com as margens XGBoost do pickle (diferença absoluta máxima observada 3,7195; média 0,1626). Não se alterou nenhum artefacto nem se tentou calibrar a saída.

### AUC-ROC 1,0

A Regressão Logística obteve AUC-ROC e métricas de classificação iguais a 1,0 no hold-out. No dataset integral, classe 0 tem `Stroke Risk (%)` entre 5,0 e 49,5; classe 1 entre 50,0 e 100,0. A regra `Stroke Risk (%) >= 50` reproduz o alvo em todas as 70 000 linhas. A percentagem foi excluída das features, mas a separação perfeita do rótulo sintético é compatível com uma regra geradora que pode ser reconstruída por sintomas/idade. A fórmula completa que associa sintomas à percentagem não está no repositório, e não há validação clínica independente. **A origem sintética do resultado é sustentada; generalização clínica não é demonstrada.**

### Duplicados

O CSV contém 1 021 linhas duplicadas exatas depois da primeira ocorrência. Com o split estratificado seed 42, 333 registos do teste têm cópia exata no treino (comparação de todas as colunas); o subconjunto sem cópia tem n=13 667. A causa é o split aleatório sem agrupamento/deduplicação. Isto pode tornar as métricas do hold-out otimistas; T4.6 mostra a avaliação sem essas cópias.

### Relação do alvo com a percentagem

O corte observado é exato: classe 1 quando `Stroke Risk (%) >= 50`; intervalo classe 0 [5,0; 49,5] e classe 1 [50,0; 100,0]. A coluna é corretamente excluída das features, mas a definição determinística reduz o valor de métricas como evidência clínica.

## Limitações de ambiente

- O Docker Engine está ativo e as portas do host estão abertas, mas o socket não é acessível a este utilizador. Não foi possível confirmar os nomes/estado dos containers, executar `docker exec` ou ler logs. A permissão necessária é acesso autorizado ao socket (atualmente `root:docker`, modo `0660`) ou um contexto Docker acessível; não foi pedido nem aplicado `sudo`/alteração de grupos.
- `/api/historico?limite=0` devolveu HTTP 500. A lista de migrações contém colunas requeridas pelas queries mas não criadas nas migrações não vazias; sem logs, não se atribui a falha definitivamente a schema ou conectividade.
- O serviço ativo passou no health check; isso não basta para confirmar que o modelo do container carregou. A cópia local do pickle carregou corretamente.
- Testes offline e de sincronização continuam **NÃO EXECUTADOS: requer navegador**.
