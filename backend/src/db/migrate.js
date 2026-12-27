import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadConfig } from "../config/env.js";
import { assertSafeDatabaseName, createPool, createServerConnection } from "./pool.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = path.join(__dirname, "migrations");

export async function runMigrations({ databaseName, dbConfig } = {}) {
  const config = dbConfig ? { db: dbConfig } : loadConfig({ allowTestDefaults: true });
  const targetDb = assertSafeDatabaseName(databaseName || config.db.database);

  const serverConn = await createServerConnection(config.db);
  try {
    await serverConn.query(
      `CREATE DATABASE IF NOT EXISTS \`${targetDb}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
  } finally {
    await serverConn.end();
  }

  const pool = createPool({ ...config.db, database: targetDb });
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id INT UNSIGNED NOT NULL AUTO_INCREMENT,
        filename VARCHAR(255) NOT NULL,
        applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uq_schema_migrations_filename (filename)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    const [appliedRows] = await pool.query("SELECT filename FROM schema_migrations");
    const applied = new Set(appliedRows.map((row) => row.filename));

    const files = (await fs.readdir(MIGRATIONS_DIR))
      .filter((file) => file.endsWith(".sql"))
      .sort();

    const executed = [];
    for (const file of files) {
      if (applied.has(file)) {
        continue;
      }
      const sql = await fs.readFile(path.join(MIGRATIONS_DIR, file), "utf8");
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        await conn.query(sql);
        await conn.query("INSERT INTO schema_migrations (filename) VALUES (?)", [file]);
        await conn.commit();
        executed.push(file);
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
    }

    return { database: targetDb, executed };
  } finally {
    await pool.end();
  }
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  const isTest = process.argv.includes("--test");
  const config = loadConfig();
  const targetDb = isTest ? "krikbuzz_live_test" : config.db.database;

  runMigrations({ databaseName: targetDb, dbConfig: config.db })
    .then(({ database, executed }) => {
      if (executed.length === 0) {
        console.log(`Migrations up to date for database "${database}".`);
      } else {
        console.log(`Applied ${executed.length} migration(s) to "${database}": ${executed.join(", ")}`);
      }
    })
    .catch((err) => {
      console.error("Migration failed:", err.message);
      process.exit(1);
    });
}
