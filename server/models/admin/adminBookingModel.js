import crypto from "node:crypto";
import pool from "../../db/db.js";

/* Admin booking manager data. Uses the bk_* tables that match BookingManager.jsx:
   services, artists, hours, leave, bookings and the waitlist. */

const newId = (prefix) => prefix + crypto.randomBytes(4).toString("hex");
const hhmm = (t) => String(t || "").slice(0, 5);
const isoDate = (v) => {
  if (!v) return "";
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v)) return v.slice(0, 10);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Nairobi" }).format(new Date(v));
};
const toMin = (t) => {
  const [h, m] = hhmm(t).split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};

const BOOKING_SELECT = `
  SELECT id, customer, phone, service_id AS service, artist_id AS "artistId",
         to_char(booking_date, 'YYYY-MM-DD') AS date, to_char(start_time, 'HH24:MI') AS time,
         mins, price::float8 AS price, deposit::float8 AS deposit, deposit_paid AS "depositPaid",
         status, source, allergy, note, cancel_reason AS "cancelReason",
         paid_amount::float8 AS "paidAmount", paid_method AS "paidMethod"
    FROM bk_bookings`;

const WAIT_SELECT = `
  SELECT id, customer, phone, service_id AS service, artist_id AS "artistId",
         to_char(preferred_date, 'YYYY-MM-DD') AS date, time_window AS window,
         to_char(added_on, 'YYYY-MM-DD') AS added, status
    FROM bk_waitlist`;

const mapBooking = (r) => r && ({
  ...r,
  paid: r.paidAmount != null ? { amount: r.paidAmount, method: r.paidMethod } : null,
});

export async function getMeta() {
  const [{ rows: services }, { rows: artists }, { rows: expertise }, { rows: hours }, { rows: leaves }] = await Promise.all([
    pool.query("SELECT id, name, mins, price::float8 AS price FROM bk_services ORDER BY name"),
    pool.query('SELECT id, name, active, max_per_day AS "maxPerDay" FROM bk_artists ORDER BY name'),
    pool.query("SELECT artist_id, service_id FROM bk_artist_expertise"),
    pool.query("SELECT artist_id, dow, is_on, start_time, end_time FROM bk_artist_hours ORDER BY artist_id, dow"),
    pool.query(`SELECT id, artist_id AS "artistId", to_char(date_from, 'YYYY-MM-DD') AS from,
                       to_char(date_to, 'YYYY-MM-DD') AS to, status FROM bk_artist_leaves`),
  ]);

  return {
    services,
    artists: artists.map((a) => ({
      ...a,
      expertise: expertise.filter((e) => e.artist_id === a.id).map((e) => e.service_id),
      hours: Array.from({ length: 7 }, (_, dow) => {
        const h = hours.find((x) => x.artist_id === a.id && Number(x.dow) === dow);
        return h
          ? { on: !!h.is_on, start: hhmm(h.start_time), end: hhmm(h.end_time) }
          : { on: false, start: "09:00", end: "17:00" };
      }),
    })),
    leaves,
  };
}

export async function listBookings({ from, to } = {}) {
  const { rows } = await pool.query(
    `${BOOKING_SELECT}
      WHERE ($1::date IS NULL OR booking_date >= $1::date)
        AND ($2::date IS NULL OR booking_date <= $2::date)
      ORDER BY booking_date, start_time`,
    [from || null, to || null]
  );
  return rows.map(mapBooking);
}

export async function getBooking(id) {
  const { rows } = await pool.query(`${BOOKING_SELECT} WHERE id = $1`, [id]);
  return mapBooking(rows[0] || null);
}

export async function autoAssign(b) {
  const { rows: artists } = await pool.query(
    `SELECT a.id, a.name FROM bk_artists a
      JOIN bk_artist_expertise e ON e.artist_id = a.id
     WHERE a.active AND e.service_id = $1
     ORDER BY a.name`,
    [b.service]
  );
  for (const artist of artists) {
    if (await hasLeave(artist.id, b.date)) continue;
    const clash = await findClashes(artist.id, b.date, toMin(b.time), toMin(b.time) + Number(b.mins), b.id);
    if (!clash.length) return artist;
  }
  return null;
}

export async function hasLeave(artistId, date) {
  const { rows } = await pool.query(
    `SELECT 1 FROM bk_artist_leaves
      WHERE artist_id = $1 AND status = 'Approved' AND date_from <= $2::date AND date_to >= $2::date
      LIMIT 1`,
    [artistId, date]
  );
  return rows.length > 0;
}

export async function findClashes(artistId, date, start, end, excludeId) {
  const { rows } = await pool.query(
    `SELECT id, customer, to_char(start_time, 'HH24:MI') AS time, mins
       FROM bk_bookings
      WHERE artist_id = $1 AND booking_date = $2::date
        AND status NOT IN ('Cancelled', 'No-show')
        AND ($5::text IS NULL OR id <> $5)`,
    [artistId, date, start, end, excludeId || null]
  );
  return rows.filter((r) => toMin(r.time) < end && start < toMin(r.time) + Number(r.mins));
}

export async function createBooking(b) {
  const id = newId("b");
  await pool.query(
    `INSERT INTO bk_bookings (id, customer, phone, service_id, artist_id, booking_date, start_time, mins, price, deposit, deposit_paid, status, source, allergy, note)
     VALUES ($1,$2,$3,$4,$5,$6::date,$7::time,$8,$9,$10,$11,$12,$13,$14,$15)`,
    [id, b.customer, b.phone, b.service, b.artistId, b.date, b.time, b.mins, b.price, b.deposit, b.depositPaid, b.status, b.source, b.allergy, b.note]
  );
  return getBooking(id);
}

export async function updateBooking(id, b) {
  await pool.query(
    `UPDATE bk_bookings
        SET customer = $2, phone = $3, service_id = $4, artist_id = $5, booking_date = $6::date, start_time = $7::time,
            mins = $8, price = $9, deposit = $10, deposit_paid = $11, source = $12, allergy = $13, note = $14, updated_at = NOW()
      WHERE id = $1`,
    [id, b.customer, b.phone, b.service, b.artistId, b.date, b.time, b.mins, b.price, b.deposit, b.depositPaid, b.source, b.allergy, b.note]
  );
  return getBooking(id);
}

export async function setStatus(id, status) {
  await pool.query("UPDATE bk_bookings SET status = $2, updated_at = NOW() WHERE id = $1", [id, status]);
  return getBooking(id);
}

export async function completeBooking(id, { amount, method }) {
  await pool.query(
    `UPDATE bk_bookings SET status = 'Completed', paid_amount = $2, paid_method = $3, updated_at = NOW() WHERE id = $1`,
    [id, amount, method]
  );
  return getBooking(id);
}

export async function cancelBooking(id, { reason, deposit, offer }) {
  await pool.query(
    `UPDATE bk_bookings SET status = 'Cancelled', cancel_reason = $2, updated_at = NOW() WHERE id = $1`,
    [id, reason]
  );
  const booking = await getBooking(id);
  let offered = null;
  if (offer) {
    const { rows } = await pool.query(
      `${WAIT_SELECT} WHERE status = 'Waiting' AND service_id = $1 ORDER BY added_on NULLS LAST LIMIT 1`,
      [booking.service]
    );
    if (rows[0]) offered = await setWaitStatus(rows[0].id, "Offered");
  }
  if (deposit === "keep") {
    await pool.query("UPDATE bk_bookings SET deposit_paid = TRUE WHERE id = $1", [id]);
  }
  return { booking: await getBooking(id), offered };
}

export async function listWaitlist() {
  const { rows } = await pool.query(`${WAIT_SELECT} ORDER BY added_on NULLS LAST, id`);
  return rows;
}

export async function createWait(w) {
  const id = newId("w");
  await pool.query(
    `INSERT INTO bk_waitlist (id, customer, phone, service_id, artist_id, preferred_date, time_window, added_on, status)
     VALUES ($1,$2,$3,$4,$5,$6::date,$7,$8::date,'Waiting')`,
    [id, w.customer, w.phone || "", w.service, w.artistId || null, w.date || null, w.window || "Any time", w.added]
  );
  const { rows } = await pool.query(`${WAIT_SELECT} WHERE id = $1`, [id]);
  return rows[0];
}

export async function setWaitStatus(id, status) {
  const { rows } = await pool.query(
    `UPDATE bk_waitlist SET status = $2 WHERE id = $1 RETURNING id`,
    [id, status]
  );
  if (!rows[0]) return null;
  const found = await pool.query(`${WAIT_SELECT} WHERE id = $1`, [id]);
  return found.rows[0];
}

export async function removeWait(id) {
  const { rowCount } = await pool.query("DELETE FROM bk_waitlist WHERE id = $1", [id]);
  return rowCount > 0;
}
