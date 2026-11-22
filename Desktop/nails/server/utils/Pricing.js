import { DEPOSIT_RATE, TRAVEL_FEE, TRAVEL_MINS } from '../config/constants.js'

export const summarise = (services) => ({
  total: services.reduce((a, s) => a + s.price, 0),
  mins: services.reduce((a, s) => a + s.min, 0),
  cats: [...new Set(services.map((s) => s.cat))],
})

// Totals for a visit. Home visits add a travel fee and block travel time in the artist's day.
export function bookingTotals(services, home) {
  const s = summarise(services)
  return { cats: s.cats, mins: s.mins + (home ? TRAVEL_MINS : 0), total: s.total + (home ? TRAVEL_FEE : 0), travelFee: home ? TRAVEL_FEE : 0 }
}

export const depositFor = (total) => Math.max(500, Math.round((total * DEPOSIT_RATE) / 50) * 50)

// Artists who can do every category in the cart (and match the requested artist, if any).
export const candidatesFor = (artists, cats, artistId = 'any') =>
  artists.filter((a) => cats.every((c) => a.cats.includes(c)) && (artistId === 'any' || a.id === artistId))