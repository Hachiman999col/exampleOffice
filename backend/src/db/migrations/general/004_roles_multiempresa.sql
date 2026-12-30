-- Fase 1: roles, multiempresa, datos ampliados de empresa y bitácora.

ALTER TABLE companies ADD COLUMN IF NOT EXISTS "legalName" text;
ALTER TABLE companies ADD COLUMN IF NOT EXISTS nit text;
ALTER TABLE companies ADD COLUMN IF NOT EXISTS "logoFileId" uuid;
ALTER TABLE companies ADD COLUMN IF NOT EXISTS "mainResponsible" uuid;

CREATE TABLE IF NOT EXISTS "userCompanies" (
  "userId" uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  "companyId" uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  "dateCreated" timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY ("userId", "companyId")
);

CREATE INDEX IF NOT EXISTS "userCompanies_company_idx" ON "userCompanies" ("companyId");

-- Pasa la relación actual (un usuario = una empresa) a la tabla de pertenencia.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'company'
  ) THEN
    INSERT INTO "userCompanies" ("userId", "companyId")
    SELECT id, company FROM users WHERE company IS NOT NULL
    ON CONFLICT DO NOTHING;

    ALTER TABLE users DROP COLUMN company;
  END IF;
END $$;

-- Roles permitidos. NOT VALID deja intactos los datos viejos, pero valida escrituras nuevas.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_role_check') THEN
    ALTER TABLE users
      ADD CONSTRAINT users_role_check
      CHECK ("Rol" IN ('admin', 'Administrador', 'proveedor', 'cliente')) NOT VALID;
  END IF;
END $$;

-- Bitácora de acciones del sistema. No usa FK para conservar el historial.
CREATE TABLE IF NOT EXISTS logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "companyId" uuid,
  "userId" uuid,
  action text NOT NULL,
  entity text NOT NULL,
  "entityId" uuid,
  detail jsonb NOT NULL DEFAULT '{}'::jsonb,
  "dateCreated" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS logs_date_created_idx ON logs ("dateCreated" DESC);
CREATE INDEX IF NOT EXISTS logs_company_idx ON logs ("companyId");
CREATE INDEX IF NOT EXISTS logs_user_idx ON logs ("userId");
