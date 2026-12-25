/* Mount it in your Express app (ESM, with express.json() already in use):

     import serviceRoutes from './routes/serviceRoutes.js';
     app.use('/api/services', serviceRoutes);

   The Pricing list loads GET /api/services. The other routes are for the admin dashboard and
   need ADMIN_API_KEY in .env plus an x-admin-key header
   (allow it in CORS: allowedHeaders: ['Content-Type', 'x-admin-key']). */
import { Router } from 'express';
import { timingSafeEqual } from 'node:crypto';
import {
  getPublicServices,
  getAllServices,
  getService,
  createService,
  updateService,
  reorderServices,
  deleteService,
} from '../controllers/serviceControllers.js';

// Simple admin guard. Swap for your real admin auth if you have one.
const requireAdmin = (req, res, next) => {
  const expected = process.env.ADMIN_API_KEY;
  if (!expected) return res.status(500).json({ success: false, message: 'ADMIN_API_KEY is not configured' });
  const given = Buffer.from(String(req.get('x-admin-key') || ''));
  const want = Buffer.from(expected);
  if (given.length !== want.length || !timingSafeEqual(given, want)) return res.status(401).json({ success: false, message: 'Unauthorized' });
  next();
};

const router = Router();

// Public: what the Pricing list loads
router.get('/', getPublicServices);

// Admin (fixed paths first so "all" and "reorder" are not read as an :id)
router.get('/all', requireAdmin, getAllServices);
router.put('/reorder', requireAdmin, reorderServices);
router.get('/:id', requireAdmin, getService);
router.post('/', requireAdmin, createService);
router.patch('/:id', requireAdmin, updateService);
router.delete('/:id', requireAdmin, deleteService);

export default router;