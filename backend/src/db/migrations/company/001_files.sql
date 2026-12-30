CREATE TABLE IF NOT EXISTS files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  "storageKey" text NOT NULL,
  "mimeType" text NOT NULL DEFAULT 'application/octet-stream',
  size bigint NOT NULL CHECK (size >= 0),
  "dateCreated" timestamptz NOT NULL DEFAULT now(),
  "lastUpdate" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT files_storage_key_unique UNIQUE ("storageKey")
);

CREATE INDEX IF NOT EXISTS files_date_created_idx ON files ("dateCreated" DESC);
