import { query } from '../config/db.js'

const COLS = `ref, status, payment_status AS "paymentStatus", artist_id AS "artistId",
  to_char(booking_date, 'YYYY-MM-DD') AS date, start_min AS start, dur_min AS dur, name, phone, email, notes, label,
  service_ids AS "serviceIds", look_id AS "lookId", place, area, address, total, deposit,
  hold_expires_at AS "holdExpiresAt", confirmed_at AS "confirmedAt", created_at AS "createdAt"`

// Paid bookings block their time for good. Unpaid pending ones block it only while the hold lasts.
const BLOCKING = `(status IN ('confirmed', 'completed') OR (status = 'pending' AND hold_expires_at > now()))`

// db is optional: pass a transaction client, or leave it out to use the pool.
const run = (db, text, params) => (db || { query }).query(text, params)

export const blockingForDate = async (date, db) =>
  (await run(db, `SELECT ${COLS} FROM bookings WHERE booking_date = $1 AND ${BLOCKING}`, [date])).rows

export const findByRef = async (ref, db, lock = false) =>
  (await run(db, `SELECT ${COLS} FROM bookings WHERE ref = $1 ${lock ? 'FOR UPDATE' : ''}`, [ref])).rows[0]

// Owner view: every status, optionally for one day.
export const list = async (date) =>
  (await run(null, `SELECT ${COLS} FROM bookings ${date ? 'WHERE booking_date = $1' : ''} ORDER BY booking_date, start_min`, date ? [date] : [])).rows

export const insertPending = async (b, holdMinutes, db) =>
  (await run(db,
    `INSERT INTO bookings (ref, status, payment_status, artist_id, booking_date, start_min, dur_min, name, phone, email, notes, label,
       service_ids, look_id, place, area, address, total, deposit, hold_expires_at)
     VALUES ($1, 'pending', 'unpaid', $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, now() + ($18::int * interval '1 minute'))
     RETURNING ${COLS}`,
    [b.ref, b.artistId, b.date, b.start, b.dur, b.name, b.phone, b.email, b.notes, b.label, b.serviceIds, b.lookId || null,
     b.place, b.area || null, b.address || null, b.total, b.deposit, holdMinutes])).rows[0]

export const extendHold = async (ref, minutes, db) =>
  (await run(db, `UPDATE bookings SET hold_expires_at = now() + ($2::int * interval '1 minute') WHERE ref = $1 AND status = 'pending' RETURNING ${COLS}`, [ref, minutes])).rows[0]

// Throws Postgres error 23P01 if another paid booking now overlaps this one.
export const confirm = async (ref, db) =>
  (await run(db, `UPDATE bookings SET status = 'confirmed', payment_status = 'paid', confirmed_at = now(), hold_expires_at = NULL WHERE ref = $1 AND status = 'pending' RETURNING ${COLS}`, [ref])).rows[0]

export const markPaid = (ref) => run(null, `UPDATE bookings SET payment_status = 'paid' WHERE ref = $1 AND status = 'pending'`, [ref])