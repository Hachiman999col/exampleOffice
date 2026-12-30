-- Fase 5: invitaciones, OTP, respuestas del formulario y análisis inicial.

CREATE TABLE IF NOT EXISTS invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "userId" uuid NOT NULL,
  "typeForm" uuid NOT NULL REFERENCES form(id) ON DELETE RESTRICT,
  "createdBy" uuid,
  active boolean NOT NULL DEFAULT true,
  "lastUpdate" timestamptz NOT NULL DEFAULT now(),
  "dateCreated" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS invitations_user_idx ON invitations ("userId");

DROP TRIGGER IF EXISTS invitations_set_last_update ON invitations;
CREATE TRIGGER invitations_set_last_update
  BEFORE UPDATE ON invitations
  FOR EACH ROW EXECUTE FUNCTION "setLastUpdate"();

CREATE TABLE IF NOT EXISTS "invitationOtp" (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "invitationId" uuid NOT NULL REFERENCES invitations(id) ON DELETE CASCADE,
  "codeHash" text NOT NULL,
  "expiresAt" timestamptz NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  "consumedAt" timestamptz,
  "dateCreated" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "invitationOtp_invitation_idx" ON "invitationOtp" ("invitationId", "dateCreated" DESC);

CREATE TABLE IF NOT EXISTS "formAnswers" (
  "invitationId" uuid PRIMARY KEY REFERENCES invitations(id) ON DELETE CASCADE,
  "values" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "formStatus" text NOT NULL DEFAULT 'draft' CHECK ("formStatus" IN ('draft', 'finish')),
  "finishedAt" timestamptz,
  "lastUpdate" timestamptz NOT NULL DEFAULT now(),
  "dateCreated" timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS "formAnswers_set_last_update" ON "formAnswers";
CREATE TRIGGER "formAnswers_set_last_update"
  BEFORE UPDATE ON "formAnswers"
  FOR EACH ROW EXECUTE FUNCTION "setLastUpdate"();

CREATE TABLE IF NOT EXISTS analysis (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "uuidInvitacion" uuid NOT NULL UNIQUE REFERENCES invitations(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'finish')),
  "dateStart" timestamptz,
  "dateEnd" timestamptz,
  theme text,
  observation text,
  "paidTransport" boolean NOT NULL DEFAULT false,
  "lastUpdate" timestamptz NOT NULL DEFAULT now(),
  "dateCreated" timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS analysis_set_last_update ON analysis;
CREATE TRIGGER analysis_set_last_update
  BEFORE UPDATE ON analysis
  FOR EACH ROW EXECUTE FUNCTION "setLastUpdate"();
