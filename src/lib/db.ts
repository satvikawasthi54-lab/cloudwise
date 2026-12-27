import { Pool } from "pg";
import crypto from "node:crypto";
import type { EstimateResult, SavedScenario, WorkloadInput } from "@/lib/types";

/**
 * Stateless Postgres database layer (works with both Neon Postgres and Supabase Postgres).
 * No user data is stored in server memory or local disk.
 */

declare global {
  // eslint-disable-next-line no-var
  var __cloudwisePgPool: Pool | undefined;
  // eslint-disable-next-line no-var
  var __cloudwiseSchemaReady: Promise<void> | undefined;
}

export class DatabaseNotConfiguredError extends Error {
  constructor() {
    super(
      "DATABASE_URL is not configured. Connect a free Neon Postgres or Supabase Postgres database and set DATABASE_URL in your environment variables."
    );
    this.name = "DatabaseNotConfiguredError";
  }
}

function getPool(): Pool {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new DatabaseNotConfiguredError();
  }

  if (!global.__cloudwisePgPool) {
    const isLocal =
      connectionString.includes("localhost") ||
      connectionString.includes("127.0.0.1");

    global.__cloudwisePgPool = new Pool({
      connectionString,
      max: 5,
      idleTimeoutMillis: 15_000,
      connectionTimeoutMillis: 8_000,
      ssl: isLocal ? false : { rejectUnauthorized: false },
    });
  }

  return global.__cloudwisePgPool;
}

async function ensureSchema(pool: Pool): Promise<void> {
  if (!global.__cloudwiseSchemaReady) {
    global.__cloudwiseSchemaReady = pool
      .query(`
        CREATE TABLE IF NOT EXISTS scenarios (
          id VARCHAR(16) PRIMARY KEY,
          name VARCHAR(100) NOT NULL,
          workload JSONB NOT NULL,
          estimate JSONB NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `)
      .then(() => undefined)
      .catch((err) => {
        global.__cloudwiseSchemaReady = undefined;
        throw err;
      });
  }
  await global.__cloudwiseSchemaReady;
}

function generateScenarioId(): string {
  return crypto.randomBytes(6).toString("base64url").slice(0, 8);
}

interface ScenarioRow {
  id: string;
  name: string;
  workload: WorkloadInput;
  estimate: EstimateResult;
  created_at: Date | string;
}

function mapRow(row: ScenarioRow): SavedScenario {
  return {
    id: row.id,
    name: row.name,
    workload: row.workload,
    estimate: row.estimate,
    createdAt:
      row.created_at instanceof Date
        ? row.created_at.toISOString()
        : String(row.created_at),
  };
}

export async function createScenario(
  workload: WorkloadInput,
  estimate: EstimateResult
): Promise<SavedScenario> {
  const pool = getPool();
  await ensureSchema(pool);

  const id = generateScenarioId();
  const result = await pool.query<ScenarioRow>(
    `
      INSERT INTO scenarios (id, name, workload, estimate)
      VALUES ($1, $2, $3::jsonb, $4::jsonb)
      RETURNING id, name, workload, estimate, created_at;
    `,
    [id, workload.name, JSON.stringify(workload), JSON.stringify(estimate)]
  );

  return mapRow(result.rows[0]);
}

export async function listScenarios(limit = 50): Promise<SavedScenario[]> {
  const pool = getPool();
  await ensureSchema(pool);

  const result = await pool.query<ScenarioRow>(
    `
      SELECT id, name, workload, estimate, created_at
      FROM scenarios
      ORDER BY created_at DESC
      LIMIT $1;
    `,
    [Math.min(100, Math.max(1, limit))]
  );

  return result.rows.map(mapRow);
}

export async function getScenarioById(id: string): Promise<SavedScenario | null> {
  const pool = getPool();
  await ensureSchema(pool);

  const result = await pool.query<ScenarioRow>(
    `
      SELECT id, name, workload, estimate, created_at
      FROM scenarios
      WHERE id = $1;
    `,
    [id]
  );

  if (result.rows.length === 0) return null;
  return mapRow(result.rows[0]);
}

export async function deleteScenarioById(id: string): Promise<boolean> {
  const pool = getPool();
  await ensureSchema(pool);

  const result = await pool.query(
    `DELETE FROM scenarios WHERE id = $1 RETURNING id;`,
    [id]
  );
  return (result.rowCount ?? 0) > 0;
}

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}
