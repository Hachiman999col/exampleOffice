-- La tabla formParams pasa a llamarse form.
ALTER TABLE "formParams" RENAME TO form;
ALTER TRIGGER "formParams_set_last_update" ON form RENAME TO form_set_last_update;
ALTER INDEX IF EXISTS "formParams_pkey" RENAME TO form_pkey;
ALTER INDEX IF EXISTS "formParams_user_idx" RENAME TO form_user_idx;

-- Parámetros generales de la empresa.
CREATE TABLE IF NOT EXISTS params (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL,
  name text NOT NULL,
  label text,
  value text,
  code text,
  "lastUpdate" timestamptz NOT NULL DEFAULT now(),
  "dateCreated" timestamptz NOT NULL DEFAULT now(),
  active boolean NOT NULL DEFAULT true
);

DROP TRIGGER IF EXISTS params_set_last_update ON params;
CREATE TRIGGER params_set_last_update
  BEFORE UPDATE ON params
  FOR EACH ROW EXECUTE FUNCTION "setLastUpdate"();
