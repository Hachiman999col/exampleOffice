-- Fase 3: los parámetros de la empresa pasan a companyParams y admiten override global.
ALTER TABLE params RENAME TO "companyParams";
ALTER TRIGGER params_set_last_update ON "companyParams" RENAME TO "companyParams_set_last_update";
ALTER INDEX IF EXISTS params_pkey RENAME TO "companyParams_pkey";

ALTER TABLE "companyParams" ADD COLUMN IF NOT EXISTS "parentCode" text;
ALTER TABLE "companyParams" ADD COLUMN IF NOT EXISTS "globalParamId" uuid;

CREATE INDEX IF NOT EXISTS "companyParams_type_idx" ON "companyParams" (type);
CREATE INDEX IF NOT EXISTS "companyParams_global_idx" ON "companyParams" ("globalParamId");
