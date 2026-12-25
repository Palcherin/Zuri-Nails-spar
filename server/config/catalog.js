// The server's copy of the booking rules. Prices, durations and deposits are always worked out here,
// never trusted from the browser. Keep this in sync with the lists at the top of BookingFlow.jsx.

export const HOLD_MIN = 15       // an unpaid booking keeps its time this long
export const TRAVEL_FEE = 500    // KES added to home visits
export const TRAVEL_MINS = 30    // travel time blocked for home visits
export const RATE = 0.3          // deposit share of the total
export const OPEN = 540          // 9:00 am
export const CLOSE = 1080        // 6:00 pm
export const LEAD_MINS = 60      // same-day bookings must start at least this far ahead
export const MAX_DAYS_AHEAD = 30

export const SERVICES = [
  { id: 'gmani', cat: 'nails', name: 'Gel manicure', min: 45, price: 1500 },
  { id: 'gpedi', cat: 'nails', name: 'Gel pedicure', min: 60, price: 2500 },
  { id: 'build', cat: 'nails', name: 'Builder gel extensions', min: 90, price: 3000 },
  { id: 'acryl', cat: 'nails', name: 'Acrylic full set', min: 105, price: 3500 },
  { id: 'art', cat: 'nails', name: 'Nail art, per set', min: 30, price: 800 },
  { id: 'lclass', cat: 'lashes', name: 'Classic lash set', min: 90, price: 3500 },
  { id: 'lhyb', cat: 'lashes', name: 'Hybrid lash set', min: 105, price: 4500 },
  { id: 'llift', cat: 'lashes', name: 'Lash lift and tint', min: 60, price: 3000 },
  { id: 'msoft', cat: 'makeup', name: 'Soft glam makeup', min: 60, price: 3500 },
  { id: 'mbride', cat: 'makeup', name: 'Bridal day makeup', min: 120, price: 12000 },
  { id: 'bshape', cat: 'brows', name: 'Brow shape and tint', min: 30, price: 1500 },
]

export const ARTISTS = [
  { id: 'amani', name: 'Amani', role: 'Senior nail artist', cats: ['nails'] },
  { id: 'njeri', name: 'Njeri', role: 'Nail and brow artist', cats: ['nails', 'brows'] },
  { id: 'wanjiru', name: 'Wanjiru', role: 'Lash and brow artist', cats: ['lashes', 'brows'] },
  { id: 'faith', name: 'Faith', role: 'Makeup and lash artist', cats: ['makeup', 'lashes'] },
]

export const depositFor = (total) => Math.max(500, Math.round((total * RATE) / 50) * 50)

/* ---------- Kenya time (UTC+3, no daylight saving) ---------- */
export const kenyaNow = () => {
  const d = new Date(Date.now() + 3 * 3600 * 1000)
  return { date: d.toISOString().slice(0, 10), minutes: d.getUTCHours() * 60 + d.getUTCMinutes() }
}
export const addDays = (key, n) => {
  const d = new Date(key + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
export const isRealDate = (key) =>
  /^\d{4}-\d{2}-\d{2}$/.test(key) && new Date(key + 'T00:00:00Z').toISOString().slice(0, 10) === key
export const weekday = (key) => new Date(key + 'T00:00:00Z').getUTCDay()

/* ---------- formatting (used in emails) ---------- */
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const pad = (n) => String(n).padStart(2, '0')
export const kes = (n) => 'KES ' + Math.round(n).toLocaleString('en-US')
export const clock = (m) => {
  const h = Math.floor(m / 60)
  return `${((h + 11) % 12) + 1}:${pad(m % 60)} ${h >= 12 ? 'pm' : 'am'}`
}
export const dayLabel = (key) => {
  const d = new Date(key + 'T00:00:00Z')
  return `${WD[d.getUTCDay()]} ${d.getUTCDate()} ${MO[d.getUTCMonth()]}`
}
export default {
  HOLD_MIN, TRAVEL_FEE, TRAVEL_MINS, RATE, OPEN, CLOSE, LEAD_MINS, MAX_DAYS_AHEAD,
  SERVICES, ARTISTS,
  depositFor, kenyaNow, addDays, isRealDate, weekday,
  kes, clock, dayLabel,
}