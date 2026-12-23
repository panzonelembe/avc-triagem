-- Só funciona se não houver registos com age NULL.
ALTER TABLE avaliacoes ALTER COLUMN age SET NOT NULL;
