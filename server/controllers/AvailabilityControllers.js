import { OPEN, CLOSE, SLOT_STEP } from '../config/constants.js'
import * as Service from '../models/Service.js'
import * as Artist from '../models/Artists.js'
import * as Booking from '../models/bookingModels.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { HttpError } from '../utils/httperror.js'
import { isDate } from '../utils/validators.js'
import { isFree } from '../utils/availability.js'
import { bookingTotals, candidatesFor } from '../utils/pricing.js'

// GET /api/availability?date=YYYY-MM-DD&services=a,b&artist=any|id&place=studio|home
export const getAvailability = asyncHandler(async (req, res) => {
  const { date, services = '', artist = 'any', place = 'studio' } = req.query
  const ids = [...new Set(String(services).split(',').filter(Boolean))]
  if (!isDate(date) || !ids.length) throw new HttpError(400, 'Choose a date and at least one valid service.')

  const list = await Service.findByIds(ids)
  if (!list) throw new HttpError(400, 'Choose a date and at least one valid service.')

  const [artists, booked] = await Promise.all([Artist.findAll(), Booking.blockingForDate(date)])
  const { mins, cats } = bookingTotals(list, place === 'home')
  const cands = candidatesFor(artists, cats, artist)

  const slots = []
  for (let t = OPEN; t + mins <= CLOSE; t += SLOT_STEP) {
    slots.push({ start: t, artists: cands.filter((a) => isFree(booked, a.id, date, t, mins)).map((a) => a.id) })
  }
  res.json({ minutes: mins, slots })
})