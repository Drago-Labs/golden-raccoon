CREATE TABLE IF NOT EXISTS workbench_changes (
  revision BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  workbench TEXT NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('enabled', 'beta', 'disabled')),
  actor TEXT NOT NULL,
  reason TEXT NOT NULL,
  changed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS workbench_changes_latest
  ON workbench_changes (workbench, revision DESC);
