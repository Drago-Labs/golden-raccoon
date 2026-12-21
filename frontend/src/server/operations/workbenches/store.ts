import { Pool } from "pg";
import type { WorkbenchState } from "./catalog";

type Change = {
  workbench: string;
  state: WorkbenchState;
  actor: string;
  reason: string;
  changed_at: string;
};
type Db = { query(sql: string, args?: string[]): Promise<{ rows: Change[] }> };

let pool: Db | undefined;

function database() {
  const connectionString = process.env.WORKBENCH_DATABASE_URL;
  if (!connectionString) return undefined;
  if (!pool) {
    pool = new Pool({ connectionString, max: 4, connectionTimeoutMillis: 2_000, statement_timeout: 2_000 });
  }
  return pool;
}

export async function workbenchState(workbench: string): Promise<WorkbenchState> {
  const db = database();
  if (!db) return "enabled";
  const result = await db.query(
    "SELECT state FROM workbench_changes WHERE workbench = $1 ORDER BY revision DESC LIMIT 1",
    [workbench],
  );
  return result.rows[0]?.state ?? "enabled";
}

export async function setWorkbenchState(workbench: string, state: WorkbenchState, reason: string) {
  const db = database();
  if (!db) throw new Error("Workbench storage is not configured.");
  // A single append updates the effective state and retains the audit event.
  await db.query(
    "INSERT INTO workbench_changes (workbench, state, actor, reason) VALUES ($1, $2, $3, $4)",
    [workbench, state, "operator", reason],
  );
}

export async function workbenchAudit() {
  const db = database();
  if (!db) return null;
  const recent = await db.query("SELECT * FROM workbench_changes ORDER BY revision DESC LIMIT 50");
  const latest = await db.query(
    "SELECT DISTINCT ON (workbench) * FROM workbench_changes ORDER BY workbench, revision DESC",
  );
  return { recent: recent.rows, latest: latest.rows };
}
