# Database Migrations

Golden Raccoon keeps one migration source: versioned SQL files in `db/migrations/`.
Apply them with `node scripts/migrate.mjs`.

`frontend/src/server/storage/schema.sql` is the adapter expected-schema snapshot.
It is not a second place to invent tables. After migrations run, CI compares the
live database with that snapshot and with columns referenced by the storage adapters.

Companion files:

- `*.sql` — forward migration, applied in filename order
- `*.rollback.sql` / `*.down.sql` — manual rollback only
- `*.validate.sql` — optional post-apply checks

The runner skips companion files and records applied names in `migration_history`.

## Running migrations

```sh
DATABASE_URL=postgres://postgres:postgres@localhost:5432/golden_raccoon \
  node scripts/migrate.mjs
```

Then verify the adapter contract:

```sh
DATABASE_URL=postgres://postgres:postgres@localhost:5432/golden_raccoon \
  node scripts/schema-drift-check.mjs
```

## Creating a migration

1. Add the next numbered file, for example `db/migrations/0006_add_settlement_note.sql`.
   Use a zero-padded prefix so lexical order matches apply order.
2. Write idempotent SQL (`IF NOT EXISTS`, guarded `ALTER TABLE`) when the change
   must be safe on databases that already received `schema.sql`.
3. Do not wrap the file in `BEGIN` / `COMMIT`. The runner already applies each
   file in a transaction.
4. Never edit a migration that may already be recorded in `migration_history`.
   Add a new numbered file instead.
5. If the storage adapter reads or writes a new table or column, update
   `frontend/src/server/storage/schema.sql` in the same change so the expected
   snapshot stays aligned.
6. Apply the new file to an empty Postgres database and run the drift check.
   CI fails when a column used by the adapter is missing from migrations.

```sh
createdb golden_raccoon_migrate
DATABASE_URL=postgres://postgres:postgres@localhost:5432/golden_raccoon_migrate \
  node scripts/migrate.mjs
DATABASE_URL=postgres://postgres:postgres@localhost:5432/golden_raccoon_migrate \
  node scripts/schema-drift-check.mjs
```
