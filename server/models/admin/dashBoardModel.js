import pool from '../../config/db.js'

/* Data for the admin dashboard home (AdminDashboard.jsx): stat cards, revenue chart,
   today's bookings, recent orders, low stock, top services, latest reviews, inspo preview
   and the sidebar badges.

   "Today" and "this month" are worked out in the business time zone (business_profile.timezone).
   Money is returned as plain numbers in the business currency. */

const q = (sql, params = []) => pool.query(sql, params).then((r) => r.rows)

// % change from `prev` to `cur`, one decimal. null when there is nothing to compare with.
const pct = (cur, prev) => (prev > 0 ? Math.round(((cur - prev) / prev) * 1000) / 10 : cur === 0 ? 0 : null)

const BOOKING_LABEL = { completed: 'Done', confirmed: 'Confirmed', pending: 'Pending', no_show: 'No-show' }
const ORDER_LABEL = { pending: 'Pending', paid: 'Paid', packed: 'Packed', shipped: 'Shipped', delivered: 'Delivered', cancelled: 'Cancelled', refunded: 'Refunded' }

/* ---------- business settings used by every query ---------- */
export async function getBusiness() {
  const [row] = await q(`
    SELECT b.name, b.currency, b.timezone AS tz, ns.low_stock_threshold AS "lowStockThreshold"
    FROM business_profile b CROSS JOIN notification_settings ns
    WHERE b.id = 1`)
  return row || { name: '', currency: 'KES', tz: 'Africa/Nairobi', lowStockThreshold: 5 }
}

/* ---------- the four stat cards ----------
   Bookings today        vs the same weekday last week
   Revenue this month    vs the same days last month (money received, minus refunds)
   Shop orders           month to date vs the same days last month
   New customers         month to date vs the same days last month */
export async function getStats(tz) {
  const [r] = await q(`
    WITH d AS (
      SELECT (now() AT TIME ZONE $1)::date AS today,
             date_trunc('month', now() AT TIME ZONE $1)::date AS m_start
    ), w AS (
      SELECT today, m_start,
             (m_start - interval '1 month')::date AS pm_start,
             LEAST((m_start - interval '1 month')::date + (today - m_start) + 1, m_start) AS pm_end   -- exclusive
      FROM d
    )
    SELECT
      (SELECT count(*) FROM bookings b, w WHERE b.status IN ('confirmed','completed') AND (b.starts_at AT TIME ZONE $1)::date = w.today)::int      AS bookings_today,
      (SELECT count(*) FROM bookings b, w WHERE b.status IN ('confirmed','completed') AND (b.starts_at AT TIME ZONE $1)::date = w.today - 7)::int  AS bookings_prev,
      (SELECT COALESCE(sum(p.amount - p.refunded_amount), 0) FROM payments p, w
        WHERE p.status = 'paid' AND (p.paid_at AT TIME ZONE $1)::date >= w.m_start  AND (p.paid_at AT TIME ZONE $1)::date < w.today + 1)::float8   AS revenue_month,
      (SELECT COALESCE(sum(p.amount - p.refunded_amount), 0) FROM payments p, w
        WHERE p.status = 'paid' AND (p.paid_at AT TIME ZONE $1)::date >= w.pm_start AND (p.paid_at AT TIME ZONE $1)::date < w.pm_end)::float8      AS revenue_prev,
      (SELECT count(*) FROM orders o, w WHERE o.status <> 'cancelled' AND (o.placed_at AT TIME ZONE $1)::date >= w.m_start  AND (o.placed_at AT TIME ZONE $1)::date < w.today + 1)::int AS orders_month,
      (SELECT count(*) FROM orders o, w WHERE o.status <> 'cancelled' AND (o.placed_at AT TIME ZONE $1)::date >= w.pm_start AND (o.placed_at AT TIME ZONE $1)::date < w.pm_end)::int    AS orders_prev,
      (SELECT count(*) FROM customers c, w WHERE (c.created_at AT TIME ZONE $1)::date >= w.m_start  AND (c.created_at AT TIME ZONE $1)::date < w.today + 1)::int AS customers_month,
      (SELECT count(*) FROM customers c, w WHERE (c.created_at AT TIME ZONE $1)::date >= w.pm_start AND (c.created_at AT TIME ZONE $1)::date < w.pm_end)::int    AS customers_prev`, [tz])

  return {
    bookingsToday:   { value: r.bookings_today,  previous: r.bookings_prev,   delta: pct(r.bookings_today, r.bookings_prev) },
    revenueMonth:    { value: r.revenue_month,   previous: r.revenue_prev,    delta: pct(r.revenue_month, r.revenue_prev) },
    shopOrders:      { value: r.orders_month,    previous: r.orders_prev,     delta: pct(r.orders_month, r.orders_prev) },
    newCustomers:    { value: r.customers_month, previous: r.customers_prev,  delta: pct(r.customers_month, r.customers_prev) },
  }
}

/* ---------- counts for the hero line and the sidebar badges ---------- */
export async function getBadges() {
  const [r] = await q(`
    SELECT
      (SELECT count(*) FROM bookings WHERE status = 'pending' AND (hold_until IS NULL OR hold_until > now()))::int AS bookings,
      (SELECT count(*) FROM reviews  WHERE status = 'pending')::int                                              AS reviews,
      (SELECT count(*) FROM orders   WHERE status = 'paid')::int                                                 AS shop,
      (SELECT count(*) FROM v_deposits WHERE display_status = 'overdue')::int                                    AS payments`)
  return r
}

/* ---------- revenue per month, services vs shop (money received minus refunds) ---------- */
export async function getRevenueByMonth(tz, months = 6) {
  return q(`
    WITH m AS (
      SELECT generate_series(date_trunc('month', now() AT TIME ZONE $1) - (($2::int - 1) * interval '1 month'),
                             date_trunc('month', now() AT TIME ZONE $1), interval '1 month')::date AS month
    )
    SELECT to_char(m.month, 'YYYY-MM') AS month, to_char(m.month, 'Mon') AS label,
           COALESCE(sum(p.amount - p.refunded_amount) FILTER (WHERE p.source IN ('booking', 'deposit')), 0)::float8 AS services,
           COALESCE(sum(p.amount - p.refunded_amount) FILTER (WHERE p.source = 'shop'), 0)::float8                  AS shop
    FROM m
    LEFT JOIN payments p ON p.status = 'paid' AND date_trunc('month', p.paid_at AT TIME ZONE $1)::date = m.month
    GROUP BY m.month
    ORDER BY m.month`, [tz, months])
}

/* ---------- today's bookings (not cancelled / expired), earliest first ---------- */
export async function getTodaysBookings(tz, limit = 20) {
  const rows = await q(`
    SELECT b.id, b.ref, to_char(b.starts_at AT TIME ZONE $1, 'HH24:MI') AS time,
           b.contact_name AS customer, b.duration_minutes AS "durationMinutes", b.status, b.place,
           st.name AS staff,
           COALESCE(string_agg(bs.name, ', ' ORDER BY bs.name), '') AS service,
           CASE WHEN c.allergy_flag THEN c.allergy_note END AS note
    FROM bookings b
    JOIN staff st ON st.id = b.staff_id
    JOIN customers c ON c.id = b.customer_id
    LEFT JOIN booking_services bs ON bs.booking_id = b.id
    WHERE (b.starts_at AT TIME ZONE $1)::date = (now() AT TIME ZONE $1)::date
      AND b.status IN ('pending', 'confirmed', 'completed', 'no_show')
    GROUP BY b.id, st.id, c.id
    ORDER BY b.starts_at
    LIMIT $2`, [tz, limit])
  return rows.map((b) => ({ ...b, statusLabel: BOOKING_LABEL[b.status] || b.status, highlight: Boolean(b.note) }))
}

/* ---------- latest shop orders ---------- */
export async function getRecentOrders(limit = 3) {
  const rows = await q(`
    SELECT o.id, o.number, o.status, o.placed_at AS "placedAt", o.total::float8 AS total,
           COALESCE(NULLIF(o.contact_name, ''), c.name, 'Guest') AS customer,
           COALESCE(sum(oi.qty), 0)::int AS items
    FROM orders o
    LEFT JOIN customers c ON c.id = o.customer_id
    LEFT JOIN order_items oi ON oi.order_id = o.id
    GROUP BY o.id, c.id
    ORDER BY o.placed_at DESC
    LIMIT $1`, [limit])
  return rows.map((o) => ({ ...o, statusLabel: ORDER_LABEL[o.status] || o.status }))
}

/* ---------- products running out (available = in stock minus reserved) ---------- */
export function getLowStock(limit = 5) {
  return q(`
    SELECT id, name, sku, available AS "left", reorder_at AS "reorderAt", supplier
    FROM v_low_stock
    ORDER BY available, name
    LIMIT $1`, [limit])
}

/* ---------- most booked services over the last N days (completed visits) ---------- */
export async function getTopServices(days = 30, top = 3) {
  const rows = await q(`
    SELECT bs.name, count(*)::int AS count
    FROM booking_services bs
    JOIN bookings b ON b.id = bs.booking_id
    WHERE b.status = 'completed' AND b.starts_at >= now() - ($1::int * interval '1 day') AND b.starts_at <= now()
    GROUP BY bs.name
    ORDER BY count DESC, bs.name`, [days])
  const total = rows.reduce((s, r) => s + r.count, 0)
  const items = rows.slice(0, top).map((r) => ({ ...r, share: total ? Math.round((r.count / total) * 1000) / 10 : 0 }))
  const other = total - items.reduce((s, r) => s + r.count, 0)
  if (other > 0) items.push({ name: 'Other', count: other, share: Math.round((other / total) * 1000) / 10 })
  return { days, total, items }
}

/* ---------- newest reviews that still matter (not rejected) ---------- */
export function getLatestReviews(limit = 3) {
  return q(`
    SELECT id, customer_name AS name, rating, body AS text, status, submitted_at AS "submittedAt"
    FROM reviews
    WHERE status IN ('pending', 'published', 'flagged')
    ORDER BY submitted_at DESC
    LIMIT $1`, [limit])
}

/* ---------- gallery preview ---------- */
export function getInspoPreview(limit = 6) {
  return q(`
    SELECT id, title, image_url AS image
    FROM inspos
    WHERE status = 'published'
    ORDER BY featured DESC, published_at DESC NULLS LAST, id DESC
    LIMIT $1`, [limit])
}

/* ---------- everything the home screen needs, in one round trip ----------
   includeRevenue = false hides money for staff accounts. */
export async function getDashboard({ includeRevenue = true, months = 6, days = 30 } = {}) {
  const biz = await getBusiness()
  const [stats, badges, revenue, todaysBookings, recentOrders, lowStock, topServices, latestReviews, inspos] = await Promise.all([
    getStats(biz.tz),
    getBadges(),
    includeRevenue ? getRevenueByMonth(biz.tz, months) : null,
    getTodaysBookings(biz.tz),
    getRecentOrders(3),
    getLowStock(5),
    getTopServices(days),
    getLatestReviews(3),
    getInspoPreview(6),
  ])
  if (!includeRevenue) stats.revenueMonth = null
  return {
    business: { name: biz.name, currency: biz.currency, timezone: biz.tz },
    summary: { bookingsToday: stats.bookingsToday.value, ordersToPack: badges.shop, reviewsToApprove: badges.reviews },
    stats, badges, revenue, todaysBookings, recentOrders, lowStock, topServices, latestReviews, inspos,
    generatedAt: new Date().toISOString(),
  }
}