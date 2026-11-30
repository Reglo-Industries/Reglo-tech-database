export const SCHEMA = `
CREATE TABLE IF NOT EXISTS companies (
  id text PRIMARY KEY,
  name text NOT NULL,
  short_name text NOT NULL,
  monogram text NOT NULL,
  is_parent boolean NOT NULL DEFAULT false,
  color text NOT NULL,
  logo_data_url text,
  updated_at timestamptz NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS companies_one_parent ON companies ((true)) WHERE is_parent;

CREATE TABLE IF NOT EXISTS people (
  id text PRIMARY KEY,
  company_id text NOT NULL REFERENCES companies (id) ON DELETE CASCADE,
  name text NOT NULL,
  designation text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL
);

CREATE INDEX IF NOT EXISTS people_company ON people (company_id);

CREATE TABLE IF NOT EXISTS assets (
  id text PRIMARY KEY,
  company_id text NOT NULL REFERENCES companies (id) ON DELETE CASCADE,
  person_id text REFERENCES people (id) ON DELETE SET NULL,
  asset_tag text NOT NULL,
  category text NOT NULL,
  name text NOT NULL,
  serial text NOT NULL DEFAULT '',
  cpu text NOT NULL DEFAULT '',
  ram text NOT NULL DEFAULT '',
  storage text NOT NULL DEFAULT '',
  display text NOT NULL DEFAULT '',
  coverage text NOT NULL DEFAULT 'none',
  coverage_until text NOT NULL DEFAULT '',
  cover_ref text NOT NULL DEFAULT '',
  antivirus text NOT NULL DEFAULT 'not_applicable',
  email text NOT NULL DEFAULT '',
  password text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL,
  CONSTRAINT assets_category CHECK (category IN ('laptop', 'mouse', 'phone', 'charger', 'other')),
  CONSTRAINT assets_coverage CHECK (coverage IN ('amc', 'warranty', 'none')),
  CONSTRAINT assets_antivirus CHECK (antivirus IN ('installed', 'missing', 'not_applicable'))
);

ALTER TABLE assets ADD COLUMN IF NOT EXISTS email text NOT NULL DEFAULT '';
ALTER TABLE assets ADD COLUMN IF NOT EXISTS password text NOT NULL DEFAULT '';

DROP INDEX IF EXISTS assets_tag;
CREATE UNIQUE INDEX IF NOT EXISTS assets_tag_category ON assets (asset_tag, category);
CREATE INDEX IF NOT EXISTS assets_company ON assets (company_id);
CREATE INDEX IF NOT EXISTS assets_person ON assets (person_id);

CREATE TABLE IF NOT EXISTS licenses (
  id text PRIMARY KEY,
  holder text NOT NULL,
  category text NOT NULL DEFAULT '',
  plan text NOT NULL DEFAULT '',
  seats text NOT NULL DEFAULT '',
  amount text NOT NULL DEFAULT '',
  expires_on text NOT NULL DEFAULT '',
  card text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL
);
`;
