#!/usr/bin/env node
/**
 * Compare a migrated Postgres database with the storage adapter contract.
 *
 * Fails when:
 *  - a table or column from frontend/src/server/storage/schema.sql is missing
 *  - a column referenced by adapter SQL / row mappers is missing
 *  - leftover SQL still lives under frontend/src/server/storage/migrations
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadPg } from "./lib/load-pg.mjs";

const { Client } = loadPg();
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const EXPECTED_SCHEMA = "adapter_expected";
const ADAPTER_SCHEMA_PATH = path.join(root, "frontend/src/server/storage/schema.sql");
const LEGACY_MIGRATIONS_DIR = path.join(root, "frontend/src/server/storage/migrations");

const ADAPTER_SOURCE_FILES = [
  "frontend/src/server/storage/postgresAdapter.ts",
  "frontend/src/server/storage/supabase.ts",
  "frontend/src/server/storage/adapters/supabase.ts",
  "frontend/src/server/storage/adapters/types.ts",
  "frontend/src/server/research/watchlist-collections/postgresRepository.ts",
  "frontend/src/server/operations/workbenches/store.ts",
];

const ROW_MAPPER_TABLES = {
  agentRunToRow: "agent_runs",
  recommendationToRow: "recommendations",
  transactionToRow: "transactions",
  transactionObservationToRow: "transaction_observations",
  approvalToRow: "approvals",
  userRuleToRow: "user_rules",
  x402ReceiptToRow: "x402_payment_receipts",
  riskSnapshotToRow: "risk_snapshots",
  alertDeliveryToRow: "alert_deliveries",
};

function listSqlFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((file) => file.endsWith(".sql"));
}

async function columnsByTable(client, schemaName) {
  const { rows } = await client.query(
    `
      SELECT table_name, column_name
      FROM information_schema.columns
      WHERE table_schema = $1
      ORDER BY table_name, column_name
    `,
    [schemaName],
  );

  const tables = new Map();
  for (const row of rows) {
    if (!tables.has(row.table_name)) tables.set(row.table_name, new Set());
    tables.get(row.table_name).add(row.column_name);
  }
  return tables;
}

function extractSqlSnippets(source) {
  const snippets = [];
  for (const match of source.matchAll(/`([^`]+)`/g)) {
    if (/\b(?:SELECT|INSERT|UPDATE|DELETE)\b/i.test(match[1])) snippets.push(match[1]);
  }
  for (const match of source.matchAll(/(["'])((?:SELECT|INSERT|UPDATE|DELETE)[\s\S]*?)\1/gi)) {
    snippets.push(match[2]);
  }
  return snippets;
}

function extractSqlUsages(source) {
  const usages = [];

  for (const sql of extractSqlSnippets(source)) {
    const insertRe = /INSERT\s+INTO\s+([a-z_][a-z0-9_]*)\s*\(([^)]+)\)/gi;
    for (const match of sql.matchAll(insertRe)) {
      const columns = match[2]
        .split(",")
        .map((part) => part.trim().replace(/["']/g, ""))
        .filter(Boolean);
      usages.push({ table: match[1], columns, kind: "insert" });
    }

    const updateRe = /UPDATE\s+([a-z_][a-z0-9_]*)\s+SET\s+([\s\S]*?)(?:WHERE|$)/gi;
    for (const match of sql.matchAll(updateRe)) {
      const columns = [...match[2].matchAll(/\b([a-z_][a-z0-9_]*)\s*=/gi)].map((item) => item[1]);
      usages.push({ table: match[1], columns, kind: "update" });
    }

    const tableRe = /\b(?:FROM|JOIN|INTO|UPDATE)\s+([a-z_][a-z0-9_]*)/gi;
    for (const match of sql.matchAll(tableRe)) {
      if (match[1].toLowerCase() === "set") continue;
      usages.push({ table: match[1], columns: [], kind: "table" });
    }
  }

  const fromRe = /\.from\(\s*["']([a-z_][a-z0-9_]*)["']\s*\)/g;
  for (const match of source.matchAll(fromRe)) {
    usages.push({ table: match[1], columns: [], kind: "from" });
  }

  return usages;
}

function extractMapperColumns(source) {
  const usages = [];
  for (const [fn, table] of Object.entries(ROW_MAPPER_TABLES)) {
    const start = source.indexOf(`function ${fn}`);
    if (start === -1) continue;
    const brace = source.indexOf("{", start);
    if (brace === -1) continue;
    let depth = 0;
    let end = brace;
    for (let i = brace; i < source.length; i += 1) {
      if (source[i] === "{") depth += 1;
      if (source[i] === "}") {
        depth -= 1;
        if (depth === 0) {
          end = i;
          break;
        }
      }
    }
    const body = source.slice(brace, end + 1);
    const columns = [...body.matchAll(/^\s+([a-z_][a-z0-9_]*)\s*:/gm)].map((item) => item[1]);
    usages.push({ table, columns, kind: "mapper" });
  }
  return usages;
}

function extractSupabaseWriteColumns(source) {
  const usages = [];
  const writeRe =
    /\.from\(\s*["']([a-z_][a-z0-9_]*)["']\s*\)[\s\S]{0,200}?\.(?:insert|upsert|update)\(\s*\{([\s\S]*?)\}\s*\)/g;
  for (const match of source.matchAll(writeRe)) {
    const columns = [...match[2].matchAll(/\b([a-z_][a-z0-9_]*)\s*:/g)].map((item) => item[1]);
    usages.push({ table: match[1], columns, kind: "supabase-write" });
  }
  return usages;
}

async function applyAdapterSchema(client) {
  const schemaSql = fs.readFileSync(ADAPTER_SCHEMA_PATH, "utf8");
  await client.query(`DROP SCHEMA IF EXISTS ${EXPECTED_SCHEMA} CASCADE`);
  await client.query(`CREATE SCHEMA ${EXPECTED_SCHEMA}`);
  await client.query(`SET search_path TO ${EXPECTED_SCHEMA}, public`);
  await client.query(schemaSql);
  await client.query("SET search_path TO public");
}

function missingFromMigrated(expected, migrated) {
  const missing = [];
  for (const [table, columns] of expected) {
    if (!migrated.has(table)) {
      missing.push(`table ${table}`);
      continue;
    }
    for (const column of columns) {
      if (!migrated.get(table).has(column)) {
        missing.push(`${table}.${column}`);
      }
    }
  }
  return missing;
}

function missingAdapterUsages(usages, migrated) {
  const missing = [];
  for (const usage of usages) {
    if (!migrated.has(usage.table)) {
      missing.push(`adapter ${usage.kind} references missing table ${usage.table}`);
      continue;
    }
    for (const column of usage.columns) {
      if (!migrated.get(usage.table).has(column)) {
        missing.push(`adapter ${usage.kind} references missing column ${usage.table}.${column}`);
      }
    }
  }
  return missing;
}

async function main() {
  const leftovers = listSqlFiles(LEGACY_MIGRATIONS_DIR);
  if (leftovers.length > 0) {
    throw new Error(
      `Legacy migrations remain in frontend/src/server/storage/migrations: ${leftovers.join(", ")}`,
    );
  }

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is required for the schema drift check.");
  }

  const client = new Client({ connectionString });
  await client.connect();

  try {
    await applyAdapterSchema(client);
    const expected = await columnsByTable(client, EXPECTED_SCHEMA);
    const migrated = await columnsByTable(client, "public");

    const usages = [];
    for (const relative of ADAPTER_SOURCE_FILES) {
      const source = fs.readFileSync(path.join(root, relative), "utf8");
      usages.push(...extractSqlUsages(source));
      usages.push(...extractMapperColumns(source));
      usages.push(...extractSupabaseWriteColumns(source));
    }

    const problems = [
      ...missingFromMigrated(expected, migrated),
      ...missingAdapterUsages(usages, migrated),
    ];

    if (problems.length > 0) {
      console.error("Schema drift detected:");
      for (const problem of problems) console.error(`- ${problem}`);
      process.exitCode = 1;
      return;
    }

    console.log(
      `Schema drift check: OK (${expected.size} adapter tables, ${usages.length} adapter references).`,
    );
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error("Schema drift check failed:", error);
  process.exit(1);
});
