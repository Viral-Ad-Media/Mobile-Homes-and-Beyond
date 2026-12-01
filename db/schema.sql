-- Database schema. Mirrored in lib/db/schema.ts; keep the two in sync.
-- Every statement is idempotent: scripts/db-setup.mjs runs this file on each build.

CREATE TABLE IF NOT EXISTS categories (
  slug text PRIMARY KEY,
  name text NOT NULL,
  description text NOT NULL DEFAULT ''
);
ALTER TABLE categories ADD COLUMN IF NOT EXISTS parent text;

CREATE TABLE IF NOT EXISTS tags (
  slug text PRIMARY KEY,
  name text NOT NULL,
  description text NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS entries (
  id serial PRIMARY KEY,
  type text NOT NULL CHECK (type IN ('post', 'page')),
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  status text NOT NULL DEFAULT 'published',
  published_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  featured_image text,
  excerpt text NOT NULL DEFAULT '',
  html text NOT NULL DEFAULT '',
  seo_title text,
  seo_description text
);
-- Statuses: published, future (scheduled), pending (awaiting review), draft, private, trash
ALTER TABLE entries DROP CONSTRAINT IF EXISTS entries_status_check;
ALTER TABLE entries ADD CONSTRAINT entries_status_check CHECK (status IN ('published', 'future', 'pending', 'draft', 'private', 'trash'));
ALTER TABLE entries ADD COLUMN IF NOT EXISTS focus_keyword text NOT NULL DEFAULT '';
ALTER TABLE entries ADD COLUMN IF NOT EXISTS seo_score integer;
ALTER TABLE entries ADD COLUMN IF NOT EXISTS featured_image_alt text;
ALTER TABLE entries ADD COLUMN IF NOT EXISTS show_toc boolean NOT NULL DEFAULT true;
ALTER TABLE entries ADD COLUMN IF NOT EXISTS author_id text;
ALTER TABLE entries ADD COLUMN IF NOT EXISTS canonical_url text;
ALTER TABLE entries ADD COLUMN IF NOT EXISTS robots_noindex boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS entry_categories (
  entry_id integer NOT NULL REFERENCES entries(id) ON DELETE CASCADE,
  category_slug text NOT NULL REFERENCES categories(slug) ON DELETE CASCADE ON UPDATE CASCADE,
  position integer NOT NULL DEFAULT 0,
  PRIMARY KEY (entry_id, category_slug)
);

CREATE TABLE IF NOT EXISTS entry_tags (
  entry_id integer NOT NULL REFERENCES entries(id) ON DELETE CASCADE,
  tag_slug text NOT NULL REFERENCES tags(slug) ON DELETE CASCADE ON UPDATE CASCADE,
  PRIMARY KEY (entry_id, tag_slug)
);

-- Revisions and autosaves (kind = 'revision' | 'autosave')
CREATE TABLE IF NOT EXISTS revisions (
  id serial PRIMARY KEY,
  entry_id integer NOT NULL REFERENCES entries(id) ON DELETE CASCADE,
  kind text NOT NULL DEFAULT 'revision',
  author_id text,
  title text NOT NULL,
  html text NOT NULL DEFAULT '',
  excerpt text NOT NULL DEFAULT '',
  seo_title text,
  seo_description text,
  focus_keyword text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS revisions_entry_idx ON revisions (entry_id, created_at DESC);

CREATE TABLE IF NOT EXISTS media (
  id serial PRIMARY KEY,
  url text NOT NULL UNIQUE,
  filename text NOT NULL,
  mime text NOT NULL DEFAULT 'image/jpeg',
  size integer,
  width integer,
  height integer,
  alt text NOT NULL DEFAULT '',
  title text NOT NULL DEFAULT '',
  caption text NOT NULL DEFAULT '',
  author_id text,
  uploaded_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS affiliate_products (
  id serial PRIMARY KEY,
  name text NOT NULL,
  url text NOT NULL,
  image text NOT NULL DEFAULT '',
  price text NOT NULL DEFAULT '',
  rating numeric(2,1),
  badge text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  pros text NOT NULL DEFAULT '',
  button_text text NOT NULL DEFAULT 'Check price on Amazon',
  layout text NOT NULL DEFAULT 'horizontal',
  accent text NOT NULL DEFAULT '',
  featured boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS redirects (
  id serial PRIMARY KEY,
  source text NOT NULL UNIQUE,
  destination text NOT NULL,
  code integer NOT NULL DEFAULT 301,
  hits integer NOT NULL DEFAULT 0,
  last_hit_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Settings, menus and widgets (key/value, JSON)
CREATE TABLE IF NOT EXISTS options (
  key text PRIMARY KEY,
  value jsonb NOT NULL
);

-- Better Auth core tables
CREATE TABLE IF NOT EXISTS "user" (
  id text PRIMARY KEY,
  name text NOT NULL,
  email text NOT NULL UNIQUE,
  email_verified boolean NOT NULL DEFAULT false,
  image text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
-- WordPress roles: administrator, editor, author, contributor, subscriber.
-- Only the first account can sign itself up (see lib/auth.ts), so the default is administrator.
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'administrator';
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS bio text NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS session (
  id text PRIMARY KEY,
  expires_at timestamptz NOT NULL,
  token text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  ip_address text,
  user_agent text,
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS account (
  id text PRIMARY KEY,
  account_id text NOT NULL,
  provider_id text NOT NULL,
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  access_token text,
  refresh_token text,
  id_token text,
  access_token_expires_at timestamptz,
  refresh_token_expires_at timestamptz,
  scope text,
  password text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS verification (
  id text PRIMARY KEY,
  identifier text NOT NULL,
  value text NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
