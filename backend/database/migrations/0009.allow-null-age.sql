-- Triagem de emergência rápida: com um sinal BE-FAST ou de alarme marcado,
-- a idade passa a ser opcional para não atrasar o socorro. NULL significa
-- "não informada". A triagem completa continua a exigir idade (validação
-- na API), porque o modelo precisa dela.
ALTER TABLE avaliacoes ALTER COLUMN age DROP NOT NULL;
