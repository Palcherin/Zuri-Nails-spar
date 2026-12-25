import { timingSafeEqual } from 'node:crypto';

// Reads the anonymous visitor id the frontend sends in the x-visitor-id header.
export const requireVisitor = (req, res, next) => {
  const id = String(req.get('x-visitor-id') || '').trim();
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(id)) {
    return res.status(400).json({ message: 'Missing or invalid x-visitor-id header' });
  }
  req.visitorId = id;
  next();
};

// Simple admin guard: send  x-admin-key: <ADMIN_API_KEY>.
// Swap this for your real auth middleware if the shop already has admin login.
export const requireAdmin = (req, res, next) => {
  const expected = process.env.ADMIN_API_KEY;
  if (!expected) return res.status(500).json({ message: 'ADMIN_API_KEY is not configured' });
  const given = Buffer.from(String(req.get('x-admin-key') || ''));
  const want = Buffer.from(expected);
  if (given.length !== want.length || !timingSafeEqual(given, want)) {
    return res.status(401).json({ message: 'Unauthorized' });
  }
  next();
};