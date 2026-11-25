-- A janela terapêutica é o dado mais decisivo da triagem de AVC e precisa
-- ser persistida, não só devolvida na resposta.
ALTER TABLE avaliacoes
    ADD COLUMN IF NOT EXISTS tempo_inicio_tipo VARCHAR(20),
    ADD COLUMN IF NOT EXISTS inicio_em TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS ultima_vez_visto_bem_em TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS janela_estado VARCHAR(25),
    ADD COLUMN IF NOT EXISTS janela_minutos INTEGER;

ALTER TABLE avaliacoes
    DROP CONSTRAINT IF EXISTS avaliacoes_tempo_inicio_tipo_check;
ALTER TABLE avaliacoes
    ADD CONSTRAINT avaliacoes_tempo_inicio_tipo_check
    CHECK (tempo_inicio_tipo IS NULL OR tempo_inicio_tipo IN ('exato', 'acordou_assim', 'desconhecido'));

CREATE INDEX IF NOT EXISTS idx_avaliacoes_janela_estado ON avaliacoes (janela_estado);

