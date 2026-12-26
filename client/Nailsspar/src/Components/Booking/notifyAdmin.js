// Emails the admin when a booking is confirmed (the client's deposit is paid).
// Put this file next to BookingFlow.jsx.
//
// Sending real email from a browser needs a mail service, because a browser cannot talk to a mail
// server directly. EmailJS (emailjs.com) is the simplest: create a free account, add an email service
// (for example Gmail), then create a template that uses these variables:
//   To email: {{to_email}}    Subject: {{subject}}    Body: {{message}}
// Paste the three ids below. Until you do, the email is only simulated and printed in the console.
//
// For the live site, prefer the server version (server/integrations/email.js), which sends the email
// from the backend as soon as the M-Pesa payment is confirmed and cannot be abused by visitors.

export const ADMIN_EMAIL = 'citysportskenya@gmail.com' // the inbox that should receive the alert

const EMAILJS = { serviceId: '', templateId: '', publicKey: '' }

const kes = (n) => 'KES ' + Math.round(n).toLocaleString('en-US')
const pad = (n) => String(n).padStart(2, '0')
const clock = (m) => { const h = Math.floor(m / 60); return `${((h + 11) % 12) + 1}:${pad(m % 60)} ${h >= 12 ? 'pm' : 'am'}` }
const dateText = (d) => new Date(d + 'T00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

export function bookingEmail(b) {
  const where = b.place === 'home' ? `At the client's home: ${b.area}${b.landmark ? ` (${b.landmark})` : ''}` : 'At the studio'
  const text = [
    'A booking has been confirmed. The deposit is paid and the time is reserved.',
    '',
    `Reference: ${b.ref}`,
    `Client: ${b.name}`,
    `Phone: ${b.phone}`,
    `Services: ${b.label}`,
    ...(b.look ? [`Look to bring: ${b.look}`] : []),
    `When: ${dateText(b.date)}, ${clock(b.start)} to ${clock(b.start + b.mins)}`,
    `Artist: ${b.an}`,
    `Where: ${where}`,
    '',
    `Total: ${kes(b.total)}`,
    `Deposit paid: ${kes(b.deposit)}${b.receipt ? ` (receipt ${b.receipt})` : ''}`,
    `Balance at the visit: ${kes(b.total - b.deposit)}`,
  ].join('\n')
  return { subject: `Booking confirmed: ${b.ref}, ${b.name}, ${dateText(b.date)} ${clock(b.start)}`, text }
}

// Resolves to { sent: true }, { sent: false, demo: true } (nothing configured) or { sent: false, error }.
// It never throws, so a failed email can never break the booking.
export async function notifyAdmin(b) {
  const { subject, text } = bookingEmail(b)
  try {
    if (EMAILJS.serviceId && EMAILJS.templateId && EMAILJS.publicKey) {
      const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service_id: EMAILJS.serviceId,
          template_id: EMAILJS.templateId,
          user_id: EMAILJS.publicKey,
          template_params: { to_email: ADMIN_EMAIL, subject, message: text, ref: b.ref, client_name: b.name, client_phone: b.phone },
        }),
      })
      if (!res.ok) throw new Error(await res.text())
      return { sent: true }
    }
    console.info(`[demo] Admin email simulated, no email service set up.\nTo: ${ADMIN_EMAIL}\nSubject: ${subject}\n\n${text}`)
    return { sent: false, demo: true }
  } catch (err) {
    console.error('Could not email the admin:', err)
    return { sent: false, error: String(err.message || err) }
  }
}
