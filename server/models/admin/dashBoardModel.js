import pool from '../../db/db.js'

/* Data for the admin dashboard home (AdminDashboard.jsx): stat cards, revenue chart,
   today's bookings, recent orders, low stock, top services, latest reviews, inspo preview
   and the sidebar badges.

   Live salon data lives in two booking stores (bk_bookings for the admin diary, bookings for
   the website), shop_* tables, reviews, inspo_photos, payments and deposits.
   "Today" and "this month" are worked out in Africa/Nairobi. Money is returned as KES numbers. */

const TZ = 'Africa/Nairobi'
const q = (sql, params = []) => pool.query(sql, params).then((r) => r.rows)

const pct = (cur, prev) => (prev > 0 ? Math.round(((cur - prev) / prev) * 1000) / 10 : cur === 0 ? 0 : null)

const BOOKING_LABEL = {
  completed: 'Done', confirmed: 'Confirmed', pending: 'Pending',
  'no-show': 'No-show', no_show: 'No-show', cancelled: 'Cancelled',
}
const ORDER_LABEL = {
  Pending: 'Pending', Packed: 'Packed', Shipped: 'Shipped', Delivered: 'Delivered', Cancelled: 'Cancelled',
}

const statusKey = (s) => String(s || '').toLowerCase().replace('_', '-')

export async function getBusiness() {
  const [row] = await q(`SELECT name, timezone AS tz FROM business_profile WHERE id = 1`)
  return { name: row?.name || 'Lumière Nail Spa', currency: 'KES', tz: row?.tz || TZ, lowStockThreshold: 5 }
}

export async function getStats(tz = TZ) {
  const [r] = await q(`
    WITH d AS (
      SELECT (now() AT TIME ZONE $1)::date AS today,
             date_trunc('month', now() AT TIME ZONE $1)::date AS m_start
    ), w AS (
      SELECT today, m_start,
             (m_start - interval '1 month')::date AS pm_start,
             LEAST((m_start - interval '1 month')::date + (today - m_start) + 1, m_start) AS pm_end
      FROM d
    )
    SELECT
      (
        (SELECT count(*) FROM bk_bookings b, w
          WHERE LOWER(b.status) IN ('pending','confirmed','completed') AND b.booking_date = w.today)
        + (SELECT count(*) FROM bookings b, w
          WHERE b.status IN ('pending','confirmed','completed') AND (b.starts_at AT TIME ZONE $1)::date = w.today)
      )::int AS bookings_today,
      (
        (SELECT count(*) FROM bk_bookings b, w
          WHERE LOWER(b.status) IN ('pending','confirmed','completed') AND b.booking_date = w.today - 7)
        + (SELECT count(*) FROM bookings b, w
          WHERE b.status IN ('pending','confirmed','completed') AND (b.starts_at AT TIME ZONE $1)::date = w.today - 7)
      )::int AS bookings_prev,
      (
        COALESCE((SELECT sum(b.paid_amount) FROM bk_bookings b, w
          WHERE b.paid_amount > 0 AND b.booking_date >= w.m_start AND b.booking_date < w.today + 1), 0)
        + COALESCE((SELECT sum(p.amount) FROM payments p, w
          WHERE p.status = 'paid'
            AND (COALESCE(p.paid_at, p.created_at) AT TIME ZONE $1)::date >= w.m_start
            AND (COALESCE(p.paid_at, p.created_at) AT TIME ZONE $1)::date < w.today + 1), 0)
        + COALESCE((SELECT sum(o.total) FROM shop_orders o, w
          WHERE o.status <> 'Cancelled'
            AND (o.created_at AT TIME ZONE $1)::date >= w.m_start
            AND (o.created_at AT TIME ZONE $1)::date < w.today + 1), 0)
      )::float8 AS revenue_month,
      (
        COALESCE((SELECT sum(b.paid_amount) FROM bk_bookings b, w
          WHERE b.paid_amount > 0 AND b.booking_date >= w.pm_start AND b.booking_date < w.pm_end), 0)
        + COALESCE((SELECT sum(p.amount) FROM payments p, w
          WHERE p.status = 'paid'
            AND (COALESCE(p.paid_at, p.created_at) AT TIME ZONE $1)::date >= w.pm_start
            AND (COALESCE(p.paid_at, p.created_at) AT TIME ZONE $1)::date < w.pm_end), 0)
        + COALESCE((SELECT sum(o.total) FROM shop_orders o, w
          WHERE o.status <> 'Cancelled'
            AND (o.created_at AT TIME ZONE $1)::date >= w.pm_start
            AND (o.created_at AT TIME ZONE $1)::date < w.pm_end), 0)
      )::float8 AS revenue_prev,
      (SELECT count(*) FROM shop_orders o, w
        WHERE o.status <> 'Cancelled'
          AND (o.created_at AT TIME ZONE $1)::date >= w.m_start
          AND (o.created_at AT TIME ZONE $1)::date < w.today + 1)::int AS orders_month,
      (SELECT count(*) FROM shop_orders o, w
        WHERE o.status <> 'Cancelled'
          AND (o.created_at AT TIME ZONE $1)::date >= w.pm_start
          AND (o.created_at AT TIME ZONE $1)::date < w.pm_end)::int AS orders_prev,
      (SELECT count(*) FROM customers c, w
        WHERE (c.created_at AT TIME ZONE $1)::date >= w.m_start
          AND (c.created_at AT TIME ZONE $1)::date < w.today + 1)::int AS customers_month,
      (SELECT count(*) FROM customers c, w
        WHERE (c.created_at AT TIME ZONE $1)::date >= w.pm_start
          AND (c.created_at AT TIME ZONE $1)::date < w.pm_end)::int AS customers_prev`, [tz])

  return {
    bookingsToday: { value: r.bookings_today, previous: r.bookings_prev, delta: pct(r.bookings_today, r.bookings_prev) },
    revenueMonth: { value: r.revenue_month, previous: r.revenue_prev, delta: pct(r.revenue_month, r.revenue_prev) },
    shopOrders: { value: r.orders_month, previous: r.orders_prev, delta: pct(r.orders_month, r.orders_prev) },
    newCustomers: { value: r.customers_month, previous: r.customers_prev, delta: pct(r.customers_month, r.customers_prev) },
  }
}

export async function getBadges() {
  const [r] = await q(`
    SELECT
      (
        (SELECT count(*) FROM bk_bookings WHERE LOWER(status) = 'pending')
        + (SELECT count(*) FROM bookings WHERE status = 'pending' AND (hold_until IS NULL OR hold_until > now()))
      )::int AS bookings,
      (SELECT count(*) FROM reviews WHERE status IN ('pending', 'flagged'))::int AS reviews,
      (SELECT count(*) FROM shop_orders WHERE status = 'Pending')::int AS shop,
      (
        (SELECT count(*) FROM deposits WHERE status = 'requested')
        + (SELECT count(*) FROM bk_bookings
            WHERE deposit > 0 AND deposit_paid IS NOT TRUE AND LOWER(status) NOT IN ('cancelled', 'no-show'))
      )::int AS payments`)
  return r
}

export async function getSummary(tz = TZ) {
  const [stats, badges] = await Promise.all([getStats(tz), getBadges()])
  return {
    bookingsToday: stats.bookingsToday.value,
    ordersToPack: badges.shop,
    reviewsToApprove: badges.reviews,
  }
}

export async function getRevenueByMonth(tz = TZ, months = 6) {
  return q(`
    WITH m AS (
      SELECT generate_series(date_trunc('month', now() AT TIME ZONE $1) - (($2::int - 1) * interval '1 month'),
                             date_trunc('month', now() AT TIME ZONE $1), interval '1 month')::date AS month
    )
    SELECT to_char(m.month, 'YYYY-MM') AS month, to_char(m.month, 'Mon') AS label,
           (
             COALESCE((SELECT sum(b.paid_amount) FROM bk_bookings b
               WHERE b.paid_amount > 0 AND date_trunc('month', b.booking_date)::date = m.month), 0)
             + COALESCE((SELECT sum(p.amount) FROM payments p
               WHERE p.status = 'paid'
                 AND date_trunc('month', COALESCE(p.paid_at, p.created_at) AT TIME ZONE $1)::date = m.month), 0)
           )::float8 AS services,
           COALESCE((SELECT sum(o.total) FROM shop_orders o
             WHERE o.status <> 'Cancelled'
               AND date_trunc('month', o.created_at AT TIME ZONE $1)::date = m.month), 0)::float8 AS shop
      FROM m
     ORDER BY m.month`, [tz, months])
}

export async function getTodaysBookings(tz = TZ, limit = 20) {
  const rows = await q(`
    SELECT * FROM (
      SELECT b.id::text AS id, b.id::text AS ref, to_char(b.start_time, 'HH24:MI') AS time,
             b.customer, b.mins AS "durationMinutes", LOWER(b.status) AS status, NULL::text AS place,
             COALESCE(a.name, b.artist_id) AS staff, COALESCE(s.name, b.service_id, '') AS service,
             NULLIF(b.allergy, '') AS note
        FROM bk_bookings b
        LEFT JOIN bk_services s ON s.id = b.service_id
        LEFT JOIN bk_artists a ON a.id = b.artist_id
       WHERE b.booking_date = (now() AT TIME ZONE $1)::date
         AND LOWER(b.status) IN ('pending', 'confirmed', 'completed', 'no-show')
      UNION ALL
      SELECT b.id::text, b.ref, to_char(b.starts_at AT TIME ZONE $1, 'HH24:MI'),
             b.contact_name, b.duration_minutes, b.status, b.place,
             st.name,
             COALESCE((SELECT string_agg(bs.name, ', ' ORDER BY bs.id) FROM booking_services bs WHERE bs.booking_id = b.id), ''),
             NULL
        FROM bookings b
        LEFT JOIN staff st ON st.id = b.staff_id
       WHERE (b.starts_at AT TIME ZONE $1)::date = (now() AT TIME ZONE $1)::date
         AND b.status IN ('pending', 'confirmed', 'completed', 'no_show')
    ) x
    ORDER BY time
    LIMIT $2`, [tz, limit])
  return rows.map((b) => ({
    ...b,
    statusLabel: BOOKING_LABEL[statusKey(b.status)] || b.status,
    highlight: Boolean(b.note),
  }))
}

export async function getRecentOrders(limit = 3) {
  const rows = await q(`
    SELECT o.id, o.order_number AS number, o.status, o.created_at AS "placedAt", o.total::float8 AS total,
           COALESCE(NULLIF(o.customer_name, ''), 'Guest') AS customer,
           COALESCE((SELECT sum(i.quantity) FROM shop_order_items i WHERE i.order_id = o.id), 0)::int AS items
      FROM shop_orders o
     ORDER BY o.created_at DESC, o.id DESC
     LIMIT $1`, [limit])
  return rows.map((o) => ({ ...o, statusLabel: ORDER_LABEL[o.status] || o.status }))
}

export function getLowStock(limit = 5) {
  return q(`
    SELECT p.id, p.name, p.sku,
           CASE WHEN EXISTS (SELECT 1 FROM shop_variants v WHERE v.product_id = p.id)
                THEN (SELECT COALESCE(SUM(v.stock), 0) FROM shop_variants v WHERE v.product_id = p.id)
                ELSE p.stock END AS "left",
           p.reorder_at AS "reorderAt", p.supplier
      FROM shop_products p
     WHERE p.status = 'Active'
       AND CASE WHEN EXISTS (SELECT 1 FROM shop_variants v WHERE v.product_id = p.id)
                THEN (SELECT COALESCE(SUM(v.stock), 0) FROM shop_variants v WHERE v.product_id = p.id)
                ELSE p.stock END <= p.reorder_at
     ORDER BY "left", p.name
     LIMIT $1`, [limit])
}

export async function getTopServices(days = 30, top = 3) {
  const rows = await q(`
    SELECT name, count(*)::int AS count FROM (
      SELECT COALESCE(s.name, b.service_id, 'Service') AS name
        FROM bk_bookings b
        LEFT JOIN bk_services s ON s.id = b.service_id
       WHERE LOWER(b.status) IN ('completed', 'confirmed')
         AND b.booking_date >= ((now() AT TIME ZONE '${TZ}')::date - $1::int)
      UNION ALL
      SELECT COALESCE(bs.name, 'Booking') AS name
        FROM bookings b
        LEFT JOIN booking_services bs ON bs.booking_id = b.id
       WHERE b.status IN ('completed', 'confirmed')
         AND b.starts_at >= now() - ($1::int * interval '1 day')
    ) x
    GROUP BY name
    ORDER BY count DESC, name`, [days])
  const total = rows.reduce((s, r) => s + r.count, 0)
  const items = rows.slice(0, top).map((r) => ({ ...r, share: total ? Math.round((r.count / total) * 1000) / 10 : 0 }))
  const other = total - items.reduce((s, r) => s + r.count, 0)
  if (other > 0) items.push({ name: 'Other', count: other, share: Math.round((other / total) * 1000) / 10 })
  return { days, total, items }
}

export function getLatestReviews(limit = 3) {
  return q(`
    SELECT id, name, rating, comment AS text, status, created_at AS "submittedAt", images
      FROM reviews
     WHERE status IN ('pending', 'published', 'flagged')
     ORDER BY created_at DESC
     LIMIT $1`, [limit])
}

export function getInspoPreview(limit = 6) {
  return q(`
    SELECT id, title, image, status
      FROM inspo_photos
     ORDER BY (status = 'Published') DESC, featured DESC, sort_order, id DESC
     LIMIT $1`, [limit])
}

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
