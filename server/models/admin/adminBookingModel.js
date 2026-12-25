import crypto from "node:crypto";
import pool from "../../db/db.js";

/* Database work for the public booking page (BookingFlow). Replaces server/models/bookingModels.js.
   It keeps the same function names as before, so BookingControllers.js does not change, but it now uses the
   tables from salon_schema.sql: bookings, customers, staff, services, booking_services, deposits, payments.
   Run salon_schema.sql and booking_public_columns.sql first.

   Times are stored as real moments (starts_at, ends_at). The page works in "minutes after midnight" in
   Nairobi time, so this file converts both ways. */

const TZ = "Africa/Nairobi";
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I
const newRef = () => "ZR-" + Array.from(crypto.randomBytes(6), (b) => CODE_CHARS[b % CODE_CHARS.length]).join("");

// A time is taken when the booking is confirmed or completed, or pending with a hold that has not run out.
const LIVE = (a) => `(${a}.status IN ('confirmed', 'completed') OR (${a}.status = 'pending' AND ${a}.hold_until > NOW()))`;
const LOCAL = `(b.starts_at AT TIME ZONE '${TZ}')`;

const SELECT = `
  SELECT b.id, b.ref, st.code AS "artistId", st.name AS "artistName",
         to_char(${LOCAL}, 'YYYY-MM-DD') AS "date",
         (EXTRACT(HOUR FROM ${LOCAL}) * 60 + EXTRACT(MINUTE FROM ${LOCAL}))::int AS "start",
         b.duration_minutes AS "mins", b.contact_name AS "name", ltrim(b.contact_phone, '+') AS "phone",
         COALESCE((SELECT string_agg(x.name, ' + ' ORDER BY x.id) FROM booking_services x WHERE x.booking_id = b.id), '') AS "label",
         COALESCE((SELECT array_agg(sv.slug ORDER BY x.id) FROM booking_services x JOIN services sv ON sv.id = x.service_id WHERE x.booking_id = b.id), '{}') AS "serviceIds",
         b.place, b.area, b.landmark, b.look,
         b.total::float8 AS "total", b.deposit_amount::float8 AS "deposit",
         b.status, b.hold_until AS "holdUntil", b.receipt, b.created_at AS "createdAt"
    FROM bookings b
    JOIN staff st ON st.id = b.staff_id`;

async function tx(fn) {
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    const out = await fn(c);
    await c.query("COMMIT");
    return out;
  } catch (err) {
    await c.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    c.release();
  }
}

async function byId(id, db = pool) {
  const { rows } = await db.query(`${SELECT} WHERE b.id = $1`, [id]);
  return rows[0] || null;
}

/** The booking's own artist must not have another live booking that overlaps it. */
async function isFree(db, staffId, starts, ends, exceptId = null) {
  const { rows } = await db.query(
    `SELECT 1 FROM bookings x
      WHERE x.staff_id = $1 AND x.time_known AND ($4::bigint IS NULL OR x.id <> $4)
        AND x.starts_at < $3 AND x.ends_at > $2 AND ${LIVE("x")}
      LIMIT 1`,
    [staffId, starts, ends, exceptId]
  );
  return rows.length === 0;
}

/* ---------------- availability ---------------- */
// Taken times for the calendar: [{ aid, date, start, mins }]
export async function busyBetween(from, to) {
  const { rows } = await pool.query(
    `SELECT st.code AS aid, to_char(${LOCAL}, 'YYYY-MM-DD') AS "date",
            (EXTRACT(HOUR FROM ${LOCAL}) * 60 + EXTRACT(MINUTE FROM ${LOCAL}))::int AS "start",
            b.duration_minutes AS "mins"
       FROM bookings b JOIN staff st ON st.id = b.staff_id
      WHERE b.time_known AND ${LOCAL}::date BETWEEN $1::date AND $2::date AND ${LIVE("b")}`,
    [from, to]
  );
  return rows;
}

/* ---------------- create ---------------- */
// Saves a pending booking with the first free artist among b.candidates. Returns null if every one is taken.
export async function create(b) {
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    await c.query("SELECT pg_advisory_xact_lock(hashtext($1))", ["bookings:" + b.date]); // one booking at a time per day

    const { rows: [t] } = await c.query(
      `SELECT (($1::date + $2::int * INTERVAL '1 minute') AT TIME ZONE '${TZ}') AS starts,
              (($1::date + ($2::int + $3::int) * INTERVAL '1 minute') AT TIME ZONE '${TZ}') AS ends`,
      [b.date, b.start, b.mins]
    );

    let artist = null;
    for (const cand of b.candidates) {
      const { rows: [st] } = await c.query("SELECT id FROM staff WHERE code = $1 AND active", [cand.id]);
      if (st && (await isFree(c, st.id, t.starts, t.ends))) { artist = st; break; }
    }
    if (!artist) { await c.query("ROLLBACK"); return null; }

    // The customer: found by phone number, or added
    const phone = `+${b.phone}`;
    await c.query("INSERT INTO customers (name, phone, source) VALUES ($1, $2, 'Website') ON CONFLICT DO NOTHING", [b.name, phone]);
    const { rows: [cust] } = await c.query("SELECT id FROM customers WHERE phone_e164 = $1", [phone]);

    let id = null;
    for (let attempt = 0; attempt < 5 && !id; attempt++) {
      await c.query("SAVEPOINT ins");
      try {
        const { rows } = await c.query(
          `INSERT INTO bookings (ref, customer_id, staff_id, starts_at, ends_at, duration_minutes, subtotal, total, deposit_amount,
                                 status, source, time_known, contact_name, contact_phone, hold_until, place, area, landmark, look)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $7, $8, 'pending', 'website', TRUE, $9, $10,
                   NOW() + COALESCE((SELECT hold_minutes FROM booking_settings WHERE id = 1), 15) * INTERVAL '1 minute',
                   $11, $12, $13, $14)
           RETURNING id`,
          [newRef(), cust.id, artist.id, t.starts, t.ends, b.mins, b.total, b.deposit, b.name, phone, b.place, b.area, b.landmark, b.look || null]
        );
        id = rows[0].id;
      } catch (err) {
        if (err.code === "23P01") { await c.query("ROLLBACK"); return null; } // the database's overlap protection said no
        if (err.code !== "23505") throw err;                                   // retry only on a duplicate reference
        await c.query("ROLLBACK TO SAVEPOINT ins");
      }
    }
    if (!id) throw new Error("Could not generate a unique booking reference");

    for (const slug of b.serviceIds) {
      await c.query(
        `INSERT INTO booking_services (booking_id, service_id, name, duration_minutes, price)
         SELECT $1, id, name, duration_minutes, price FROM services WHERE slug = $2`,
        [id, slug]
      );
    }
    if (b.deposit > 0) {
      await c.query("INSERT INTO deposits (booking_id, amount, due_at) SELECT id, deposit_amount, hold_until FROM bookings WHERE id = $1", [id]);
    }
    await c.query("INSERT INTO booking_events (booking_id, event) VALUES ($1, 'created')", [id]);
    await c.query("COMMIT");
    return await byId(id);
  } catch (err) {
    await c.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    c.release();
  }
}

export async function findByRef(ref) {
  const { rows } = await pool.query(`${SELECT} WHERE b.ref = $1`, [ref]);
  return rows[0] || null;
}

/* ---------------- pay and confirm ---------------- */
async function lockPending(c, ref) {
  const { rows } = await c.query(
    `SELECT id, status, staff_id, customer_id, starts_at, ends_at, deposit_amount,
            to_char(starts_at AT TIME ZONE '${TZ}', 'YYYY-MM-DD') AS day
       FROM bookings WHERE ref = $1 FOR UPDATE`,
    [ref]
  );
  const cur = rows[0];
  if (cur) await c.query("SELECT pg_advisory_xact_lock(hashtext($1))", ["bookings:" + cur.day]);
  return cur || null;
}

// The client is about to pay: re-check the time is still free and restart the hold.
export function renewHold(ref) {
  return tx(async (c) => {
    const cur = await lockPending(c, ref);
    if (!cur) return { error: "NOT_FOUND" };
    if (cur.status !== "pending") return { error: "NOT_PENDING", booking: await byId(cur.id, c) };
    if (!(await isFree(c, cur.staff_id, cur.starts_at, cur.ends_at, cur.id))) return { error: "TIME_TAKEN", booking: await byId(cur.id, c) };
    await c.query(
      "UPDATE bookings SET hold_until = NOW() + COALESCE((SELECT hold_minutes FROM booking_settings WHERE id = 1), 15) * INTERVAL '1 minute' WHERE id = $1",
      [cur.id]
    );
    return { booking: await byId(cur.id, c) };
  });
}

// Deposit paid: reserve the time for good and record the payment.
export function confirm(ref, { receipt }) {
  return tx(async (c) => {
    const cur = await lockPending(c, ref);
    if (!cur) return { error: "NOT_FOUND" };
    if (cur.status !== "pending") return { error: "NOT_PENDING", booking: await byId(cur.id, c) };
    if (!(await isFree(c, cur.staff_id, cur.starts_at, cur.ends_at, cur.id))) return { error: "TIME_TAKEN", booking: await byId(cur.id, c) };

    await c.query(
      "UPDATE bookings SET status = 'confirmed', receipt = $2, hold_until = NULL, confirmed_at = COALESCE(confirmed_at, NOW()) WHERE id = $1",
      [cur.id, receipt || null]
    );
    await c.query("UPDATE deposits SET status = 'paid' WHERE booking_id = $1 AND status = 'requested'", [cur.id]);
    if (Number(cur.deposit_amount) > 0) {
      await c.query(
        `INSERT INTO payments (customer_id, booking_id, source, description, method, provider, amount, status, paid_at)
         VALUES ($1, $2, 'booking', 'Deposit', 'mpesa', 'mpesa', $3, 'paid', NOW())`,
        [cur.customer_id, cur.id, cur.deposit_amount]
      );
    }
    await c.query("INSERT INTO booking_events (booking_id, event, detail) VALUES ($1, 'confirmed', $2)", [cur.id, JSON.stringify({ receipt: receipt || null })]);
    return { booking: await byId(cur.id, c) };
  });
}

/* ---------------- admin ---------------- */
// Moves a booking to a new status, only if it is currently one of the statuses in `from`.
export function setStatus(ref, status, from) {
  return tx(async (c) => {
    const { rows } = await c.query(
      `UPDATE bookings
          SET status = $2, hold_until = NULL,
              cancelled_at = CASE WHEN $2 = 'cancelled' THEN NOW() ELSE cancelled_at END,
              completed_at = CASE WHEN $2 = 'completed' THEN NOW() ELSE completed_at END
        WHERE ref = $1 AND status = ANY($3::text[])
        RETURNING id`,
      [ref, status, from]
    );
    if (!rows[0]) return null;
    if (status === "cancelled") await c.query("DELETE FROM deposits WHERE booking_id = $1 AND status = 'requested'", [rows[0].id]);
    await c.query("INSERT INTO booking_events (booking_id, event, detail) VALUES ($1, 'status', $2)", [rows[0].id, JSON.stringify({ status })]);
    return byId(rows[0].id, c);
  });
}

export async function list({ status, date, search, page = 1, limit = 20 }) {
  const where = `($1::text IS NULL OR b.status = $1)
             AND ($2::date IS NULL OR ${LOCAL}::date = $2::date)
             AND ($3::text IS NULL OR b.contact_name ILIKE $3 OR b.contact_phone ILIKE $3 OR b.ref ILIKE $3)`;
  const params = [status || null, date || null, search ? `%${search}%` : null];
  const { rows } = await pool.query(
    `${SELECT} WHERE ${where} ORDER BY b.starts_at DESC LIMIT $4 OFFSET $5`,
    [...params, limit, (page - 1) * limit]
  );
  const { rows: count } = await pool.query(`SELECT COUNT(*)::int AS n FROM bookings b WHERE ${where}`, params);
  return { items: rows, total: count[0].n };
}

// Records whether the admin email went out ("new" or "paid").
export async function setNotified(ref, kind, status) {
  const col = { new: "notified_new", paid: "notified_paid" }[kind];
  if (!col) return;
  await pool.query(`UPDATE bookings SET ${col} = $2 WHERE ref = $1`, [ref, String(status)]);
}