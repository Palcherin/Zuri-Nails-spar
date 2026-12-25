import { CATEGORIES, TRAVEL_FEE, TRAVEL_MINS, HOLD_MINUTES, DEPOSIT_RATE } from '../config/Constants.js'
import { getServices, getArtists, getLooks } from '../models/catalogModels.js'
import { asyncHandler } from '../utils/asyncHandler.js'

// GET /api/catalog
export const getCatalog = asyncHandler(async (_req, res) => {
  const [services, artists, looks] = await Promise.all([getServices(), getArtists(), getLooks()])
  res.set('Cache-Control', 'public, max-age=60') // the catalogue rarely changes
  res.json({
    categories: CATEGORIES, services, artists, looks,
    settings: { travelFee: TRAVEL_FEE, travelMins: TRAVEL_MINS, holdMinutes: HOLD_MINUTES, depositRate: DEPOSIT_RATE },
  })
})