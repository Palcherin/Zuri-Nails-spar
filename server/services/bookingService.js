import crypto from 'node:crypto'
import { withTransaction } from '../config/db.js'
import { HOLD_MINUTES } from '../config/constants.js'
import * as Service from '../models/Service.js'
import * as Artist from '../models/Artists.js'
import * as Booking from '../models/bookingModels.js'
import * as Payment from '../models/payments.js'
import * as mpesa from '../integrations/mpesa.js'
import * as notifications from './notificationServices.js'
import { HttpError } from '../utils/httperror.js'
import { normalisePhone } from '../utils/validators.js'
import { isRealDate } from "../config/catalog.js"
import { isFree, isOpenDay } from '../utils/availability.js'
import { bookingTotals, candidatesFor, depositFor } from '../utils/pricing.js'

const PG_UNIQUE = '23505'
const PG_EXCLUSION = '23P01'
const newRef = () => 'ZNS-' + crypto.randomBytes(3).toString('hex').toUpperCase()

// One lock per day so two people cannot grab the same time at the same instant.
const lockDay = (db, date) => db.query('SELECT pg_advisory_xact_lock(hashtext($1))', [date])
const slotTaken = (msg = 'That time was just taken. Please pick another.') => new HttpError(409, msg, undefined, 'SLOT_TAKEN')

/* ────────────────────────────────────────────────
   Helpers needed by waitlistControllers
──────────────────────────────────────────────── */

/**
 * Returns a clean YYYY-MM-DD string from a Date object or date string.
 */
export function dateOf(value) {
  if (!value) return null
  if (typeof value === 'string' && isRealDate(value)) return value
  const d = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(d.getTime())) return null
  return d.toISOString().slice(0, 10) // YYYY-MM-DD
}

/**
 * Formats a waitlist entry for the API response.
 */
export function serializeWait(entry) {
  if (!entry) return null
  return {
    id: entry.id,
    name: entry.name,
    phone: entry.phone ? '+' + entry.phone : null,
    email: entry.email || null,
    preferredDate: entry.preferredDate || null,
    preferredTime: entry.preferredTime || null,
    serviceIds: entry.serviceIds || [],
    notes: entry.notes || null,
    status: entry.status || 'waiting',
    createdAt: entry.createdAt,
    updatedAt: entry.updatedAt,
  }
}

// Re-export so other files can import HttpError from this service if they want
export { HttpError }

/* ────────────────────────────────────────────────
   Public view of a booking
──────────────────────────────────────────────── */
function toPublic(b, artists, payment) {
  return {
    ref: b.ref,
    status: b.status,
    paymentStatus: b.paymentStatus,
    artist: artists.find((a) => a.id === b.artistId)?.name,
    artistId: b.artistId,
    date: b.date,
    start: b.start,
    dur: b.dur,
    place: b.place,
    area: b.area,
    serviceIds: b.serviceIds,
    label: b.label,
    total: b.total,
    deposit: b.deposit,
    holdExpiresAt: b.holdExpiresAt,
    name: b.name.split(' ')[0],
    lastPayment: payment ? { status: payment.status, message: payment.message } : null,
  }
}

/* ────────────────────────────────────────────────
   Step 1: Create pending booking + hold
──────────────────────────────────────────────── */
export async function createPending(b) {
  const ids = [...new Set(Array.isArray(b.serviceIds) ? b.serviceIds.map(String) : [])]
  const list = ids.length ? await Service.findByIds(ids) : null
  if (!list) throw new HttpError(400, 'Choose at least one valid service.')
  const home = b.place === 'home'
  const t = bookingTotals(list, home)

  const fields = {}
  const name = String(b.name || '').trim()
  const phone = normalisePhone(b.phone)
  const area = String(b.area || '').trim()

  if (name.length < 2) fields.name = 'Enter your full name.'
  if (!phone) fields.phone = 'Enter a Kenyan number such as 0712 345 678.'
  if (home && area.length < 2) fields.area = 'Tell us your area so we can plan the trip.'
  if (t.cats.includes('lashes') && !b.allergyAck) fields.allergy = 'Tick the box to continue.'
  if (!isRealDate(b.date) || !isOpenDay(b.date) || !Number.isInteger(b.start)) {
    fields.when = 'Choose a valid day and time.'
  }
  if (Object.keys(fields).length) throw new HttpError(400, 'Please check your details.', fields)

  const artists = await Artist.findAll()
  const data = {
    date: b.date,
    start: b.start,
    dur: t.mins,
    name,
    phone,
    email: String(b.email || '').trim().slice(0, 120),
    notes: String(b.notes || '').slice(0, 500),
    label: list.map((s) => s.name).join(' + '),
    serviceIds: list.map((s) => s.id),
    lookId: b.lookId || null,
    place: home ? 'home' : 'studio',
    area: home ? area : null,
    address: home ? String(b.address || '').trim().slice(0, 200) : null,
    total: t.total,
    deposit: depositFor(t.total),
  }

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const booking = await withTransaction(async (db) => {
        await lockDay(db, b.date)
        const booked = await Booking.blockingForDate(b.date, db)
        const artist = candidatesFor(artists, t.cats, b.artistId || 'any')
          .find((a) => isFree(booked, a.id, b.date, b.start, t.mins))
        if (!artist) throw slotTaken()
        return Booking.insertPending({ ...data, ref: newRef(), artistId: artist.id }, HOLD_MINUTES, db)
      })
      return toPublic(booking, artists)
    } catch (err) {
      if (err.code !== PG_UNIQUE) throw err // random ref collision → retry
    }
  }
  throw new HttpError(500, 'Could not save the booking. Please try again.')
}

/* ────────────────────────────────────────────────
   Step 2: Start M-Pesa payment
──────────────────────────────────────────────── */
export async function startPayment(ref, phoneInput) {
  const phone = normalisePhone(phoneInput)
  const booking = await withTransaction(async (db) => {
    const bk = await Booking.findByRef(ref, db, true)
    if (!bk || !phone || bk.phone !== phone) throw new HttpError(404, 'Booking not found.')
    if (bk.status === 'confirmed' || bk.status === 'completed') {
      throw new HttpError(409, 'This booking is already paid and reserved.', undefined, 'ALREADY_PAID')
    }
    if (bk.status !== 'pending') {
      throw new HttpError(409, 'This booking was cancelled. Please make a new one.')
    }
    await lockDay(db, bk.date)
    const others = (await Booking.blockingForDate(bk.date, db)).filter((x) => x.ref !== ref)
    if (!isFree(others, bk.artistId, bk.date, bk.start, bk.dur)) {
      throw slotTaken('That time is no longer available. Please pick a new time.')
    }
    return Booking.extendHold(ref, HOLD_MINUTES, db)
  })

  let sent
  try {
    sent = await mpesa.stkPush({ phone, amount: booking.deposit, ref })
  } catch (err) {
    console.error('STK push failed:', err.message)
    throw new HttpError(502, 'We could not send the M-Pesa request. Please try again in a moment.')
  }

  await Payment.create({
    ref,
    checkoutRequestId: sent.checkoutRequestId,
    merchantRequestId: sent.merchantRequestId,
    amount: booking.deposit,
    phone,
  })

  return { simulated: sent.simulated, holdExpiresAt: booking.holdExpiresAt }
}

/* ────────────────────────────────────────────────
   Step 3: Complete payment (M-Pesa callback)
──────────────────────────────────────────────── */
export async function completePayment(checkoutRequestId, { success, receipt, amount, message }) {
  const pay = await Payment.findByCheckoutId(checkoutRequestId)
  if (!pay || pay.status !== 'initiated') return // unknown or already handled

  if (success && amount != null && Number(amount) !== pay.amount) {
    success = false
    message = 'Amount did not match the deposit'
  }

  const done = await Payment.finish(pay.id, success ? 'success' : 'failed', receipt, message)
  if (!done || !success) return

  try {
    const confirmed = await withTransaction(async (db) => {
      const bk = await Booking.findByRef(pay.ref, db)
      if (bk) await lockDay(db, bk.date)
      return Booking.confirm(pay.ref, db)
    })
    if (confirmed) {
      notifications.bookingConfirmed(confirmed, done).catch((e) =>
        console.error('Admin email failed:', e.message)
      )
    }
  } catch (err) {
    if (err.code !== PG_EXCLUSION) throw err
    // Paid, but the slot was taken by someone else
    await Booking.markPaid(pay.ref)
    console.error(`Deposit received for ${pay.ref} but its time was taken. Needs follow-up.`)
    notifications.needsFollowUp(pay.ref, done).catch((e) =>
      console.error('Admin email failed:', e.message)
    )
  }
}

/* ────────────────────────────────────────────────
   Lookup booking (client polling)
──────────────────────────────────────────────── */
export async function lookup(ref, phoneInput) {
  const phone = normalisePhone(phoneInput)
  const bk = await Booking.findByRef(String(ref))
  if (!bk || !phone || bk.phone !== phone) throw new HttpError(404, 'Booking not found.')
  const [artists, payment] = await Promise.all([
    Artist.findAll(),
    Payment.latestForBooking(bk.ref),
  ])
  return toPublic(bk, artists, payment)
}

/* ────────────────────────────────────────────────
   Simulate payment (test mode only)
──────────────────────────────────────────────── */
export async function simulatePayment(ref, phoneInput, outcome) {
  const phone = normalisePhone(phoneInput)
  const bk = await Booking.findByRef(String(ref))
  if (!bk || !phone || bk.phone !== phone) throw new HttpError(404, 'Booking not found.')
  const pay = await Payment.latestForBooking(bk.ref)
  if (!pay || pay.status !== 'initiated') throw new HttpError(409, 'There is no payment waiting.')

  const ok = outcome === 'success'
  await completePayment(pay.checkoutRequestId, {
    success: ok,
    receipt: ok ? 'SIM' + crypto.randomBytes(4).toString('hex').toUpperCase() : null,
    amount: pay.amount,
    message: ok ? 'Simulated payment' : 'The request was cancelled',
  })
}