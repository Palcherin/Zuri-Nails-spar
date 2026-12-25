import pool from '../config/db.js'
import { ensureSchema } from './Service.js'

/* server/models/catalogModels.js  (replaces the earlier version)

   What the booking page (BookingFlow.jsx) loads from GET /api/catalog.
   Reads the tables made by salon_schema.sql and catalog_fix.sql:
     services  (slug, category, name, note, duration_minutes, price, sort_order)
     staff     (code, name, role, bio, cats, sort_order)   <- the artists
     looks     (id, kind, name, shape, finish, style, colors, occ, svc, artist, sort_order)

   Shapes match BookingFlow:
     service  { id: 'gmani', cat: 'nails', name, description, min, price }   id = service slug, cat = category slug
     artist   { id: 'amani', name, role, bio, cats: ['nails'] }              id = artist code
     look     { id, kind, name, shape, finish, style, colors, occ, svc, artist }   svc / artist can be null

   price is sent as a whole number (the database keeps it as NUMERIC, which would arrive as text and
   make the booking total join strings instead of adding). */

export async function getServices() {
  await ensureSchema()
  const { rows } = await pool.query(`
    SELECT slug AS id,
           LOWER(REGEXP_REPLACE(TRIM(category), '[^a-zA-Z0-9]+', '-', 'g')) AS cat,
           name, note AS description,
           duration_minutes AS min, price::int AS price
      FROM services
     WHERE active AND COALESCE(online, TRUE)
     ORDER BY sort_order, services.id`)
  return rows
}

export async function getArtists() {
  const { rows } = await pool.query(`
    SELECT code AS id, name, role, bio, COALESCE(cats, '{}') AS cats
      FROM staff
     WHERE active
     ORDER BY sort_order, staff.id`)
  return rows
}

export async function getLooks() {
  const { rows } = await pool.query(`
    SELECT id, kind, name, shape, finish, style, COALESCE(colors, '{}') AS colors, occ, svc, artist
      FROM looks
     ORDER BY sort_order, id`)
  return rows
}