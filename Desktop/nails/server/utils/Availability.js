import { OPEN, CLOSE, LEAD } from '../config/constants.js'

const pad = (n) => String(n).padStart(2, '0')
export const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export function isOpenDay(date) {
  const d = new Date(`${date}T00:00:00`)
  return !isNaN(d) && d.getDay() !== 0 // closed Sundays
}

// bookings: array of { artistId, date, start, dur }
export function isFree(bookings, artistId, date, start, dur, now = new Date()) {
  if (!isOpenDay(date) || start < OPEN || start + dur > CLOSE) return false
  if (date < keyOf(now)) return false
  if (date === keyOf(now) && start < now.getHours() * 60 + now.getMinutes() + LEAD) return false
  return !bookings.some((b) => b.artistId === artistId && b.date === date && start < b.start + b.dur && b.start < start + dur)
}