import crypto from 'node:crypto'

// MPESA_MODE=simulate (default): nothing is sent to Safaricom; the site shows test buttons instead.
export const isSimulated = () => (process.env.MPESA_MODE || 'simulate') !== 'live'
const base = () => (process.env.MPESA_ENV === 'production' ? 'https://api.safaricom.co.ke' : 'https://sandbox.safaricom.co.ke')
const pad = (n) => String(n).padStart(2, '0')

async function accessToken() {
  const auth = Buffer.from(`${process.env.MPESA_CONSUMER_KEY}:${process.env.MPESA_CONSUMER_SECRET}`).toString('base64')
  const res = await fetch(`${base()}/oauth/v1/generate?grant_type=client_credentials`, { headers: { Authorization: `Basic ${auth}` } })
  if (!res.ok) throw new Error('M-Pesa sign-in failed')
  return (await res.json()).access_token
}

// phone: 2547XXXXXXXX, amount: whole shillings
export async function stkPush({ phone, amount, ref }) {
  if (isSimulated()) {
    return { checkoutRequestId: 'SIM-' + crypto.randomBytes(6).toString('hex'), merchantRequestId: 'SIM', simulated: true }
  }
  const d = new Date()
  const timestamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`
  const shortcode = process.env.MPESA_SHORTCODE
  const body = {
    BusinessShortCode: shortcode,
    Password: Buffer.from(shortcode + process.env.MPESA_PASSKEY + timestamp).toString('base64'),
    Timestamp: timestamp,
    TransactionType: 'CustomerPayBillOnline', // use CustomerBuyGoodsOnline for a Till number
    Amount: amount,
    PartyA: phone,
    PartyB: shortcode,
    PhoneNumber: phone,
    CallBackURL: `${process.env.PUBLIC_API_URL}/api/payments/mpesa/callback/${process.env.MPESA_CALLBACK_SECRET}`,
    AccountReference: ref,
    TransactionDesc: 'Booking deposit',
  }
  const res = await fetch(`${base()}/mpesa/stkpush/v1/processrequest`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${await accessToken()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok || data.ResponseCode !== '0') throw new Error(data.errorMessage || data.ResponseDescription || 'M-Pesa request failed')
  return { checkoutRequestId: data.CheckoutRequestID, merchantRequestId: data.MerchantRequestID, simulated: false }
}