import { CATEGORIES, TRAVEL_FEE, TRAVEL_MINS, HOLD_MINUTES, DEPOSIT_RATE } from '../config/constants.js'
import * as Service from '../models/Service.js'
import * as Artist from '../models/Artist.js'
import * as Look from '../models/Look.js'
import { asyncHandler } from '../utils/asyncHandler.js'

// GET /api/catalog
export const getCatalog = asyncHandler(async (_req, res) => {
  const [services, artists, looks] = await Promise.all([Service.findAll(), Artist.findAll(), Look.findAll()])
  res.json({
    categories: CATEGORIES, services, artists, looks,
    settings: { travelFee: TRAVEL_FEE, travelMins: TRAVEL_MINS, holdMinutes: HOLD_MINUTES, depositRate: DEPOSIT_RATE },
  })
})