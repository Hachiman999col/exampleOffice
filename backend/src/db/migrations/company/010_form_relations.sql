-- Fase 4: relaciones y orden entre form, formSections y formInputs.
ALTER TABLE "formSections" ADD COLUMN IF NOT EXISTS "formId" uuid REFERENCES form(id) ON DELETE CASCADE;
ALTER TABLE "formSections" ADD COLUMN IF NOT EXISTS "order" integer NOT NULL DEFAULT 0;

ALTER TABLE "formInputs" ADD COLUMN IF NOT EXISTS "sectionId" uuid REFERENCES "formSections"(id) ON DELETE CASCADE;
ALTER TABLE "formInputs" ADD COLUMN IF NOT EXISTS "order" integer NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS "formSections_form_idx" ON "formSections" ("formId");
CREATE INDEX IF NOT EXISTS "formInputs_section_idx" ON "formInputs" ("sectionId");
