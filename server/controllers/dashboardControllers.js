import * as Dashboard from '../models/admin/dashBoardModel.js'
import { asyncHandler } from '../utils/asyncHandler.js'

/* Admin dashboard endpoints. Mounted at /api/admin/dashboard (see routes/dashboardRoutes.js).
   Money is only sent to admins: for staff accounts revenue fields are null / not allowed. */

// ?limit=5 -> a whole number between 1 and `max`, otherwise the default
const int = (value, fallback, max) => {
  const n = parseInt(value, 10)
  return Number.isFinite(n) && n >= 1 ? Math.min(n, max) : fallback
}
const isAdmin = (req) => String(req.user?.role || '').toLowerCase() === 'admin'
const fresh = (res) => res.set('Cache-Control', 'private, max-age=15') // admins see changes within seconds

// GET /api/admin/dashboard           everything the home screen needs
export const getDashboard = asyncHandler(async (req, res) => {
  const data = await Dashboard.getDashboard({
    includeRevenue: isAdmin(req),
    months: int(req.query.months, 6, 24),
    days: int(req.query.days, 30, 365),
  })
  fresh(res)
  res.json(data)
})

// GET /api/admin/dashboard/stats      the four stat cards
export const getStats = asyncHandler(async (req, res) => {
  const { tz } = await Dashboard.getBusiness()
  const stats = await Dashboard.getStats(tz)
  if (!isAdmin(req)) stats.revenueMonth = null
  fresh(res)
  res.json(stats)
})

// GET /api/admin/dashboard/badges     sidebar counts (bookings, reviews, shop, payments)
export const getBadges = asyncHandler(async (_req, res) => {
  fresh(res)
  res.json(await Dashboard.getBadges())
})
export const getSummary = asyncHandler(async (req, res) => {
  const { tz } = await Dashboard.getBusiness()
  const summary = await Dashboard.getSummary(tz)
  fresh(res)
  res.json(summary)
})

// GET /api/admin/dashboard/revenue?months=6   admin only
export const getRevenue = asyncHandler(async (req, res) => {
  if (!isAdmin(req)) return res.status(403).json({ message: 'Only an admin can see revenue.' })
  const { tz, currency } = await Dashboard.getBusiness()
  const months = await Dashboard.getRevenueByMonth(tz, int(req.query.months, 6, 24))
  fresh(res)
  res.json({ currency, months })
})

// GET /api/admin/dashboard/bookings/today
export const getTodaysBookings = asyncHandler(async (req, res) => {
  const { tz } = await Dashboard.getBusiness()
  fresh(res)
  res.json(await Dashboard.getTodaysBookings(tz, int(req.query.limit, 20, 100)))
})

// GET /api/admin/dashboard/orders/recent?limit=3
export const getRecentOrders = asyncHandler(async (req, res) => {
  fresh(res)
  res.json(await Dashboard.getRecentOrders(int(req.query.limit, 3, 20)))
})

// GET /api/admin/dashboard/low-stock?limit=5
export const getLowStock = asyncHandler(async (req, res) => {
  fresh(res)
  res.json(await Dashboard.getLowStock(int(req.query.limit, 5, 50)))
})

// GET /api/admin/dashboard/top-services?days=30
export const getTopServices = asyncHandler(async (req, res) => {
  fresh(res)
  res.json(await Dashboard.getTopServices(int(req.query.days, 30, 365)))
})

// GET /api/admin/dashboard/reviews/latest?limit=3
export const getLatestReviews = asyncHandler(async (req, res) => {
  fresh(res)
  res.json(await Dashboard.getLatestReviews(int(req.query.limit, 3, 20)))
})

// GET /api/admin/dashboard/inspos?limit=6
export const getInspoPreview = asyncHandler(async (req, res) => {
  fresh(res)
  res.json(await Dashboard.getInspoPreview(int(req.query.limit, 6, 24)))
})