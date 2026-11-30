# Metodologia e Limitações — CuidaAVC (avc-triagem)

Documento de referência técnica e clínica para defesa do sistema de triagem emergente de AVC.

---

## 1. Arquitetura em três motores e precedência determinística

A rota `POST /api/avaliar` (`backend/api/routes.py`) opera em cascata estrita com três motores, em ordem decrescente de precedência:

1. **Sinais de Alarme não-BE-FAST** (`backend/triagem/sinais_alarme.py`): `cefaleia_subita_intensa`, `perda_consciencia`, `convulsao`. Se qualquer um for verdadeiro, o resultado é `emergencia_fast` (`fonte_alerta = "regra_alarme"`) e o modelo estatístico **não é consultado**.
2. **Critério clínico BE-FAST** (`equilibrio_alterado`, `visao_alterada`, `face_caida`, `braco_fraco`, `fala_alterada`): se qualquer sinal for verdadeiro, o resultado é `emergencia_fast` (`fonte_alerta = "regra_fast"`) e o modelo **não é consultado**.
3. **Modelo estatístico (XGBoost)** (`backend/models_ml/predict.py`): acionado somente no modo `"completa"` quando alarme e BE-FAST são negativos, recebendo idade e os 15 sintomas secundários.

**Por que o determinístico tem precedência:** sinais focais agudos (BE-FAST) e sinais de alarme hemorrágico têm valor preditivo clínico estabelecido em diretrizes de emergência e exigem acionamento imediato. Delegar esses casos a um modelo treinado em sintomas inespecíficos criaria risco inaceitável de falso-negativo.

---

## 2. Origem e natureza do dataset

O classificador (`backend/models_ml/modelo_final.pkl`, XGBoost) foi treinado sobre um dataset público sintético do Kaggle de sintomas cardiovasculares/risco de AVC, binarizado pelo alvo `Stroke Risk (%) >= 50`.

**Limitação central:** por ser sintético e gerado por regras aditivas no dataset original, o problema apresenta separação quase perfeita (métricas próximas de 1,00 no conjunto de teste do treino). Isso **não** representa acurácia clínica em mundo real e justifica o papel secundário do modelo na triagem, sempre subordinado às regras determinísticas e ao piso de risco basal.

---

## 3. Pesos do risco basal

O módulo `backend/triagem/historico.py` calcula um escore inteiro aditivo a partir do histórico clínico e hábitos. O risco basal **nunca reduz** a classificação do modelo; apenas eleva o piso via `aplicar_piso()` (`baixo` → `moderado` → `alto`).

| Campo | Rótulo | Peso | Justificativa clínica |
|---|---|---:|---|
| `pes_avc_ait` | AVC ou AIT prévio | 3 | Maior preditor de recorrência; eleva o piso diretamente para `alto`. |
| `pes_fibrilacao_atrial` | Fibrilação atrial | 3 | Principal causa cardioembólica de AVC isquêmico grave; eleva o piso para `moderado`. |
| `pes_estenose_carotidea` | Estenose carotídea | 2 | Fonte aterotrombótica direta de isquemia cerebral. |
| `pes_anemia_falciforme` | Anemia falciforme | 2 | Vasculopatia oclusiva com alto risco de AVC, inclusive em jovens. |
| `pes_trombopatia` | Trombopatia | 2 | Estado pró-trombótico associado a eventos isquêmicos/venosos cerebrais. |
| `pes_cardiopatia_isquemica` | Cardiopatia isquêmica | 1 | Marcador de doença aterosclerótica sistêmica compartilhada. |
| `pes_dislipidemia` | Dislipidemia | 1 | Fator de risco vascular crônico para aterosclerose. |
| `pes_dm` | Diabetes | 1 | Acelera doença microvascular e macrovascular cerebral. |
| `pes_hiv` | HIV | 1 | Vasculopatia infecciosa/inflamatória e risco trombótico aumentado. |
| `pes_vdrl` | VDRL positivo | 1 | Rastreio de neurossífilis/arterite meningovascular. |
| `pes_estenose_renal` | Estenose renal | 1 | Marcador de hipertensão renovascular e aterosclerose difusa. |
| `pes_uso_farmacos` | Uso de fármacos | 1 | Fármacos com potencial pró-trombótico ou hipertensivo. |
| `fam_avc_ait` | Familiar de 1º grau com AVC/AIT | 1 | Predisposição genética/familiar a doença cerebrovascular. |
| `fam_malformacao_vascular` | Familiar com malformação vascular | 1 | Risco familiar de MAV/aneurismas intracranianos. |
| `tabagismo`, `sedentarismo`, `excesso_sal`, `drogas`, `estresse` | Hábitos de risco | 1 cada | Fatores modificáveis cumulativos, travados em `TETO_HABITOS = 4`. |
| `alcool` (`alto` / `medio` / `baixo`) | Consumo de álcool | 2 / 1 / 0 | Efeito dose-dependente no bloco de hábitos (sujeito ao `TETO_HABITOS = 4`). |

**Observação sobre `pes_hta`:** hipertensão arterial (`pes_hta`) **não** pontua no risco basal porque já entra diretamente como a feature `high_blood_pressure` do modelo XGBoost, evitando dupla contagem.

**Regras de piso (`piso()`):**
- Piso `alto`: `pes_avc_ait == True` ou `pontos >= 12`.
- Piso `moderado`: `pes_fibrilacao_atrial == True`, ou `>= 2` fatores com peso `>= 2`, ou `pontos >= 7`.

---

## 4. Limiares de probabilidade (`0,90` e `0,10`) e distribuição real

Em `backend/models_ml/predict.py` (e espelho `frontend/lib/prever-local.ts`):
- `probabilidade >= 0.90` → `"alto"`
- `probabilidade >= 0.10` → `"moderado"`
- `probabilidade < 0.10` → `"baixo"`

Percentis medidos sobre as 70 000 linhas do dataset (`backend/models_ml/distribuicao_probabilidade.py`):

| Estatística | Valor |
| --- | --- |
| Mínimo | `0,000000` |
| p10 | `0,000752` |
| p25 | `0,095051` |
| p50 | `0,983167` |
| p75 | `0,999843` |
| p90 | `0,999995` |
| p99 | `1,000000` |
| Máximo | `1,000000` |

- **Proporções acima dos cortes:** `> 0,10` = `74,71%` · `> 0,50` = `64,94%` · `> 0,90` = `54,91%`.
- **Distribuição resultante:** `25,3%` baixo · `~19,8%` moderado · `54,9%` alto.
- **Justificativa:** `LIMIAR_MODERADO = 0,10` coincide com o p25; `LIMIAR_ALTO = 0,90` fica entre o p50 e o p55. Ambos separam faixas com massa real, sem esvaziar a faixa intermediária.
- **Origem:** a separação perfeita em `Stroke Risk (%) >= 50` no dataset sintético satura o logit nos extremos, o que empurra os percentis para as bordas.
- **Limitação:** a probabilidade devolvida é um escore de separação, não risco calibrado; valores nos extremos não devem ser lidos como probabilidade absoluta de AVC.
- **Trabalho futuro:** calibração isotônica ou de Platt, levando em conta a dificuldade de espelhar o calibrador no caminho offline em JavaScript.

---

## 5. Janelas terapêuticas e marcos temporais

Implementado em `backend/triagem/janela_terapeutica.py` (`MARCOS_MIN`):
- **≤ 270 min (4,5 h):** `critico` (nível 1) — janela padrão de trombólise intravenosa e trombectomia.
- **271–360 min (6 h):** `trombectomia_ideal` (nível 2) — janela clássica de trombectomia mecânica.
- **361–480 min (8 h):** marco intermediário de protocolos antigos de trombectomia (exibido na régua de `marcos`).
- **361–1440 min (24 h):** `janela_estendida` (nível 3) — janela estendida de trombectomia para oclusão de grande vaso dependente de imagem de perfusão.
- **> 1440 min (> 24 h):** `suporte` (nível 4) — fora das janelas de reperfusão; recebe tag `fora_da_janela` e `ajustar_mensagem()` remove `"Cada minuto conta."`.

**Regra do início indeterminado / AVC do sono (`acordou_assim` / `desconhecido`):** quando não há `ultima_vez_visto_bem_iso`, o sistema **não rebaixa** o paciente para `suporte`; classifica como `indeterminado` (nível 3, prioridade `alta`), pois apenas neuroimagem define elegibilidade.

---

## 6. Cefaleia súbita como sinal de alarme e falso-positivo

- `cefaleia_subita_intensa` dispara alarme imediato e gera `sinais_alarme.nota` (`NOTA_HEMORRAGICA`), porque hemorragia subaracnóidea e hemorragia intraparenquimatosa podem cursar sem déficit focal no BE-FAST.
- `convulsao` e `perda_consciencia` são imitadores conhecidos de AVC (epilepsia, síncope). Na triagem emergente, assume-se conscientemente a sobre-triagem (falso-positivo aceitável) para não perder eventos graves.

---

## 7. Mapeamento de números de emergência (`111` / `112`)

Em `backend/api/mensagens.py`:
- `emergencia_fast` → `111` (CISP)
- `alto` e `moderado` → `112` (INEMA)

**Ressalva:** esta atribuição reflete a interpretação da orientação do projeto para o contexto angolano, não constituindo protocolo oficial publicado por autoridade sanitária.

---

## 8. Modelo adulto-cêntrico e aviso pediátrico

Para `age < 16`, `conduta.py` adiciona a tag `"pediatrico"` e preenche `aviso_pediatrico` informando que o modelo estatístico foi treinado em população adulta, mantendo válidos BE-FAST, sinais de alarme e risco basal.

---

## 9. `device_id` e registros legados

A migração `0008.add-device-id.sql` adiciona `device_id UUID` para particionar o histórico por dispositivo anônimo sem exigir login. Registros anteriores à migração permanecem com `device_id IS NULL` no banco e não aparecem nas consultas filtradas por `device_id`.

---

## 10. Paridade online/offline (`Math.fround`)

O modelo offline (`frontend/lib/stroke-model-export-f32.js`) é exportado de `modelo_final.pkl` via `m2cgen` (`backend/models_ml/exportar_modelo_js.py`). Sem `Math.fround(...)` nas comparações, a aritmética `float64` do JavaScript diverge dos limiares `float32` do XGBoost em até `0,58+` em fronteiras inteiras de idade. Com o pós-processamento `Math.fround(...)`, `backend/tests/test_paridade_offline.py` trava a paridade em `max_diff <= 1e-5` (observado `~2,07e-7` em 300 casos aleatórios).

---

## 11. Rate limit do assistente educativo

`backend/api/limite.py` aplica limite em memória por chave (`device_id` → `X-Forwarded-For` → `remote_addr`): **6 requisições por 60 s** e **80 por dia**, retornando HTTP `429`. Por ser em memória no processo Flask, o contador é reiniciado a cada restart e é válido para implantação em instância única.

---

## 12. O que o sistema NÃO faz

- **Não diagnostica:** é ferramenta de apoio à triagem inicial.
- **Não substitui avaliação médica/neurológica presencial.**
- **Não analisa neuroimagem** (TC/RM/perfusão), indispensável para trombólise, trombectomia e casos de início indeterminado.

