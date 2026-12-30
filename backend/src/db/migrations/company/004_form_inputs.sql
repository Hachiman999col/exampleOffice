-- Inputs (campos) de formularios de la empresa.
-- Se respeta el nombre exacto "requiered".
-- nameValidations se guarda como jsonb porque su formato aún no está definido.
CREATE TABLE IF NOT EXISTS "formInputs" (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  label text NOT NULL,
  description text,
  type text NOT NULL,
  "optionParam" text,
  active boolean NOT NULL DEFAULT true,
  requiered boolean NOT NULL DEFAULT false,
  "hiddenValidationName" text,
  "nameValidations" jsonb NOT NULL DEFAULT '[]'::jsonb,
  "lastUpdate" timestamptz NOT NULL DEFAULT now(),
  "dateCreated" timestamptz NOT NULL DEFAULT now()
);
