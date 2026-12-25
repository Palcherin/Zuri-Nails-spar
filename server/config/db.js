import "dotenv/config"; // make sure .env is loaded before the pool is created
import pg from "pg";

const {
  DATABASE_URL,
  DB_HOST = "localhost",
  DB_PORT = "5432",
  DB_NAME,
  DB_USER,
  DB_PASSWORD,
  DATABASE_SSL,
} = process.env;

if (!DATABASE_URL && !(DB_NAME && DB_USER)) {
  throw new Error(
    "Database config missing: set DATABASE_URL, or DB_NAME, DB_USER and DB_PASSWORD in .env"
  );
}

const pool = new pg.Pool({
  ...(DATABASE_URL
    ? { connectionString: DATABASE_URL }
    : {
        host: DB_HOST,
        port: Number(DB_PORT),
        database: DB_NAME,
        user: DB_USER,
        password: DB_PASSWORD,
      }),
  ssl: DATABASE_SSL === "true" ? { rejectUnauthorized: false } : undefined,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

pool.on("error", (err) => console.error("Unexpected PostgreSQL pool error:", err.message));

export const query = (text, params) => pool.query(text, params);

export async function connectDB() {
  await pool.query("SELECT 1");
  console.log("PostgreSQL connected");
}

// Runs fn(client) inside one transaction.
export async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export default pool;