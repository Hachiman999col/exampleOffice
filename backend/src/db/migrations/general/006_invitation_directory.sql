-- Fase 5: directorio general de invitaciones para resolver /form/<uuid> sin sesión.
CREATE TABLE IF NOT EXISTS "invitationDirectory" (
  "invitationId" uuid PRIMARY KEY,
  "companyId" uuid NOT NULL,
  "userId" uuid NOT NULL,
  "dateCreated" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "invitationDirectory_company_idx" ON "invitationDirectory" ("companyId");
CREATE INDEX IF NOT EXISTS "invitationDirectory_user_idx" ON "invitationDirectory" ("userId");
