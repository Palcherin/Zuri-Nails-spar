import * as bookingService from '../services/bookingService.js'
import * as Booking from '../models/Booking.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { isDate } from '../utils/Validators.js'

// POST /api/bookings : saves a PENDING booking and holds the time
export const createBooking = asyncHandler(async (req, res) => {
  res.status(201).json(await bookingService.createPending(req.body || {}))
})

// GET /api/bookings/:ref?phone=...
export const getBooking = asyncHandler(async (req, res) => {
  res.json(await bookingService.lookup(req.params.ref, req.query.phone))
})

// POST /api/bookings/:ref/pay : sends the M-Pesa deposit request
export const payBooking = asyncHandler(async (req, res) => {
  res.json(await bookingService.startPayment(req.params.ref, req.body?.phone))
})

// GET /api/bookings?date=YYYY-MM-DD   (owner only)
export const listBookings = asyncHandler(async (req, res) => {
  res.json(await Booking.list(isDate(req.query.date) ? req.query.date : undefined))
})