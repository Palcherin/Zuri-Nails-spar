// Small in-memory limiter. Use a shared store (Redis) if you run several server processes.
const hits = new Map()

export const limit = ({ windowMs, max, key }) => (req, res, next) => {
  const k = key(req)
  const now = Date.now()
  const recent = (hits.get(k) || []).filter((t) => now - t < windowMs)
  if (recent.length >= max) return res.status(429).json({ error: 'Too many attempts. Please wait a few minutes and try again.' })
  recent.push(now)
  hits.set(k, recent)
  next()
}