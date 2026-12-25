import crypto from "crypto";
import pool, { withTransaction } from "../db/db.js";
import { HOLD_MIN } from "../config/catalog.js";

/* A time is taken if the booking is confirmed/completed, or pending with an unexpired hold. */
const ACTIVE = `(status IN ('confirmed','completed') OR (status = 'pending' AND hold_until > NOW()))`;

const COLS = `id, ref, artist_id, artist_name, to_char(booking_date, 'YYYY-MM-DD') AS booking_date,
  start_min, mins, name, phone, label, service_ids, place, area, landmark, look, total, deposit,
  status, hold_until, receipt, notified_new, notified_paid, created_at`;

const map = (r) =>
  r && {
    ref: r.ref,
    artistId: r.artist_id,
    artistName: r.artist_name,
    date: r.booking_date,
    start: r.start_min,
    mins: r.mins,
    name: r.name,
    phone: r.phone,
    label: r.label,
    serviceIds: r.service_ids,
    place: r.place,
    area: r.area,
    landmark: r.landmark,
    look: r.look,
    total: r.total,
    deposit: r.deposit,
    status: r.status,
    holdUntil: r.hold_until,
    receipt: r.receipt,
    notifiedNew: r.notified_new,
    notifiedPaid: r.notified_paid,
    createdAt: r.created_at,
  };

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const newRef = () =>
  "ZR-" + Array.from(crypto.randomBytes(6), (b) => CODE_CHARS[b % CODE_CHARS.length]).join("");

// One booking at a time per day, so two clients can never grab the same slot.
const lockDay = (c, date) => c.query("SELECT pg_advisory_xact_lock(hashtext($1))", ["bookings:" + date]);

const clash = async (c, artistId, date, start, mins, excludeRef = null) => {
  const { rows } = await c.query(
    `SELECT 1 FROM bookings
      WHERE artist_id = $1 AND booking_date = $2
        AND start_min < $4 AND $3 < start_min + mins
        AND ${ACTIVE}
        AND ($5::text IS NULL OR ref <> $5)
      LIMIT 1`,
    [artistId, date, start, start + mins, excludeRef]
  );
  return rows.length > 0;
};

/* ---------- public ---------- */

// Taken times for the calendar: [{ aid, date, start, mins }]
export async function busyBetween(from, to) {
  const { rows } = await pool.query(
    `SELECT artist_id AS aid, to_char(booking_date, 'YYYY-MM-DD') AS date, start_min AS start, mins
       FROM bookings
      WHERE booking_date BETWEEN $1 AND $2 AND ${ACTIVE}`,
    [from, to]
  );
  return rows;
}

// Saves a pending booking with the first free candidate artist. Returns null if every one is taken.
export function create(b) {
  return withTransaction(async (c) => {
    await lockDay(c, b.date);
    let chosen = null;
    for (const a of b.candidates) {
      if (!(await clash(c, a.id, b.date, b.start, b.mins))) { chosen = a; break; }
    }
    if (!chosen) return null;

    for (let attempt = 0; attempt < 5; attempt++) {
      await c.query("SAVEPOINT ins");
      try {
        const { rows } = await c.query(
          `INSERT INTO bookings
             (ref, artist_id, artist_name, booking_date, start_min, mins, name, phone, label, service_ids,
              place, area, landmark, look, total, deposit, status, hold_until)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,'pending', NOW() + ($17 || ' minutes')::interval)
           RETURNING ${COLS}`,
          [newRef(), chosen.id, chosen.name, b.date, b.start, b.mins, b.name, b.phone, b.label, b.serviceIds,
           b.place, b.area, b.landmark, b.look || null, b.total, b.deposit, String(HOLD_MIN)]
        );
        return map(rows[0]);
      } catch (err) {
        if (err.code !== "23505") throw err;      // retry only on a duplicate ref
        await c.query("ROLLBACK TO SAVEPOINT ins");
      }
    }
    throw new Error("Could not generate a unique booking reference");
  });
}

export async function findByRef(ref) {
  const { rows } = await pool.query(`SELECT ${COLS} FROM bookings WHERE ref = $1`, [ref]);
  return map(rows[0]) || null;
}

// Restarts the hold when the client is about to pay, after re-checking the time is still free.
export function renewHold(ref) {
  return withTransaction(async (c) => {
    const { rows } = await c.query(`SELECT ${COLS} FROM bookings WHERE ref = $1 FOR UPDATE`, [ref]);
    const cur = map(rows[0]);
    if (!cur) return { error: "NOT_FOUND" };
    if (cur.status !== "pending") return { error: "NOT_PENDING", booking: cur };

    await lockDay(c, cur.date);
    if (await clash(c, cur.artistId, cur.date, cur.start, cur.mins, ref)) return { error: "TIME_TAKEN", booking: cur };

    const up = await c.query(
      `UPDATE bookings SET hold_until = NOW() + ($2 || ' minutes')::interval, updated_at = NOW()
        WHERE ref = $1 RETURNING ${COLS}`,
      [ref, String(HOLD_MIN)]
    );
    return { booking: map(up.rows[0]) };
  });
}

// Deposit paid: reserve the time for good.
export function confirm(ref, { receipt }) {
  return withTransaction(async (c) => {
    const { rows } = await c.query(`SELECT ${COLS} FROM bookings WHERE ref = $1 FOR UPDATE`, [ref]);
    const cur = map(rows[0]);
    if (!cur) return { error: "NOT_FOUND" };
    if (cur.status !== "pending") return { error: "NOT_PENDING", booking: cur };

    await lockDay(c, cur.date);
    if (await clash(c, cur.artistId, cur.date, cur.start, cur.mins, ref)) return { error: "TIME_TAKEN", booking: cur };

    const up = await c.query(
      `UPDATE bookings SET status = 'confirmed', receipt = $2, hold_until = NULL, updated_at = NOW()
        WHERE ref = $1 RETURNING ${COLS}`,
      [ref, receipt || null]
    );
    return { booking: map(up.rows[0]) };
  });
}

/* ---------- admin ---------- */

export async function setStatus(ref, status, from) {
  const { rows } = await pool.query(
    `UPDATE bookings SET status = $2, updated_at = NOW()
      WHERE ref = $1 AND status = ANY($3::text[]) RETURNING ${COLS}`,
    [ref, status, from]
  );
  return map(rows[0]) || null;
}

export async function list({ status, date, search, page = 1, limit = 20 }) {
  const where = `($1::text IS NULL OR status = $1)
             AND ($2::date IS NULL OR booking_date = $2)
             AND ($3::text IS NULL OR name ILIKE $3 OR phone ILIKE $3 OR ref ILIKE $3)`;
  const params = [status || null, date || null, search ? `%${search}%` : null];

  const { rows } = await pool.query(
    `SELECT ${COLS} FROM bookings WHERE ${where}
      ORDER BY booking_date DESC, start_min DESC LIMIT $4 OFFSET $5`,
    [...params, limit, (page - 1) * limit]
  );
  const { rows: count } = await pool.query(`SELECT COUNT(*)::int AS n FROM bookings WHERE ${where}`, params);
  return { items: rows.map(map), total: count[0].n };
}

// Records whether the admin email went out ("new" or "paid").
export async function setNotified(ref, kind, status) {
  const col = { new: "notified_new", paid: "notified_paid" }[kind];
  if (!col) return;
  await pool.query(`UPDATE bookings SET ${col} = $2 WHERE ref = $1`, [ref, String(status)]);
}