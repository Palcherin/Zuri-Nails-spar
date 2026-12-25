import pool from '../config/db.js'

/* Services shown in the booking flow. Shape matches BookingFlow's SERVICES list:
   { id: 'gmani', cat: 'nails', name: 'Gel manicure', min: 45, price: 1500 }
   `id` is the service slug, `cat` is the category slug. */

const SELECT = `
  SELECT s.slug AS id, c.slug AS cat, s.name, s.description,
         s.duration_minutes AS min, s.price::float8 AS price, s.image_url AS image
  FROM services s
  JOIN service_categories c ON c.id = s.category_id`

// Active services in visible categories, in menu order
export async function findAll() {
  const { rows } = await pool.query(`${SELECT}
    WHERE s.active AND c.visible
    ORDER BY c.sort_order, s.sort_order, s.id`)
  return rows
}

// The services for a list of ids (slugs). Used to price a booking on the server.
export async function findByIds(ids) {
  if (!ids?.length) return []
  const { rows } = await pool.query(`${SELECT} WHERE s.slug = ANY($1::text[]) AND s.active`, [ids])
  return rows
}

export default { findAll, findByIds }