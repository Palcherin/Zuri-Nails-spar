import * as bookingService from '../services/bookingService.js'
import * as mpesa from '../integrations/mpesa.js'
import { asyncHandler } from '../utils/asyncHandler.js'

// POST /api/payments/mpesa/callback/:secret : called by Safaricom
export const mpesaCallback = asyncHandler(async (req, res) => {
  if (!process.env.MPESA_CALLBACK_SECRET || req.params.secret !== process.env.MPESA_CALLBACK_SECRET) return res.status(404).end()
  const cb = req.body?.Body?.stkCallback
  if (cb?.CheckoutRequestID) {
    const items = cb.CallbackMetadata?.Item || []
    const get = (name) => items.find((i) => i.Name === name)?.Value
    await bookingService.completePayment(cb.CheckoutRequestID, {
      success: cb.ResultCode === 0, receipt: get('MpesaReceiptNumber'), amount: get('Amount'), message: cb.ResultDesc,
    })
  }
  res.json({ ResultCode: 0, ResultDesc: 'Accepted' })
})

// POST /api/payments/simulate : test mode only
export const simulate = asyncHandler(async (req, res) => {
  if (!mpesa.isSimulated()) return res.status(404).end()
  const { ref, phone, outcome } = req.body || {}
  await bookingService.simulatePayment(ref, phone, outcome)
  res.json({ ok: true })
})