BEGIN;
CREATE TABLE IF NOT EXISTS licenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_name text NOT NULL CHECK (length(trim(client_name)) BETWEEN 1 AND 120),
  license_key_hash text NOT NULL UNIQUE,
  license_key_prefix text NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked')),
  device_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  last_verified_at timestamptz,
  revoked_at timestamptz,
  CHECK ((status = 'revoked') = (revoked_at IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS licenses_created ON licenses(created_at DESC);
CREATE TABLE IF NOT EXISTS admin_sessions (
  token_hash text PRIMARY KEY,
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS session_expiry ON admin_sessions(expires_at);
COMMIT;
