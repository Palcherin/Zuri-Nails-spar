/**
 * server/controllers/admin/waitlistControllers.js
 *
 * Waitlist tab: list, add, mark offered, remove.
 * "Book" from the waitlist is POST /api/admin/bookings with { ..., waitId } in the body, which creates
 * the booking and marks the waitlist entry Booked in one transaction.
 */
import * as m from '../../models/admin/adminBookingModel.js'
import { asyncHandler } from '../../utils/asyncHandler.js'

export const list = asyncHandler(async (_req, res) => res.json(await m.listWaitlist()))

export const create = asyncHandler(async (req, res) => res.status(201).json(await m.createWaitlist(req.body)))

export const offer = asyncHandler(async (req, res) => res.json(await m.offerWaitlist(req.params.id)))

export const remove = asyncHandler(async (req, res) => {
  await m.removeWaitlist(req.params.id)
  res.status(204).end()
})