/* Mount it in your Express app (ESM, with express.json() already in use):

     import reviewRoutes from './routes/reviewRoutes.js';
     app.use('/api/reviews', reviewRoutes);

   The Review component calls GET and POST /api/reviews. The other routes are for the admin
   dashboard and need ADMIN_API_KEY in .env plus an x-admin-key header
   (allow it in CORS: allowedHeaders: ['Content-Type', 'x-admin-key']).

   Behind a proxy or cPanel/Passenger, add  app.set('trust proxy', 1)  so the posting limit below
   counts each visitor's own IP instead of the proxy's. */
import { Router } from 'express';
import { timingSafeEqual } from 'node:crypto';
import {
  getPublicReviews,
  createReview,
  getAllReviews,
  updateReviewStatus,
  deleteReview,
} from '../controllers/reviewControllers.js';

// Simple admin guard. Swap for your real admin auth if you have one.
const requireAdmin = (req, res, next) => {
  const expected = process.env.ADMIN_API_KEY;
  if (!expected) return res.status(500).json({ success: false, message: 'ADMIN_API_KEY is not configured' });
  const given = Buffer.from(String(req.get('x-admin-key') || ''));
  const want = Buffer.from(expected);
  if (given.length !== want.length || !timingSafeEqual(given, want)) return res.status(401).json({ success: false, message: 'Unauthorized' });
  next();
};

// Posting limit: at most 3 new reviews per visitor (IP) per hour. Only POST uses it, so loading
// the list is never limited, and only reviews that are actually posted count (typos in the form
// do not). Kept in memory, so it resets when the server restarts.
const WINDOW_MS = 60 * 60 * 1000;
const MAX_POSTS = 3;
const hits = new Map(); // ip -> [timestamps]
setInterval(() => {
  const cutoff = Date.now() - WINDOW_MS;
  for (const [ip, list] of hits) {
    const recent = list.filter((t) => t > cutoff);
    recent.length ? hits.set(ip, recent) : hits.delete(ip);
  }
}, 10 * 60 * 1000).unref();

const limitPosts = (req, res, next) => {
  const ip = req.ip || 'unknown';
  const cutoff = Date.now() - WINDOW_MS;
  const recent = (hits.get(ip) || []).filter((t) => t > cutoff);
  if (recent.length >= MAX_POSTS) {
    res.set('Retry-After', String(Math.ceil((recent[0] + WINDOW_MS - Date.now()) / 1000)));
    return res.status(429).json({ success: false, message: 'You have posted a few reviews already. Please try again later.' });
  }
  // Record the post only once it has gone through (201), not when it was rejected
  res.on('finish', () => {
    if (res.statusCode !== 201) return;
    hits.set(ip, [...(hits.get(ip) || []).filter((t) => t > Date.now() - WINDOW_MS), Date.now()]);
  });
  next();
};

const router = Router();

// Public
router.get('/', getPublicReviews);
router.post('/', limitPosts, createReview);

// Admin (fixed path first so "all" is not read as an :id)
router.get('/all', requireAdmin, getAllReviews);
router.patch('/:id', requireAdmin, updateReviewStatus);
router.delete('/:id', requireAdmin, deleteReview);

export default router;