import { Router } from 'express'
import * as c from '../controllers/dashboardControllers.js'
import { protect } from '../middlewares/Auth.js'

/* OPTIONAL. A second dashboard API: GET /api/admin/dashboard returns the whole home screen in one call.
   It does not replace your dashBoardRoutes.js (different file name and different URLs).
   Mount:  router.use('/admin/dashboard', adminDashboardRoutes)
   Admin and staff may open it; money is hidden from staff (revenue is admin only). */
const router = Router()
const staffOrAdmin = (req, res, next) =>
  ['admin', 'staff'].includes(String(req.user?.role || '').toLowerCase()) ? next() : res.status(403).json({ message: 'You do not have access to this.' })
router.use(protect, staffOrAdmin)

router.get('/', c.getDashboard)
router.get('/stats', c.getStats)
router.get('/badges', c.getBadges)
router.get('/bookings/today', c.getTodaysBookings)
router.get('/orders/recent', c.getRecentOrders)
router.get('/low-stock', c.getLowStock)
router.get('/top-services', c.getTopServices)
router.get('/reviews/latest', c.getLatestReviews)
router.get('/inspos', c.getInspoPreview)
router.get('/revenue', c.getRevenue) // admin only: checked in the controller

export default router