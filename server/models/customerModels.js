import pool from '../config/db.js'
import { HttpError } from '../utils/httperror.js'

/* Everything the Customers page (CustomerManager.jsx) reads and writes.

   A "visit" on that page is a row in `bookings`. Visits logged by hand have a date but no time,
   so they are stored with time_known = false at 12:00 and never block a booking slot.
   An "enquiry" is a row in `enquiries`. "Done" follow-ups are remembered in `followup_dismissals`.
   Dates sent to the page are plain 'YYYY-MM-DD' strings in the business time zone. */

export const SOURCES = ['Website', 'WhatsApp', 'Instagram', 'Facebook', 'Walk-in', 'Phone call', 'Referral']
export const CHANNELS = ['Website form', 'WhatsApp', 'Instagram', 'Facebook', 'Phone call', 'Walk-in']
export const ENQUIRY_STATUSES = ['New', 'Replied', 'Booked', 'Closed']
export const VISIT_STATUSES = ['Completed', 'Confirmed', 'Pending', 'Cancelled', 'No-show']

const CHANNEL_TO_SOURCE = { 'Website form': 'Website', WhatsApp: 'WhatsApp', Instagram: 'Instagram', Facebook: 'Facebook', 'Phone call': 'Phone call', 'Walk-in': 'Walk-in' }
const VISIT_TO_DB = { Completed: 'completed', Confirmed: 'confirmed', Pending: 'pending', Cancelled: 'cancelled', 'No-show': 'no_show' }
const DB_TO_VISIT = Object.fromEntries(Object.entries(VISIT_TO_DB).map(([ui, db]) => [db, ui]))

/* ---------- small helpers ---------- */
const run = (sql, params = [], c = pool) => c.query(sql, params).then((r) => r.rows)

async function tx(fn) {
  const c = await pool.connect()
  try {
    await c.query('BEGIN')
    const out = await fn(c)
    await c.query('COMMIT')
    return out
  } catch (err) {
    await c.query('ROLLBACK').catch(() => {})
    throw err
  } finally {
    c.release()
  }
}

// 0712 345 678 / +254 712 345 678 / 712345678  ->  254712345678
export const normPhone = (p) => {
  const d = String(p || '').replace(/\D/g, '')
  if (/^254[17]\d{8}$/.test(d)) return d
  if (/^0[17]\d{8}$/.test(d)) return `254${d.slice(1)}`
  if (/^[17]\d{8}$/.test(d)) return `254${d}`
  return d
}
export const phoneOk = (p) => /^254[17]\d{8}$/.test(p)
const showPhone = (p) => (p ? p.replace(/^(\d{3})(\d{3})(\d{3})(\d{3})$/, '+$1 $2 $3 $4') : '')
const toDb = (digits) => (digits ? `+${digits}` : null)

const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '')
const pick = (row, ...keys) => {
  const k = Object.keys(row).find((x) => keys.includes(norm(x)))
  return k === undefined ? '' : String(row[k] ?? '').trim()
}


// The id in your login token may not exist in this database's `users` table (or may not be a number).
// created_by / user_id columns are optional, so an unknown id is stored as NULL instead of failing.
async function validUser(userId, c = pool) {
  const n = Number(userId)
  if (!Number.isInteger(n) || n <= 0) return null
  const [u] = await run('SELECT id FROM users WHERE id = $1', [n], c)
  return u ? u.id : null
}

async function getTz(c = pool) {
  const [r] = await run('SELECT timezone FROM business_profile WHERE id = 1', [], c)
  return r?.timezone || 'Africa/Nairobi'
}

async function staffIdByCode(code, c = pool) {
  if (!code) return null
  const [r] = await run('SELECT id FROM staff WHERE code = $1', [code], c)
  if (!r) throw new HttpError(400, 'That artist does not exist.')
  return r.id
}

// "Phone / email already saved" errors become a friendly 409
async function friendlyDuplicate(err, { phone, email }) {
  if (err.code !== '23505') return err
  if (/phone/.test(err.constraint || '') && phone) {
    const [r] = await run('SELECT name FROM customers WHERE phone_e164 = $1', [`+${phone}`])
    return new HttpError(409, `${showPhone(phone)} is already saved${r ? ` for ${r.name}` : ''}.`)
  }
  if (/email/.test(err.constraint || '') && email) {
    const [r] = await run('SELECT name FROM customers WHERE email = $1', [email])
    return new HttpError(409, `${email} is already saved${r ? ` for ${r.name}` : ''}.`)
  }
  return err
}

/* =====================================================================
   READ
   ===================================================================== */
// maskMoney (staff accounts): completed visits report a total of 0 so staff never see spend.
function shapeVisits(rows, maskMoney) {
  const by = new Map()
  for (const v of rows) {
    const status = DB_TO_VISIT[v.status] || v.status
    const visit = { id: v.id, date: v.date, service: v.service, artist: v.artist, status, total: maskMoney && status === 'Completed' ? 0 : v.total }
    if (!by.has(v.personId)) by.set(v.personId, [])
    by.get(v.personId).push(visit)
  }
  return by
}

async function loadPeople({ id = null, maskMoney = false } = {}) {
  const tz = await getTz()
  const [people, visits] = await Promise.all([
    run(`
      SELECT c.id, c.name, COALESCE(ltrim(c.phone_e164, '+'), '') AS phone, COALESCE(c.email::text, '') AS email,
             c.area, c.source, COALESCE(st.code, '') AS artist, c.tags, c.notes,
             CASE WHEN c.status = 'archived' THEN 'Archived' ELSE 'Active' END AS status,
             to_char(c.created_at AT TIME ZONE $1, 'YYYY-MM-DD') AS "createdAt"
      FROM customers c
      LEFT JOIN staff st ON st.id = c.preferred_staff_id
      WHERE ($2::bigint IS NULL OR c.id = $2)
      ORDER BY c.created_at DESC, c.id DESC`, [tz, id]),
    run(`
      SELECT b.customer_id AS "personId", b.id, to_char(b.starts_at AT TIME ZONE $1, 'YYYY-MM-DD') AS date,
             COALESCE(string_agg(bs.name, ' + ' ORDER BY bs.name), '') AS service,
             sa.name AS artist, b.status, b.total::float8 AS total
      FROM bookings b
      JOIN staff sa ON sa.id = b.staff_id
      LEFT JOIN booking_services bs ON bs.booking_id = b.id
      WHERE ($2::bigint IS NULL OR b.customer_id = $2)
        AND b.status <> 'expired'
        AND NOT (b.status = 'pending' AND b.hold_until IS NOT NULL AND b.hold_until < now())
      GROUP BY b.id, sa.id
      ORDER BY b.starts_at DESC, b.id DESC`, [tz, id]),
  ])
  const byPerson = shapeVisits(visits, maskMoney)
  return people.map((p) => ({ ...p, visits: byPerson.get(p.id) || [] }))
}

export async function getPerson(id, { maskMoney = false } = {}) {
  const [p] = await loadPeople({ id, maskMoney })
  if (!p) throw new HttpError(404, 'Customer not found.')
  return p
}

const enquiryRows = (tz, id = null) => run(`
  SELECT e.id, e.customer_id AS "personId", to_char(e.created_at AT TIME ZONE $1, 'YYYY-MM-DD') AS date,
         e.channel, e.message, e.status, COALESCE(s.name, '') AS interest
  FROM enquiries e
  LEFT JOIN services s ON s.id = e.interest_service_id
  WHERE ($2::bigint IS NULL OR e.id = $2)
  ORDER BY e.created_at DESC, e.id DESC`, [tz, id])

// Everything the screen needs in one call
export async function getOverview({ maskMoney = false } = {}) {
  const tz = await getTz()
  const [people, enquiries, done] = await Promise.all([
    loadPeople({ maskMoney }),
    enquiryRows(tz),
    run('SELECT key FROM followup_dismissals'),
  ])
  return { people, enquiries, doneKeys: done.map((d) => d.key) }
}

/* =====================================================================
   PEOPLE
   ===================================================================== */
export async function createPerson(d, userId, c = null) {
  const exec = async (client) => {
    const staffId = await staffIdByCode(d.artist, client)
    const [row] = await run(`
      INSERT INTO customers (name, phone, email, area, source, preferred_staff_id, tags, notes)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
      [d.name, toDb(d.phone), d.email || null, d.area, d.source, staffId, d.tags, d.notes], client)
    return row.id
  }
  try {
    const id = c ? await exec(c) : await exec(pool)
    return c ? id : getPerson(id)
  } catch (err) {
    throw await friendlyDuplicate(err, d)
  }
}

export async function updatePerson(id, d) {
  const staffId = await staffIdByCode(d.artist)
  try {
    const rows = await run(`
      UPDATE customers
         SET name = $2, phone = $3, email = $4, area = $5, source = $6, preferred_staff_id = $7, tags = $8, notes = $9
       WHERE id = $1 RETURNING id`,
      [id, d.name, toDb(d.phone), d.email || null, d.area, d.source, staffId, d.tags, d.notes])
    if (!rows.length) throw new HttpError(404, 'Customer not found.')
  } catch (err) {
    throw await friendlyDuplicate(err, d)
  }
  return getPerson(id)
}

export async function setArchived(id, archived) {
  const rows = await run(`UPDATE customers SET status = $2, archived_at = CASE WHEN $2 = 'archived' THEN now() END WHERE id = $1 RETURNING id`,
    [id, archived ? 'archived' : 'active'])
  if (!rows.length) throw new HttpError(404, 'Customer not found.')
  return getPerson(id)
}

// People with completed visits can only be archived. Anyone else goes, along with their other bookings.
export async function deletePerson(id) {
  await tx(async (c) => {
    const [cust] = await run('SELECT id FROM customers WHERE id = $1 FOR UPDATE', [id], c)
    if (!cust) throw new HttpError(404, 'Customer not found.')
    const [{ n }] = await run(`SELECT count(*)::int AS n FROM bookings WHERE customer_id = $1 AND status = 'completed'`, [id], c)
    if (n > 0) throw new HttpError(409, 'This customer has completed visits. Archive them instead.')
    await run('DELETE FROM bookings WHERE customer_id = $1', [id], c)
    await run('DELETE FROM customers WHERE id = $1', [id], c)
  })
}

/* =====================================================================
   VISITS
   ===================================================================== */
function depositFor(s, total) {
  if (!s || !s.deposit_required || total <= 0) return 0
  const pct = Number(s.deposit_amount), round = Number(s.deposit_round_to) || 1
  const raw = s.deposit_type === 'fixed' ? pct : Math.max(Number(s.deposit_floor), Math.round((total * pct) / 100 / round) * round)
  return Math.min(total, raw)
}

// A completed visit means the client has paid. Record the unpaid balance as a cash payment so the
// dashboard and reports include it; nothing is recorded if the booking is already fully paid.
async function settleBalance(c, bookingId, userId) {
  const [b] = await run(`SELECT b.id, b.customer_id, b.total::float8 AS total, b.starts_at,
                                (SELECT string_agg(name, ' + ') FROM booking_services WHERE booking_id = b.id) AS service
                           FROM bookings b WHERE b.id = $1`, [bookingId], c)
  const [{ paid }] = await run(`SELECT COALESCE(sum(amount), 0)::float8 AS paid FROM payments WHERE booking_id = $1 AND status = 'paid'`, [bookingId], c)
  const balance = Math.round((b.total - paid) * 100) / 100
  if (balance > 0) {
    await run(`INSERT INTO payments (customer_id, booking_id, source, description, method, provider, amount, status, paid_at, created_by)
               VALUES ($1, $2, 'booking', $3, 'cash', 'manual', $4, 'paid', LEAST(now(), $5::timestamptz), $6)`,
      [b.customer_id, bookingId, `${b.service || 'Visit'} (logged by admin)`, balance, b.starts_at, userId || null], c)
  }
  await run(`UPDATE deposits SET status = 'paid' WHERE booking_id = $1 AND status = 'requested'`, [bookingId], c)
}

async function applyStatus(c, bookingId, dbStatus, userId) {
  await run(`
    UPDATE bookings SET status = $2, hold_until = NULL,
      confirmed_at = CASE WHEN $2 IN ('confirmed', 'completed', 'no_show') THEN COALESCE(confirmed_at, now()) ELSE confirmed_at END,
      completed_at = CASE WHEN $2 = 'completed' THEN COALESCE(completed_at, LEAST(now(), ends_at)) END,
      cancelled_at = CASE WHEN $2 = 'cancelled' THEN COALESCE(cancelled_at, now()) END
    WHERE id = $1`, [bookingId, dbStatus], c)
  if (dbStatus === 'completed') await settleBalance(c, bookingId, userId)
  if (dbStatus === 'cancelled' || dbStatus === 'no_show') await run(`DELETE FROM deposits WHERE booking_id = $1 AND status = 'requested'`, [bookingId], c)
  if (dbStatus === 'no_show') await run(`UPDATE deposits SET status = 'forfeited' WHERE booking_id = $1 AND status = 'paid'`, [bookingId], c)
  await run(`INSERT INTO booking_events (booking_id, event, detail, user_id) VALUES ($1, 'status', $2, $3)`, [bookingId, JSON.stringify({ status: dbStatus }), userId || null], c)
}

export async function logVisit(personId, v, userId, opts) {
  userId = await validUser(userId)
  try {
    await tx(async (c) => {
      const [cust] = await run('SELECT id, name, phone FROM customers WHERE id = $1', [personId], c)
      if (!cust) throw new HttpError(404, 'Customer not found.')
      const [svc] = await run('SELECT id, name, duration_minutes FROM services WHERE slug = $1', [v.service], c)
      if (!svc) throw new HttpError(400, 'That service does not exist.')
      const staffId = await staffIdByCode(v.artist, c)
      if (!staffId) throw new HttpError(400, 'Choose an artist.')
      const [settings] = await run('SELECT * FROM booking_settings WHERE id = 1', [], c)
      const tz = await getTz(c)
      const [t] = await run(`SELECT (($1::date + time '12:00') AT TIME ZONE $2) AS starts,
                                    (($1::date + time '12:00') AT TIME ZONE $2) + make_interval(mins => $3) AS ends`, [v.date, tz, svc.duration_minutes], c)
      const dbStatus = VISIT_TO_DB[v.status]
      const deposit = depositFor(settings, v.total)
      const [b] = await run(`
        INSERT INTO bookings (customer_id, staff_id, starts_at, ends_at, duration_minutes, subtotal, total, deposit_amount,
                              status, source, time_known, contact_name, contact_phone)
        VALUES ($1, $2, $3, $4, $5, $6, $6, $7, 'pending', 'admin', false, $8, $9) RETURNING id`,
        [personId, staffId, t.starts, t.ends, svc.duration_minutes, v.total, deposit, cust.name, cust.phone || ''], c)
      await run('INSERT INTO booking_services (booking_id, service_id, name, duration_minutes, price) VALUES ($1, $2, $3, $4, $5)',
        [b.id, svc.id, svc.name, svc.duration_minutes, v.total], c)
      if (dbStatus === 'pending' && deposit > 0) {
        await run(`INSERT INTO deposits (booking_id, amount, due_at, status) VALUES ($1, $2, $3::timestamptz - interval '1 day', 'requested')`, [b.id, deposit, t.starts], c)
      }
      if (dbStatus !== 'pending') await applyStatus(c, b.id, dbStatus, userId)
      else await run(`INSERT INTO booking_events (booking_id, event, detail, user_id) VALUES ($1, 'logged', '{}', $2)`, [b.id, userId || null], c)
    })
  } catch (err) {
    if (err.code === '23P01') throw new HttpError(409, 'That time is taken by another booking.')
    throw err
  }
  return getPerson(personId, opts)
}

export async function setVisitStatus(personId, visitId, status, userId, opts) {
  userId = await validUser(userId)
  try {
    await tx(async (c) => {
      const [b] = await run('SELECT id FROM bookings WHERE id = $1 AND customer_id = $2 FOR UPDATE', [visitId, personId], c)
      if (!b) throw new HttpError(404, 'Visit not found.')
      await applyStatus(c, b.id, VISIT_TO_DB[status], userId)
    })
  } catch (err) {
    if (err.code === '23P01') throw new HttpError(409, 'That time is now taken by another booking, so it cannot be restored.')
    throw err
  }
  return getPerson(personId, opts)
}

/* =====================================================================
   ENQUIRIES
   ===================================================================== */
async function findOrCreatePerson(c, { name, phone, source }, userId) {
  if (phone) {
    const [hit] = await run('SELECT id FROM customers WHERE phone_e164 = $1', [`+${phone}`], c)
    if (hit) return hit.id
  }
  return createPerson({ name: name || 'Unknown', phone, email: '', area: '', source, artist: '', tags: [], notes: '' }, userId, c)
}

async function insertEnquiry(c, { personId, channel, message, interest, createdAt }, userId, tz) {
  const [svc] = interest ? await run('SELECT id FROM services WHERE slug = $1', [interest], c) : []
  if (interest && !svc) throw new HttpError(400, 'That service does not exist.')
  const [row] = await run(`
    INSERT INTO enquiries (customer_id, channel, message, interest_service_id, status, created_by, created_at)
    VALUES ($1, $2, $3, $4, 'New', $5, COALESCE(($6::date + time '12:00') AT TIME ZONE $7, now())) RETURNING id`,
    [personId, channel, message, svc?.id || null, userId || null, createdAt || null, tz], c)
  return row.id
}

// personId, or { name, phone } for someone new (matched on phone if they already exist)
export async function createEnquiry(d, userId, opts) {
  userId = await validUser(userId)
  const tz = await getTz()
  let personId
  const enquiryId = await tx(async (c) => {
    personId = d.personId
    if (personId) {
      const [p] = await run('SELECT id FROM customers WHERE id = $1', [personId], c)
      if (!p) throw new HttpError(404, 'Customer not found.')
    } else {
      personId = await findOrCreatePerson(c, { name: d.name, phone: d.phone, source: CHANNEL_TO_SOURCE[d.channel] }, userId)
    }
    return insertEnquiry(c, { personId, channel: d.channel, message: d.message, interest: d.interest }, userId, tz)
  })
  const [enquiry] = await enquiryRows(tz, enquiryId)
  return { enquiry, person: await getPerson(personId, opts) }
}

export async function setEnquiryStatus(id, status) {
  const rows = await run(`
    UPDATE enquiries SET status = $2,
           replied_at = CASE WHEN $2 IN ('Replied', 'Booked') THEN COALESCE(replied_at, now()) ELSE replied_at END
     WHERE id = $1 RETURNING id`, [id, status])
  if (!rows.length) throw new HttpError(404, 'Enquiry not found.')
  const [enquiry] = await enquiryRows(await getTz(), id)
  return enquiry
}

/* =====================================================================
   FOLLOW-UPS
   ===================================================================== */
export async function markFollowUpDone(key, userId) {
  userId = await validUser(userId)
  await run('INSERT INTO followup_dismissals (key, dismissed_by) VALUES ($1, $2) ON CONFLICT (key) DO NOTHING', [key, userId || null])
}

/* =====================================================================
   IMPORT  (the Dev strip "Import data", or a real CSV / JSON upload)
   ===================================================================== */
export async function importPeople(rows, userId) {
  userId = await validUser(userId)
  let imported = 0
  await tx(async (c) => {
    for (const r of rows) {
      const name = pick(r, 'name', 'customer', 'fullname')
      const phone = normPhone(pick(r, 'phone', 'mobile', 'whatsapp'))
      const email = pick(r, 'email').toLowerCase()
      if (!name || name.length > 120 || (phone && !phoneOk(phone))) continue
      if (!phone && !email) continue
      const [dup] = await run('SELECT 1 FROM customers WHERE ($1::text IS NOT NULL AND phone_e164 = $1) OR ($2::text <> \'\' AND email = $2)', [toDb(phone), email], c)
      if (dup) continue
      const source = SOURCES.find((s) => norm(s) === norm(pick(r, 'source'))) || 'Website'
      const tags = pick(r, 'tags').split(/[,;]/).map((t) => t.trim()).filter(Boolean).slice(0, 10)
      await createPerson({ name, phone, email, area: pick(r, 'area', 'location').slice(0, 120), source, artist: '', tags, notes: '' }, userId, c)
      imported++
    }
  })
  return { imported, skipped: rows.length - imported }
}

export async function importEnquiries(rows, userId) {
  userId = await validUser(userId)
  const tz = await getTz()
  let imported = 0
  await tx(async (c) => {
    for (const r of rows) {
      const phone = normPhone(pick(r, 'phone', 'mobile', 'whatsapp'))
      const message = pick(r, 'message', 'enquiry').slice(0, 2000)
      if (!message || (phone && !phoneOk(phone))) continue
      const channel = CHANNELS.find((x) => norm(x) === norm(pick(r, 'channel'))) || 'Website form'
      const personId = await findOrCreatePerson(c, { name: pick(r, 'name', 'customer'), phone, source: CHANNEL_TO_SOURCE[channel] }, userId)
      const date = /^\d{4}-\d{2}-\d{2}$/.test(pick(r, 'date')) ? pick(r, 'date') : null
      const id = await insertEnquiry(c, { personId, channel, message, interest: '', createdAt: date }, userId, tz)
      const status = ENQUIRY_STATUSES.find((s) => s.toLowerCase() === pick(r, 'status').toLowerCase())
      if (status && status !== 'New') await run('UPDATE enquiries SET status = $2 WHERE id = $1', [id, status], c)
      imported++
    }
  })
  return { imported, skipped: rows.length - imported }
}