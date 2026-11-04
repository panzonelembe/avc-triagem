-- Complete the assessment schema required by the current API.
ALTER TABLE avaliacoes
    ADD COLUMN IF NOT EXISTS equilibrio_alterado BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS visao_alterada BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_avaliacoes_created_at
    ON avaliacoes (created_at DESC);