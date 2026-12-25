/* Mount it in your Express app (ESM, with express.json() already in use):

     import inspoRoutes from './routes/inspoRoutes.js';
     app.use('/api/inspo', inspoRoutes);

   CORS must allow the custom headers:  allowedHeaders: ['Content-Type', 'x-visitor-id', 'x-admin-key']
   Admin routes (create / edit / delete) need ADMIN_API_KEY in .env and an x-admin-key header. */
import { Router } from 'express';
import { timingSafeEqual } from 'node:crypto';
import {
  listLooks,
  featuredLooks,
  getLook,
  getFavourites,
  toggleFavourite,
  syncFavourites,
  createLook,
  updateLook,
  deleteLook,
} from '../controllers/inspoReviewControllers.js';
import { publicList } from '../controllers/admin/adminInspoControllers.js';

// Reads the anonymous visitor id the frontend sends in the x-visitor-id header.
const requireVisitor = (req, res, next) => {
  const id = String(req.get('x-visitor-id') || '').trim();
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(id)) return res.status(400).json({ message: 'Missing or invalid x-visitor-id header' });
  req.visitorId = id;
  next();
};

// Simple admin guard. Swap for your real admin auth if you have one.
const requireAdmin = (req, res, next) => {
  const expected = process.env.ADMIN_API_KEY;
  if (!expected) return res.status(500).json({ message: 'ADMIN_API_KEY is not configured' });
  const given = Buffer.from(String(req.get('x-admin-key') || ''));
  const want = Buffer.from(expected);
  if (given.length !== want.length || !timingSafeEqual(given, want)) return res.status(401).json({ message: 'Unauthorized' });
  next();
};

const router = Router();

// Public: browse
router.get('/', listLooks);
router.get('/featured', featuredLooks);
router.get('/published', publicList);

// Public: favourites (declared before '/:lookId' so "favourites" is not read as an id)
router.get('/favourites', requireVisitor, getFavourites);
router.post('/favourites/sync', requireVisitor, syncFavourites);
router.post('/favourites/:lookId/toggle', requireVisitor, toggleFavourite);

router.get('/:lookId', getLook);

// Admin: manage the catalog
router.post('/', requireAdmin, createLook);
router.patch('/:lookId', requireAdmin, updateLook);
router.delete('/:lookId', requireAdmin, deleteLook);

export default router;