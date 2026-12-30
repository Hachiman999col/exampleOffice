-- Secciones de formularios de la empresa.
CREATE TABLE IF NOT EXISTS "formSections" (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  "logName" text NOT NULL,
  "codeSection" text NOT NULL,
  description text CHECK (description IS NULL OR char_length(description) <= 300),
  "lastUpdate" timestamptz NOT NULL DEFAULT now(),
  active boolean NOT NULL DEFAULT true,
  "dateCreated" timestamptz NOT NULL DEFAULT now()
);
