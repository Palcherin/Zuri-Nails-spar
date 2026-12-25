import pool from '../../db/db.js'

const n = (v) => Number(v) || 0
const iso = (v) => (v ? new Date(v).toISOString() : new Date().toISOString())
const methodOf = (v) => {
  const s = String(v || '').toLowerCase()
  if (s.includes('cash')) return 'cash'
  if (s.includes('transfer') || s.includes('mpesa') || s.includes('bank')) return 'transfer'
  if (s.includes('voucher') || s.includes('gift')) return 'voucher'
  return 'card'
}

export async function loadAll() {
  const transactions = []
  const deposits = []

  const { rows: paid } = await pool.query(`
    SELECT b.id, b.customer, b.booking_date, b.paid_amount, b.paid_method, b.price, s.name AS service
      FROM bk_bookings b
      LEFT JOIN bk_services s ON s.id = b.service_id
     WHERE b.paid_amount IS NOT NULL AND b.paid_amount > 0
     ORDER BY b.booking_date DESC`)
  for (const r of paid) {
    transactions.push({
      id: `BK-${r.id}`,
      date: iso(r.booking_date),
      customer: r.customer,
      item: r.service || r.id,
      source: 'booking',
      method: methodOf(r.paid_method),
      amount: n(r.paid_amount),
      status: 'paid',
      refunded: 0,
      events: [{ at: iso(r.booking_date), text: `Paid by ${methodOf(r.paid_method)}` }],
    })
  }

  const { rows: pays } = await pool.query(`
    SELECT p.*, c.name AS customer_name
      FROM payments p
      LEFT JOIN customers c ON c.id = p.customer_id
     ORDER BY COALESCE(p.paid_at, p.created_at) DESC`)
  for (const r of pays) {
    transactions.push({
      id: `PAY-${r.id}`,
      date: iso(r.paid_at || r.created_at),
      customer: r.customer_name || 'Customer',
      item: r.description || r.source || 'Payment',
      source: r.source === 'shop' ? 'shop' : r.source === 'deposit' ? 'deposit' : 'booking',
      method: methodOf(r.method),
      amount: n(r.amount),
      status: String(r.status || 'paid').toLowerCase() === 'pending' ? 'pending' : String(r.status || '').toLowerCase() === 'failed' ? 'failed' : 'paid',
      refunded: 0,
      events: [{ at: iso(r.created_at), text: r.description || 'Payment recorded' }],
    })
  }

  const { rows: orders } = await pool.query(`
    SELECT id, order_number, customer_name, total, status, created_at
      FROM shop_orders WHERE status <> 'Cancelled' ORDER BY created_at DESC`)
  for (const r of orders) {
    transactions.push({
      id: `SHOP-${r.id}`,
      date: iso(r.created_at),
      customer: r.customer_name,
      item: `Order ${r.order_number}`,
      source: 'shop',
      method: 'card',
      amount: n(r.total),
      status: 'paid',
      refunded: 0,
      events: [{ at: iso(r.created_at), text: `Shop order ${r.status}` }],
    })
  }

  const { rows: depRows } = await pool.query(`
    SELECT d.id, d.amount, d.status, d.due_at, d.created_at, b.ref, b.contact_name, b.starts_at, b.total
      FROM deposits d
      LEFT JOIN bookings b ON b.id = d.booking_id
     ORDER BY d.created_at DESC`)
  for (const r of depRows) {
    deposits.push({
      id: `DEP-${r.id}`,
      booking: r.ref || String(r.id),
      customer: r.contact_name || 'Customer',
      service: 'Booking deposit',
      apptDate: iso(r.starts_at || r.created_at),
      dueDate: iso(r.due_at || r.created_at),
      amount: n(r.amount),
      status: ['paid', 'refunded', 'forfeited', 'requested'].includes(String(r.status)) ? r.status : 'requested',
      remindedAt: null,
    })
  }

  const { rows: bkDeps } = await pool.query(`
    SELECT b.id, b.customer, b.booking_date, b.deposit, b.deposit_paid, s.name AS service
      FROM bk_bookings b
      LEFT JOIN bk_services s ON s.id = b.service_id
     WHERE b.deposit > 0
     ORDER BY b.booking_date DESC`)
  for (const r of bkDeps) {
    deposits.push({
      id: `BKDEP-${r.id}`,
      booking: r.id,
      customer: r.customer,
      service: r.service || r.id,
      apptDate: iso(r.booking_date),
      dueDate: iso(r.booking_date),
      amount: n(r.deposit),
      status: r.deposit_paid ? 'paid' : 'requested',
      remindedAt: null,
    })
  }

  transactions.sort((a, b) => new Date(b.date) - new Date(a.date))
  return { transactions, deposits, payouts: [] }
}

export async function recordPayment(body = {}) {
  const { rows } = await pool.query(
    `INSERT INTO payments (source, description, method, amount, status, paid_at)
     VALUES ($1, $2, $3, $4, $5, CASE WHEN $5 = 'paid' THEN NOW() ELSE NULL END)
     RETURNING id`,
    [body.source || 'booking', body.item || body.description || 'Manual payment', body.method || 'cash', n(body.amount), body.status || 'paid']
  )
  return { id: `PAY-${rows[0].id}` }
}

export async function markPaid(id, method) {
  if (String(id).startsWith('PAY-')) {
    await pool.query(`UPDATE payments SET status = 'paid', method = COALESCE($2, method), paid_at = NOW() WHERE id = $1`, [Number(String(id).slice(4)), method || null])
  }
  if (String(id).startsWith('BK-')) {
    await pool.query(`UPDATE bk_bookings SET paid_amount = price, paid_method = $2, updated_at = NOW() WHERE id = $1`, [String(id).slice(3), method || 'Card'])
  }
  return true
}

export async function updateDeposit(id, patch = {}) {
  if (String(id).startsWith('DEP-')) {
    await pool.query(`UPDATE deposits SET status = $2 WHERE id = $1`, [Number(String(id).slice(4)), patch.status || 'requested'])
  }
  if (String(id).startsWith('BKDEP-')) {
    await pool.query(`UPDATE bk_bookings SET deposit_paid = $2, updated_at = NOW() WHERE id = $1`, [String(id).slice(6), patch.status === 'paid'])
  }
  return true
}
