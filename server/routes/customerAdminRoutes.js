/* Admin API for the Customers page. Save as server/routes/customerAdminRoutes.js and mount it
   in app.js ABOVE the general router:

     import customerAdminRoutes from './routes/customerAdminRoutes.js'
     app.use('/api/admin/customers', customerAdminRoutes)

   Needs the views from customers.sql. Staff and admins may read; every route needs a login.

     GET  /api/admin/customers?search=&segment=&sort=&page=&limit=   the list, with counts per segment
     GET  /api/admin/customers/:key                                    one person with their history
     PUT  /api/admin/customers/:key/note   { note }                    save a staff note
*/
import { Router } from "express";
import pool from "../config/db.js";
import { protect, staffOrAdmin } from "../middlewares/Auth.js";

const router = Router();
router.use(protect, staffOrAdmin);

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// The history lookups skip a table that has not been created yet instead of failing the whole page.
const lookup = (text, params) =>
  pool.query(text, params).catch((err) => (err.code === "42P01" ? { rows: [] } : Promise.reject(err)));

const SEGMENTS = ["client", "booked", "inquiry", "visitor"];
const SORTS = {
  recent: "d.last_seen DESC",
  name: "LOWER(COALESCE(d.name, '')) ASC",
  bookings: "d.bookings DESC, d.last_seen DESC",
  spent: "d.spent DESC, d.last_seen DESC",
};
const KEY_OK = /^(\d{9,15}|e:[^\s@]+@[^\s@]+)$/; // a phone number (254...) or e:email

const shape = (r) => ({
  key: r.key,
  name: r.name,
  email: r.email,
  phone: r.phone,
  segment: r.segment,
  bookings: r.bookings,
  completed: r.completed,
  active: r.active,
  cancelled: r.cancelled,
  spent: r.spent,
  lastVisit: r.last_visit,
  nextVisit: r.next_visit,
  inquiries: r.inquiries,
  hasAccount: r.has_account,
  firstSeen: r.first_seen,
  lastSeen: r.last_seen,
  note: r.note ?? "",
});

const FILTER = `($1::text IS NULL OR d.name ILIKE $1 OR d.email ILIKE $1 OR ($2::text IS NOT NULL AND d.phone LIKE $2))`;

/* ---------- list ---------- */
router.get(
  "/",
  wrap(async (req, res) => {
    const segment = SEGMENTS.includes(req.query.segment) ? req.query.segment : null;
    const sort = SORTS[req.query.sort] || SORTS.recent;
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = Math.min(parseInt(req.query.limit) || 20, 100);

    const search = String(req.query.search || "").trim().slice(0, 100);
    const digits = search.replace(/\D/g, "").replace(/^0/, ""); // 0712... matches 254712...
    const params = [search ? `%${search}%` : null, digits.length >= 3 ? `%${digits}%` : null];

    const { rows } = await pool.query(
      `SELECT d.*, COALESCE(n.note, '') AS note
         FROM customer_directory d
         LEFT JOIN customer_notes n ON n.key = d.key
        WHERE ${FILTER} AND ($3::text IS NULL OR d.segment = $3)
        ORDER BY ${sort}
        LIMIT $4 OFFSET $5`,
      [...params, segment, limit, (page - 1) * limit]
    );

    // Counts ignore the segment tab, so each tab shows how many people it holds for this search.
    const { rows: counts } = await pool.query(
      `SELECT d.segment, COUNT(*)::int AS n FROM customer_directory d WHERE ${FILTER} GROUP BY d.segment`,
      params
    );
    const byId = Object.fromEntries(counts.map((c) => [c.segment, c.n]));
    const all = counts.reduce((sum, c) => sum + c.n, 0);
    const total = segment ? byId[segment] || 0 : all;

    res.json({
      items: rows.map(shape),
      total,
      page,
      pages: Math.max(Math.ceil(total / limit), 1),
      counts: { all, client: byId.client || 0, booked: byId.booked || 0, inquiry: byId.inquiry || 0, visitor: byId.visitor || 0 },
    });
  })
);

/* ---------- one person ---------- */
router.get(
  "/:key",
  wrap(async (req, res) => {
    const key = req.params.key;
    if (!KEY_OK.test(key)) return res.status(400).json({ message: "Invalid customer." });

    const { rows } = await pool.query(
      `SELECT d.*, COALESCE(n.note, '') AS note
         FROM customer_directory d LEFT JOIN customer_notes n ON n.key = d.key
        WHERE d.key = $1`,
      [key]
    );
    const c = rows[0];
    if (!c) return res.status(404).json({ message: "Customer not found." });

    const phone = c.phone; // null when we only know an email
    const email = c.email;

    const [bookings, inquiries, giftCards, memberships] = await Promise.all([
      lookup(
        `SELECT ref, status, label, artist_name, to_char(booking_date, 'YYYY-MM-DD') AS date, start_min, "total", deposit, place
           FROM bookings WHERE norm_phone(phone) = $1
          ORDER BY booking_date DESC, start_min DESC LIMIT 50`,
        [phone]
      ),
      lookup(
        `SELECT id, message, is_read, created_at
           FROM contact_messages
          WHERE norm_phone(phone) = $1 OR ($2::text IS NOT NULL AND LOWER(email) = $2)
          ORDER BY created_at DESC LIMIT 50`,
        [phone, email]
      ),
      lookup(
        `SELECT code, amount, balance, status, created_at
           FROM gift_cards
          WHERE norm_phone(buyer_phone) = $1 OR ($2::text IS NOT NULL AND LOWER(buyer_email) = $2)
          ORDER BY created_at DESC LIMIT 20`,
        [phone, email]
      ),
      lookup(
        `SELECT m.status, p.name AS plan_name, m.created_at
           FROM memberships m JOIN membership_plans p ON p.id = m.plan_id
          WHERE norm_phone(m.phone) = $1 OR ($2::text IS NOT NULL AND LOWER(m.email) = $2)
          ORDER BY m.created_at DESC LIMIT 20`,
        [phone, email]
      ),
    ]);

    res.json({
      customer: shape(c),
      bookings: bookings.rows.map((b) => ({
        ref: b.ref, status: b.status, label: b.label, artistName: b.artist_name,
        date: b.date, start: b.start_min, total: b.total, deposit: b.deposit, place: b.place,
      })),
      inquiries: inquiries.rows.map((m) => ({ id: m.id, message: m.message, isRead: m.is_read, createdAt: m.created_at })),
      giftCards: giftCards.rows.map((g) => ({
        code: g.code, amount: g.amount, balance: g.balance, status: g.status, createdAt: g.created_at,
      })),
      memberships: memberships.rows.map((m) => ({ status: m.status, planName: m.plan_name, createdAt: m.created_at })),
    });
  })
);

/* ---------- staff note ---------- */
router.put(
  "/:key/note",
  wrap(async (req, res) => {
    const key = req.params.key;
    if (!KEY_OK.test(key)) return res.status(400).json({ message: "Invalid customer." });

    const note = typeof req.body.note === "string" ? req.body.note.trim() : "";
    if (note.length > 2000) return res.status(400).json({ message: "Notes can be up to 2000 characters." });

    const exists = await pool.query("SELECT 1 FROM customer_directory WHERE key = $1", [key]);
    if (!exists.rows[0]) return res.status(404).json({ message: "Customer not found." });

    await pool.query(
      `INSERT INTO customer_notes (key, note, updated_at, updated_by) VALUES ($1, $2, NOW(), $3)
       ON CONFLICT (key) DO UPDATE SET note = EXCLUDED.note, updated_at = NOW(), updated_by = EXCLUDED.updated_by`,
      [key, note, req.user.id]
    );
    res.json({ note });
  })
);

export default router;