import pool from '../../db/db.js'

const isoDate = (v) => {
  if (!v) return ''
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v)) return v.slice(0, 10)
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Nairobi' }).format(new Date(v))
}

const statusOf = (s) => {
  const v = String(s || '').toLowerCase()
  if (v.includes('cancel')) return 'cancelled'
  if (v.includes('no-show') || v.includes('noshow')) return 'no-show'
  if (v.includes('complete') || v.includes('deliver')) return 'completed'
  return 'completed'
}

export async function records() {
  const out = []

  const { rows: bk } = await pool.query(`
    SELECT b.booking_date, b.start_time, b.price, b.status, b.customer, b.artist_id, s.name AS service, a.name AS artist
      FROM bk_bookings b
      LEFT JOIN bk_services s ON s.id = b.service_id
      LEFT JOIN bk_artists a ON a.id = b.artist_id`)
  for (const r of bk) {
    const date = isoDate(r.booking_date)
    const hour = Number(String(r.start_time || '10:00').slice(0, 2))
    out.push({
      date: `${date}T${String(r.start_time || '10:00').slice(0, 5)}`,
      amount: ['cancelled', 'no-show'].includes(statusOf(r.status)) ? 0 : Number(r.price) || 0,
      kind: 'service',
      item: r.service || 'Service',
      customer: r.customer || '',
      staff: r.artist || r.artist_id || '',
      status: statusOf(r.status),
      hour,
    })
  }

  const { rows: web } = await pool.query(`
    SELECT b.starts_at, b.total, b.status, b.contact_name, st.name AS staff,
           (SELECT string_agg(bs.name, ', ') FROM booking_services bs WHERE bs.booking_id = b.id) AS items
      FROM bookings b
      LEFT JOIN staff st ON st.id = b.staff_id`)
  for (const r of web) {
    const d = new Date(r.starts_at)
    out.push({
      date: `${isoDate(r.starts_at)}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`,
      amount: ['cancelled', 'no-show'].includes(statusOf(r.status)) ? 0 : Number(r.total) || 0,
      kind: 'service',
      item: r.items || 'Booking',
      customer: r.contact_name || '',
      staff: r.staff || '',
      status: statusOf(r.status),
      hour: d.getHours(),
    })
  }

  const { rows: shop } = await pool.query(`
    SELECT o.created_at, o.total, o.status, o.customer_name,
           (SELECT string_agg(i.name, ', ') FROM shop_order_items i WHERE i.order_id = o.id) AS items
      FROM shop_orders o`)
  for (const r of shop) {
    const d = new Date(r.created_at)
    out.push({
      date: `${isoDate(r.created_at)}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`,
      amount: String(r.status) === 'Cancelled' ? 0 : Number(r.total) || 0,
      kind: 'shop',
      item: r.items || 'Shop order',
      customer: r.customer_name || '',
      staff: '',
      status: String(r.status) === 'Cancelled' ? 'cancelled' : 'completed',
      hour: d.getHours(),
    })
  }

  return out
}
