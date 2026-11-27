import { mkdirSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { Pool } from "pg";
import { SCHEMA } from "./schema";

export type Sql = {
  query<T extends Record<string, unknown> = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
};

export type Database = Sql & {
  engine: "embedded" | "server";
  tx<T>(run: (sql: Sql) => Promise<T>): Promise<T>;
  close(): Promise<void>;
};

export async function openDatabase(): Promise<Database> {
  const url = process.env.DATABASE_URL?.trim();
  const db = url ? await openServer(url) : await openEmbedded();
  for (const statement of SCHEMA.split(";").map((part) => part.trim()).filter(Boolean)) {
    await db.query(statement);
  }
  return db;
}

async function openEmbedded(): Promise<Database> {
  const directory = path.resolve("data", "reglo");
  mkdirSync(directory, { recursive: true });
  const db = new PGlite(directory);
  await db.waitReady;
  return {
    engine: "embedded",
    query: (sql, params) => (params ? db.query(sql, params) : db.query(sql)),
    tx: (run) =>
      db.transaction((tx) =>
        run({
          query: (sql, params) => (params ? tx.query(sql, params) : tx.query(sql)),
        }),
      ),
    close: () => db.close(),
  };
}

async function openServer(connectionString: string): Promise<Database> {
  const ssl = /[?&]sslmode=(require|verify-ca|verify-full)/.test(connectionString)
    ? { rejectUnauthorized: false }
    : undefined;
  const pool = new Pool({ connectionString, ssl });
  const query: Sql["query"] = async <T extends Record<string, unknown>>(sql: string, params?: unknown[]) => {
    const result = params ? await pool.query(sql, params as never[]) : await pool.query(sql);
    return { rows: result.rows as T[] };
  };
  return {
    engine: "server",
    query,
    tx: async (run) => {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const result = await run({
          query: async <T extends Record<string, unknown>>(sql: string, params?: unknown[]) => {
            const queried = params ? await client.query(sql, params as never[]) : await client.query(sql);
            return { rows: queried.rows as T[] };
          },
        });
        await client.query("COMMIT");
        return result;
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
    },
    close: () => pool.end(),
  };
}
