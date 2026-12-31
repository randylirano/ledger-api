-- Up Migration

-- Tables return one vertical slice at a time, each in the migration of the module that needs it.
-- Only accounts stays for now.
DROP TABLE idempotency_keys;
DROP TABLE balances;
DROP TABLE postings;
DROP TABLE entries;

-- Down Migration

-- Restores the tables exactly as the init migration created them (structure only, not rows).
CREATE TABLE entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  idempotency_key text UNIQUE,
  description text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE postings (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  entry_id uuid NOT NULL REFERENCES entries(id),
  account_id uuid NOT NULL REFERENCES accounts(id),
  amount bigint NOT NULL CHECK (amount <> 0), -- minor units; positive = credit, negative = debit
  currency char(3) NOT NULL
);
CREATE INDEX ON postings (account_id, id);

CREATE TABLE balances (
  account_id uuid PRIMARY KEY REFERENCES accounts(id),
  balance bigint NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE idempotency_keys (
  key text PRIMARY KEY,
  request_hash text NOT NULL,
  response jsonb,
  status text NOT NULL, -- in_progress | completed
  created_at timestamptz NOT NULL DEFAULT now()
);
