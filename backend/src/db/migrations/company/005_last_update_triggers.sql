-- Actualiza lastUpdate automáticamente en cada UPDATE de las tablas de la empresa.
CREATE OR REPLACE FUNCTION "setLastUpdate"() RETURNS trigger AS $$
BEGIN
  NEW."lastUpdate" = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS files_set_last_update ON files;
CREATE TRIGGER files_set_last_update
  BEFORE UPDATE ON files
  FOR EACH ROW EXECUTE FUNCTION "setLastUpdate"();

DROP TRIGGER IF EXISTS "formParams_set_last_update" ON "formParams";
CREATE TRIGGER "formParams_set_last_update"
  BEFORE UPDATE ON "formParams"
  FOR EACH ROW EXECUTE FUNCTION "setLastUpdate"();

DROP TRIGGER IF EXISTS "formSections_set_last_update" ON "formSections";
CREATE TRIGGER "formSections_set_last_update"
  BEFORE UPDATE ON "formSections"
  FOR EACH ROW EXECUTE FUNCTION "setLastUpdate"();

DROP TRIGGER IF EXISTS "formInputs_set_last_update" ON "formInputs";
CREATE TRIGGER "formInputs_set_last_update"
  BEFORE UPDATE ON "formInputs"
  FOR EACH ROW EXECUTE FUNCTION "setLastUpdate"();
