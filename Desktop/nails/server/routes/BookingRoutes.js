import { Router } from 'express'
import { createBooking, listBookings } from '../controllers/BookingControllers.js'
import { adminAuth } from '../middlewares/AdminAuth.js'

const router = Router()
router.post('/', createBooking)
router.get('/', adminAuth, listBookings)
export default router