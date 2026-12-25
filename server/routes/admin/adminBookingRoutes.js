/**
 * server/routes/admin/adminBookingRoutes.js
 *
 * Mounted by routes/adminRoutes.js, which applies `protect` and the admin/staff role check.
 * Final URLs: /api/admin/bookings/...
 */
import { Router } from 'express'
import * as C from '../../controllers/admin/adminBookingControllers.js'

const router = Router()

// Temporary: stand in for any handler the controller doesn't export yet
const handler = (name) => {
  if (typeof C[name] === 'function') return C[name]
  console.warn(`[adminBookingRoutes] Missing controller: ${name}`)
  return (req, res) => res.status(501).json({ message: `${name} is not implemented yet` })
}

// Fixed paths first so "waitlist" and "meta" are not read as an :id
router.get('/meta', handler('getMeta'))

router.get('/waitlist', handler('listWaitlist'))
router.post('/waitlist', handler('createWait'))
router.patch('/waitlist/:id', handler('setWaitStatus'))
router.delete('/waitlist/:id', handler('removeWait'))

router.get('/', handler('listBookings'))
router.post('/', handler('createBooking'))
router.get('/:id', handler('getBooking'))
router.put('/:id', handler('updateBooking'))
router.patch('/:id/status', handler('setStatus'))
router.post('/:id/complete', handler('completeBooking'))
router.post('/:id/cancel', handler('cancelBooking'))

export default router