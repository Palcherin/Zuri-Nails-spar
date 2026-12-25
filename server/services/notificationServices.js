import * as Artist from '../models/Artists.js'
import * as Booking from '../models/bookingModels.js'
import { sendAdminEmail } from './Mailer.js'

const pad = (n) => String(n).padStart(2, '0')
const kes = (n) => 'KES ' + Math.round(n).toLocaleString('en-US')
const clock = (m) => { const h = Math.floor(m / 60); return `${((h + 11) % 12) + 1}:${pad(m % 60)} ${h >= 12 ? 'pm' : 'am'}` }
const dateText = (d) => new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

async function details(b) {
  const artist = (await Artist.findAll()).find((a) => a.id === b.artistId)?.name || b.artistId
  const where = b.place === 'home' ? `At the client's home: ${b.area}${b.address ? ` (${b.address})` : ''}` : 'At the studio'
  return [
    `Reference: ${b.ref}`,
    `Client: ${b.name}`,
    `Phone: ${b.phone}`,
    ...(b.email ? [`Email: ${b.email}`] : []),
    `Services: ${b.label}`,
    `When: ${dateText(b.date)}, ${clock(b.start)} to ${clock(b.start + b.dur)}`,
    `Artist: ${artist}`,
    `Where: ${where}`,
    ...(b.notes ? [`Notes: ${b.notes}`] : []),
    '',
    `Total: ${kes(b.total)}`,
    `Deposit: ${kes(b.deposit)}`,
    `Balance at the visit: ${kes(b.total - b.deposit)}`,
  ]
}

// The deposit is paid and the time is reserved.
export async function bookingConfirmed(b, payment) {
  const lines = await details(b)
  if (payment?.receipt) lines.splice(lines.indexOf('') , 0, `M-Pesa receipt: ${payment.receipt}`)
  return sendAdminEmail({
    subject: `Booking confirmed: ${b.ref}, ${b.name}, ${dateText(b.date)} ${clock(b.start)}`,
    text: ['A booking has been confirmed. The deposit is paid and the time is reserved.', '', ...lines].join('\n'),
  })
}

// The deposit arrived but someone else's paid booking already had that time.
export async function needsFollowUp(ref, payment) {
  const b = await Booking.findByRef(ref)
  if (!b) return false
  const lines = await details(b)
  return sendAdminEmail({
    subject: `ACTION NEEDED: deposit received but the time was taken (${b.ref})`,
    text: [`A deposit${payment?.receipt ? ` (M-Pesa receipt ${payment.receipt})` : ''} was received for ${b.ref}, but another confirmed booking already has that time.`, 'Please contact the client to move the booking or refund the deposit.', '', ...lines].join('\n'),
  })
}