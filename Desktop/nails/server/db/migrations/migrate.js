import 'dotenv/config'
import fs from 'node:fs'
import { pool, connectDB } from '../config/db.js'

await connectDB()
// Create any missing tables first (does nothing to tables that already exist).
await pool.query(fs.readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'))
await pool.query('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())')

const dir = new URL('./migrations/', import.meta.url)
const client = await pool.connect()
try {
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
    const done = await client.query('SELECT 1 FROM schema_migrations WHERE name = $1', [file])
    if (done.rowCount) continue
    await client.query('BEGIN')
    try {
      await client.query(fs.readFileSync(new URL(file, dir), 'utf8'))
      await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file])
      await client.query('COMMIT')
      console.log('Applied', file)
    } catch (err) {
      await client.query('ROLLBACK')
      throw err
    }
  }
} finally {
  client.release()
  await pool.end()
}
console.log('Database is up to date')