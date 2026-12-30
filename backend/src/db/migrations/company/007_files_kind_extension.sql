-- Fase 2: tipo de archivo (subido o generado) y extensión.
ALTER TABLE files ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'uploaded';
ALTER TABLE files ADD COLUMN IF NOT EXISTS extension text NOT NULL DEFAULT '';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'files_kind_check') THEN
    ALTER TABLE files
      ADD CONSTRAINT files_kind_check CHECK (kind IN ('uploaded', 'generate'));
  END IF;
END $$;

-- Completa la extensión de registros anteriores a partir del nombre.
UPDATE files
SET extension = lower(substring(name from '\.([^./]+)$'))
WHERE extension = '' AND name ~ '\.[^.]+$';
