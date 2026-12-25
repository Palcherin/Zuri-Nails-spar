import { Router } from 'express'
import catalogRoutes from './catalogRoutes.js'
import availabilityRoutes from './availabilityRoutes.js'
import bookingRoutes from './bookingRoutes.js'
import paymentRoutes from './paymentRoutes.js'
import inspoRoutes from './inspoRoutes.js'
import heroslidesRoutes from './heroslideRoutes.js'
import serviceRoutes from './serviceRutes.js'
import reviewRoutes from './reviewRoutes.js'
import contactRoutes from './contactRoutes.js'
import shopRoutes from './admin/shopRoutes.js'
import adminInspoRoutes from './admin/adminInspoRoutes.js'
import customerRoutes from './customerRoutes.js'
import adminBookingRoute from './admin/adminBookingRoutes.js'

/* The general router, mounted in app.js as app.use('/api', routes).

   ADMIN ROUTES ARE NOT MOUNTED HERE. Everything under /api/admin (dashboard, bookings, customers,
   reviews, shop, services, inspo, artists, payments, reports, settings) is mounted by routes/adminRoutes.js,
   which app.js mounts first. Do not add '/admin/...' lines to this file: a request for /api/admin/...
   is handled by adminRoutes.js and never reaches this router. To add an admin section, put its router
   in routes/admin/ and add one line to SECTIONS in routes/adminRoutes.js. */
const router = Router()
router.use('/catalog', catalogRoutes)
router.use('/availability', availabilityRoutes)
router.use('/bookings', bookingRoutes)
router.use('/payments', paymentRoutes)
router.use('/inspo', inspoRoutes)
router.use('/heroslides', heroslidesRoutes)
router.use('/hero-slides', heroslidesRoutes)
router.use('/services', serviceRoutes)
router.use('/reviews', reviewRoutes)
router.use('/contact', contactRoutes)
router.use('/customers', customerRoutes)  // admin/staff only, mounted here for now

// Left exactly as you had them. These expose routes/admin/shopRoutes.js at public-looking paths.
// Once the Shop page calls /api/admin/shop, delete these five lines.
router.use('/products', shopRoutes)
router.use('/orders', shopRoutes)
router.use('/categories', shopRoutes)
router.use('/stock', shopRoutes)
router.use('/shop', shopRoutes)
router.use('/api/admin/bookings', adminBookingRoute)

// Left as you had it: admin inspo router also at /api/inspo (the admin version is at /api/admin/inspo).
router.use('/inspo', adminInspoRoutes)

export default router