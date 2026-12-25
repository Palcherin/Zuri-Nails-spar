import pool from '../config/db.js'

/* Published inspo "looks" a client can book. Shape matches <BookingFlow look={{ id, name, svc, artist }} />:
   svc is a service id (slug) and artist is an artist id (staff code); either can be null. */

const SELECT = `
  SELECT i.id, i.title AS name, i.description, i.image_url AS image, i.featured, i.tags,
         s.slug AS svc, st.code AS artist, c.slug AS cat
  FROM inspos i
  LEFT JOIN services s ON s.id = i.service_id
  LEFT JOIN staff st ON st.id = i.staff_id
  LEFT JOIN service_categories c ON c.id = COALESCE(i.category_id, s.category_id)`

export async function findAll() {
  const { rows } = await pool.query(`${SELECT}
    WHERE i.status = 'published'
    ORDER BY i.featured DESC, i.sort_order, i.published_at DESC NULLS LAST, i.id DESC`)
  return rows
}

export async function findById(id) {
  const { rows } = await pool.query(`${SELECT} WHERE i.id = $1 AND i.status = 'published'`, [id])
  return rows[0] || null
}

export default { findAll, findById }