import { Router } from 'express'
import catalogRoutes from './catalogRoutes.js'
import availabilityRoutes from './availabilityRoutes.js'
import bookingRoutes from './bookingRoutes.js'
import paymentRoutes from './paymentRoutes.js'

const router = Router()
router.use('/catalog', catalogRoutes)
router.use('/availability', availabilityRoutes)
router.use('/bookings', bookingRoutes)
router.use('/payments', paymentRoutes)
export default router