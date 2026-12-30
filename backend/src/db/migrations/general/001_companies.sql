CREATE TABLE IF NOT EXISTS companies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL,
  "dbName" text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  "dateCreated" timestamptz NOT NULL DEFAULT now(),
  "lastUpdate" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT companies_slug_unique UNIQUE (slug),
  CONSTRAINT companies_db_name_unique UNIQUE ("dbName")
);
