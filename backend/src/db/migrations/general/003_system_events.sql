CREATE TABLE IF NOT EXISTS "systemEvents" (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  "scheduledAt" timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'done', 'failed')),
  attempts integer NOT NULL DEFAULT 0,
  "lastError" text,
  "processedAt" timestamptz,
  "dateCreated" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "systemEvents_pending_idx" ON "systemEvents" ("scheduledAt") WHERE status = 'pending';
