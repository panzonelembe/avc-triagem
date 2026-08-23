-- Adiciona o campo sexo, pedido pela orientadora para analise de
-- distribuicao de risco de AVC por sexo/genero (grafico no dashboard).
-- Nao entra como feature do modelo de ML (que continua a usar so os
-- 15 sintomas + idade) - e so um campo de registo e visualizacao.
ALTER TABLE avaliacoes ADD COLUMN sexo VARCHAR(20);

CREATE INDEX idx_avaliacoes_sexo ON avaliacoes (sexo);