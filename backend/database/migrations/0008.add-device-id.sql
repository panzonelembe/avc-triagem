-- Identidade anônima de dispositivo: sem login, mas com histórico particionado.
ALTER TABLE avaliacoes
    ADD COLUMN IF NOT EXISTS device_id UUID;

CREATE INDEX IF NOT EXISTS idx_avaliacoes_device_created
    ON avaliacoes (device_id, created_at DESC);

