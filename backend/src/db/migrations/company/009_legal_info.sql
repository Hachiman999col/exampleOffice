-- Fase 3: información legal por empresa.
CREATE TABLE IF NOT EXISTS "legalInfo" (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  title text NOT NULL,
  content text NOT NULL,
  links jsonb NOT NULL DEFAULT '[]'::jsonb,
  file uuid REFERENCES files(id) ON DELETE SET NULL,
  active boolean NOT NULL DEFAULT true,
  "lastUpdate" timestamptz NOT NULL DEFAULT now(),
  "dateCreated" timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS "legalInfo_set_last_update" ON "legalInfo";
CREATE TRIGGER "legalInfo_set_last_update"
  BEFORE UPDATE ON "legalInfo"
  FOR EACH ROW EXECUTE FUNCTION "setLastUpdate"();
