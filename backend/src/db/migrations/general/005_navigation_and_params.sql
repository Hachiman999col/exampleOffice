-- Fase 3: navegación, permisos por rol y parámetros globales.

CREATE OR REPLACE FUNCTION "setLastUpdate"() RETURNS trigger AS $$
BEGIN
  NEW."lastUpdate" = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TABLE IF NOT EXISTS menu (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  "iconName" text,
  route text NOT NULL,
  icon text,
  "isChild" boolean NOT NULL DEFAULT false,
  "fatherName" text,
  "uuidFather" uuid,
  active boolean NOT NULL DEFAULT true,
  "lastUpdate" timestamptz NOT NULL DEFAULT now(),
  "dateCreated" timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS menu_set_last_update ON menu;
CREATE TRIGGER menu_set_last_update
  BEFORE UPDATE ON menu
  FOR EACH ROW EXECUTE FUNCTION "setLastUpdate"();

CREATE TABLE IF NOT EXISTS "menuPermissions" (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "menuId" uuid NOT NULL REFERENCES menu(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('admin', 'Administrador', 'proveedor', 'cliente')),
  active boolean NOT NULL DEFAULT true,
  "lastUpdate" timestamptz NOT NULL DEFAULT now(),
  "dateCreated" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT "menuPermissions_menu_role_unique" UNIQUE ("menuId", role)
);

DROP TRIGGER IF EXISTS "menuPermissions_set_last_update" ON "menuPermissions";
CREATE TRIGGER "menuPermissions_set_last_update"
  BEFORE UPDATE ON "menuPermissions"
  FOR EACH ROW EXECUTE FUNCTION "setLastUpdate"();

-- Parámetros globales (tipos de documento, departamentos y municipios).
CREATE TABLE IF NOT EXISTS params (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL,
  name text NOT NULL,
  label text,
  value text,
  code text,
  "parentCode" text,
  "lastUpdate" timestamptz NOT NULL DEFAULT now(),
  "dateCreated" timestamptz NOT NULL DEFAULT now(),
  active boolean NOT NULL DEFAULT true
);

CREATE INDEX IF NOT EXISTS params_type_idx ON params (type);
CREATE INDEX IF NOT EXISTS params_parent_code_idx ON params ("parentCode");
CREATE UNIQUE INDEX IF NOT EXISTS params_type_code_unique ON params (type, code) WHERE code IS NOT NULL;

DROP TRIGGER IF EXISTS params_set_last_update ON params;
CREATE TRIGGER params_set_last_update
  BEFORE UPDATE ON params
  FOR EACH ROW EXECUTE FUNCTION "setLastUpdate"();

-- Menú inicial por rol.
INSERT INTO menu (id, name, "iconName", route, icon, "isChild", active) VALUES
  ('10000000-0000-4000-8000-000000000001', 'Empresas', 'business', '/companies', 'building', false, true),
  ('10000000-0000-4000-8000-000000000002', 'Usuarios', 'people', '/users', 'users', false, true),
  ('10000000-0000-4000-8000-000000000003', 'Logs', 'list', '/logs', 'file-text', false, true),
  ('10000000-0000-4000-8000-000000000004', 'Información legal', 'scale', '/legal-info', 'shield', false, true),
  ('10000000-0000-4000-8000-000000000005', 'Navegación', 'menu', '/navigation', 'compass', false, true),
  ('10000000-0000-4000-8000-000000000006', 'Parámetros', 'settings', '/company-params', 'sliders', false, true),
  ('10000000-0000-4000-8000-000000000007', 'Formularios', 'form', '/forms', 'clipboard', false, true),
  ('10000000-0000-4000-8000-000000000008', 'Invitaciones', 'mail', '/invitations', 'send', false, true),
  ('10000000-0000-4000-8000-000000000009', 'Análisis', 'chart', '/analysis', 'bar-chart', false, true),
  ('10000000-0000-4000-8000-000000000010', 'Mis invitaciones', 'inbox', '/my-invitations', 'inbox', false, true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO "menuPermissions" ("menuId", role, active) VALUES
  ('10000000-0000-4000-8000-000000000001', 'admin', true),
  ('10000000-0000-4000-8000-000000000002', 'admin', true),
  ('10000000-0000-4000-8000-000000000003', 'admin', true),
  ('10000000-0000-4000-8000-000000000004', 'Administrador', true),
  ('10000000-0000-4000-8000-000000000005', 'Administrador', true),
  ('10000000-0000-4000-8000-000000000006', 'Administrador', true),
  ('10000000-0000-4000-8000-000000000007', 'Administrador', true),
  ('10000000-0000-4000-8000-000000000008', 'proveedor', true),
  ('10000000-0000-4000-8000-000000000009', 'proveedor', true),
  ('10000000-0000-4000-8000-000000000010', 'cliente', true)
ON CONFLICT ("menuId", role) DO NOTHING;
