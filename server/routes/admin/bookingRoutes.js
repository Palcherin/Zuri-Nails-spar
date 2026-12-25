// Mounted by routes/adminRoutes.js at /api/admin/bookings (auth is applied there)
import { Router } from 'express'
import * as C from '../../controllers/admin/adminBookingControllers.js'

const router = Router()

// Fixed paths first so "waitlist" and "meta" are not read as an :id
router.get('/meta', C.getMeta)

router.get('/waitlist', C.listWaitlist)
router.post('/waitlist', C.createWait)
router.patch('/waitlist/:id', C.setWaitStatus)
router.delete('/waitlist/:id', C.removeWait)

router.get('/', C.listBookings)
router.post('/', C.createBooking)
router.get('/:id', C.getBooking)
router.put('/:id', C.updateBooking)
router.patch('/:id/status', C.setStatus)
router.post('/:id/complete', C.completeBooking)
router.post('/:id/cancel', C.cancelBooking)

export default router