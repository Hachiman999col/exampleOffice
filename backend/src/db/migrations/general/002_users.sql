-- Los nombres de columna siguen la lista indicada para la tabla de usuarios.
CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  "lastName" text NOT NULL,
  "Rol" text NOT NULL,
  units jsonb NOT NULL DEFAULT '[]'::jsonb,
  notifications jsonb NOT NULL DEFAULT '[]'::jsonb,
  email text NOT NULL,
  "typeDocument" text NOT NULL,
  document text NOT NULL,
  addres text NOT NULL DEFAULT '',
  "lastUpdate" timestamptz NOT NULL DEFAULT now(),
  "dateCreated" timestamptz NOT NULL DEFAULT now(),
  active boolean NOT NULL DEFAULT true,
  password text NOT NULL,
  company uuid NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  CONSTRAINT users_company_document_unique UNIQUE (company, "typeDocument", document)
);

CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_unique ON users (lower(email));
CREATE INDEX IF NOT EXISTS users_company_idx ON users (company);
