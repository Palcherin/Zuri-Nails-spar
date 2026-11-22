import crypto from 'node:crypto'

export function adminAuth(req, res, next) {
  const key = Buffer.from(req.get('x-admin-key') || '')
  const real = Buffer.from(process.env.ADMIN_KEY || '')
  const ok = real.length > 0 && key.length === real.length && crypto.timingSafeEqual(key, real)
  if (!ok) return res.status(401).json({ error: 'Wrong or missing owner key.' })
  next()
}