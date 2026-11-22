import 'dotenv/config'
import fs from 'node:fs'
import { pool, connectDB } from '../config/db.js'
import { SERVICES, ARTISTS, LOOKS } from './data.js'

await connectDB()
await pool.query(fs.readFileSync(new URL('../db/schema.sql', import.meta.url), 'utf8'))

// Reset the catalogue only. Bookings are left alone.
await pool.query('TRUNCATE looks, services, artists CASCADE')

for (const [i, s] of SERVICES.entries()) {
  await pool.query('INSERT INTO services (id, cat, name, minutes, price, note, sort_order) VALUES ($1,$2,$3,$4,$5,$6,$7)',
    [s.id, s.cat, s.name, s.min, s.price, s.note, i])
}
for (const [i, a] of ARTISTS.entries()) {
  await pool.query('INSERT INTO artists (id, name, role, cats, bio, sort_order) VALUES ($1,$2,$3,$4,$5,$6)',
    [a.id, a.name, a.role, a.cats, a.bio, i])
}
for (const [i, l] of LOOKS.entries()) {
  await pool.query('INSERT INTO looks (id, kind, name, shape, finish, style, colors, occ, svc, artist, sort_order) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)',
    [l.id, l.kind, l.name, l.shape ?? null, l.finish ?? null, l.style ?? null, l.colors ?? null, l.occ, l.svc, l.artist, i])
}

console.log(`Seeded ${SERVICES.length} services, ${ARTISTS.length} artists, ${LOOKS.length} looks`)
await pool.end()