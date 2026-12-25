import pool from '../db/db.js'

let ready = null
export async function ensureSchema() {
  if (ready) return ready
  ready = (async () => {
    await pool.query(`ALTER TABLE staff ADD COLUMN IF NOT EXISTS image TEXT NOT NULL DEFAULT ''`)
    await pool.query(`ALTER TABLE staff ADD COLUMN IF NOT EXISTS years INT NOT NULL DEFAULT 0`)
    await pool.query(`ALTER TABLE staff ADD COLUMN IF NOT EXISTS specialties TEXT[] NOT NULL DEFAULT '{}'`)
    await pool.query(`ALTER TABLE staff ADD COLUMN IF NOT EXISTS languages TEXT[] NOT NULL DEFAULT '{English}'`)
    await pool.query(`ALTER TABLE staff ADD COLUMN IF NOT EXISTS days TEXT NOT NULL DEFAULT 'Mon to Sat'`)
    await pool.query(`ALTER TABLE staff ADD COLUMN IF NOT EXISTS starting_price NUMERIC NOT NULL DEFAULT 0`)
  })().catch((err) => { ready = null; throw err })
  return ready
}

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const defaultHours = () => DAYS.map((_, i) => ({ on: i < 6, start: i < 5 ? '09:00' : '10:00', end: i < 5 ? '17:30' : '16:00' }))
const hhmm = (t) => String(t || '').slice(0, 5)
const isoDate = (v) => {
  if (!v) return ''
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v)) return v.slice(0, 10)
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Nairobi' }).format(new Date(v))
}

const publicArtist = (r) => ({
  id: r.code,
  name: r.name,
  role: r.role,
  fields: r.cats || [],
  image: r.image || '',
  years: Number(r.years) || 0,
  bio: r.bio || '',
  specialties: r.specialties || [],
  languages: r.languages?.length ? r.languages : ['English'],
  days: r.days || 'Mon to Sat',
  from: Number(r.starting_price) || Number(r.min_price) || 0,
})

export async function listPublic({ field } = {}) {
  await ensureSchema()
  const { rows } = await pool.query(
    `SELECT s.*,
            (SELECT MIN(price)::int FROM services WHERE active AND LOWER(category) = ANY(s.cats)) AS min_price
       FROM staff s
      WHERE s.active
        AND ($1::text IS NULL OR $1 = ANY(s.cats))
      ORDER BY s.sort_order, s.id`,
    [field || null]
  )
  return rows.map(publicArtist)
}

export async function getPublic(code) {
  await ensureSchema()
  const { rows } = await pool.query(
    `SELECT s.*,
            (SELECT MIN(price)::int FROM services WHERE active AND LOWER(category) = ANY(s.cats)) AS min_price
       FROM staff s WHERE s.code = $1`,
    [code]
  )
  return rows[0] ? publicArtist(rows[0]) : null
}

async function hoursFor(ids) {
  if (!ids.length) return new Map()
  const { rows } = await pool.query(
    `SELECT artist_id, dow, is_on, start_time, end_time FROM bk_artist_hours WHERE artist_id = ANY($1::varchar[]) ORDER BY dow`,
    [ids]
  )
  const map = new Map()
  for (const id of ids) map.set(id, defaultHours())
  for (const h of rows) {
    const list = map.get(h.artist_id) || defaultHours()
    list[Number(h.dow)] = { on: !!h.is_on, start: hhmm(h.start_time), end: hhmm(h.end_time) }
    map.set(h.artist_id, list)
  }
  return map
}

const adminArtist = (r, hours, stats) => ({
  id: r.code || r.id,
  name: r.name,
  role: r.role || 'Nail technician',
  bio: r.bio || '',
  years: Number(r.years) || 0,
  languages: Array.isArray(r.languages) ? r.languages.join(', ') : (r.languages || 'English'),
  handle: r.handle || '',
  photo: r.image || r.photo || '',
  showPublic: r.active !== false,
  active: r.active !== false,
  expertise: (r.cats || []).map((service) => ({ service, level: 'Senior' })),
  priceOverrides: {},
  hours: hours || defaultHours(),
  maxPerDay: r.max_per_day || 8,
  breakMins: 30,
  commission: 40,
  certs: '',
  contractEnd: '',
  notes: '',
  changedBy: '',
  changedAt: '',
  stats: stats || { bookings: 0, rating: 0, rebook: 0, revenue: 0 },
})

export async function adminBundle() {
  await ensureSchema()
  const [{ rows: staff }, { rows: bk }, { rows: leaves }, { rows: bookings }, { rows: stats }] = await Promise.all([
    pool.query(`SELECT * FROM staff ORDER BY sort_order, id`),
    pool.query(`SELECT id, name, active, max_per_day FROM bk_artists ORDER BY name`),
    pool.query(`SELECT id, artist_id AS "artistId", to_char(date_from, 'YYYY-MM-DD') AS from,
                       to_char(date_to, 'YYYY-MM-DD') AS to, status, '' AS type, '' AS reason
                  FROM bk_artist_leaves ORDER BY date_from`),
    pool.query(`SELECT id, artist_id AS "artistId", to_char(booking_date, 'YYYY-MM-DD') AS date,
                       to_char(start_time, 'HH24:MI') AS time, customer, service_id AS service
                  FROM bk_bookings WHERE status NOT IN ('Cancelled', 'cancelled')`),
    pool.query(`SELECT artist_id, COUNT(*)::int AS bookings, COALESCE(SUM(price), 0)::float8 AS revenue
                  FROM bk_bookings WHERE status IN ('Completed', 'completed') GROUP BY artist_id`),
  ])

  const ids = staff.map((s) => s.code)
  const hours = await hoursFor(ids)
  const statMap = new Map(stats.map((s) => [s.artist_id, { bookings: s.bookings, rating: 0, rebook: 0, revenue: s.revenue }]))
  const bkMap = new Map(bk.map((a) => [a.id, a]))

  const artists = staff.map((s) => adminArtist({ ...s, max_per_day: bkMap.get(s.code)?.max_per_day }, hours.get(s.code), statMap.get(s.code)))

  return {
    artists,
    leaves: leaves.map((l) => ({ ...l, type: l.type || 'Annual', reason: l.reason || '', status: l.status === 'Rejected' ? 'Declined' : l.status, from: isoDate(l.from), to: isoDate(l.to) })),
    bookings,
  }
}

async function saveHours(id, hours = []) {
  for (let dow = 0; dow < 7; dow++) {
    const h = hours[dow] || { on: false, start: '09:00', end: '17:00' }
    await pool.query(
      `INSERT INTO bk_artist_hours (artist_id, dow, is_on, start_time, end_time)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (artist_id, dow) DO UPDATE SET is_on = EXCLUDED.is_on, start_time = EXCLUDED.start_time, end_time = EXCLUDED.end_time`,
      [id, dow, Boolean(h.on), h.start || '09:00', h.end || '17:00']
    )
  }
}

export async function saveArtist(input) {
  await ensureSchema()
  const code = String(input.id || input.name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40)
  if (!code || !String(input.name || '').trim()) {
    const err = new Error('Enter the artist name.')
    err.status = 400
    throw err
  }
  const cats = Array.isArray(input.expertise) ? input.expertise.map((e) => e.service || e).filter(Boolean) : (input.fields || [])
  const languages = String(input.languages || 'English').split(',').map((s) => s.trim()).filter(Boolean)
  const { rows } = await pool.query(
    `INSERT INTO staff (code, name, role, bio, cats, active, image, years, specialties, languages, days, starting_price, sort_order)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, COALESCE((SELECT MAX(sort_order) + 1 FROM staff), 1))
     ON CONFLICT (code) DO UPDATE SET
       name = EXCLUDED.name, role = EXCLUDED.role, bio = EXCLUDED.bio, cats = EXCLUDED.cats, active = EXCLUDED.active,
       image = EXCLUDED.image, years = EXCLUDED.years, specialties = EXCLUDED.specialties, languages = EXCLUDED.languages,
       days = EXCLUDED.days, starting_price = EXCLUDED.starting_price
     RETURNING *`,
    [code, String(input.name).trim(), input.role || '', input.bio || '', cats, input.active !== false, input.photo || input.image || '', Number(input.years) || 0, input.specialties || [], languages, input.days || 'Mon to Sat', Number(input.from) || 0]
  )
  await pool.query(
    `INSERT INTO bk_artists (id, name, active, max_per_day) VALUES ($1, $2, $3, $4)
     ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, active = EXCLUDED.active, max_per_day = EXCLUDED.max_per_day`,
    [code, rows[0].name, rows[0].active, Number(input.maxPerDay) || 8]
  )
  await saveHours(code, input.hours)
  await pool.query(`DELETE FROM bk_artist_expertise WHERE artist_id = $1`, [code])
  const { rows: known } = await pool.query(`SELECT id FROM bk_services WHERE id = ANY($1::varchar[])`, [cats])
  for (const row of known) {
    await pool.query(`INSERT INTO bk_artist_expertise (artist_id, service_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [code, row.id])
  }
  return (await adminBundle()).artists.find((a) => a.id === code)
}

export async function setActive(id, active) {
  await ensureSchema()
  await pool.query(`UPDATE staff SET active = $2 WHERE code = $1`, [id, Boolean(active)])
  await pool.query(`UPDATE bk_artists SET active = $2 WHERE id = $1`, [id, Boolean(active)])
  return true
}

export async function removeArtist(id) {
  await ensureSchema()
  const booked = await pool.query(`SELECT 1 FROM bk_bookings WHERE artist_id = $1 LIMIT 1`, [id])
  if (booked.rows.length) {
    const err = new Error('This artist has bookings. Deactivate them instead.')
    err.status = 409
    throw err
  }
  await pool.query(`DELETE FROM bk_artist_hours WHERE artist_id = $1`, [id])
  await pool.query(`DELETE FROM bk_artist_expertise WHERE artist_id = $1`, [id])
  await pool.query(`DELETE FROM bk_artist_leaves WHERE artist_id = $1`, [id])
  await pool.query(`DELETE FROM bk_artists WHERE id = $1`, [id])
  await pool.query(`DELETE FROM staff WHERE code = $1`, [id])
  return true
}

export async function saveLeave(leave) {
  const id = leave.id || `l${Date.now().toString(36)}`
  await pool.query(
    `INSERT INTO bk_artist_leaves (id, artist_id, date_from, date_to, status)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (id) DO UPDATE SET artist_id = EXCLUDED.artist_id, date_from = EXCLUDED.date_from, date_to = EXCLUDED.date_to, status = EXCLUDED.status`,
    [id, leave.artistId, leave.from, leave.to, leave.status === 'Declined' ? 'Rejected' : (leave.status || 'Approved')]
  )
  return { ...leave, id }
}

export async function deleteLeave(id) {
  await pool.query(`DELETE FROM bk_artist_leaves WHERE id = $1`, [id])
  return true
}
