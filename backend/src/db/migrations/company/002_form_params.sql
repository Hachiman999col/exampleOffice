-- Parámetros de formularios de la empresa.
-- userId apunta a users.id de la base general; no puede haber FK entre bases.
CREATE TABLE IF NOT EXISTS "formParams" (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  "logName" text NOT NULL,
  "userId" uuid NOT NULL,
  "lastUpdate" timestamptz NOT NULL DEFAULT now(),
  active boolean NOT NULL DEFAULT true,
  "expirationDate" timestamptz,
  status text NOT NULL DEFAULT 'active',
  "dateCreated" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "formParams_user_idx" ON "formParams" ("userId");
