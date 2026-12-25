import { Router } from 'express';
import { protect, adminOnly } from '../middlewares/Auth.js';
import {
  getPublicSlides,
  getAllSlides,
  getSlide,
  createSlide,
  updateSlide,
  reorderSlides,
  deleteSlide,
} from '../controllers/heroslideControllers.js'; // <- change to your controller's real file name

const router = Router();

// Public: the Hero component reads this
router.get('/', getPublicSlides);

// Admin. Fixed paths (/all, /reorder) must come BEFORE the /:id routes,
// otherwise Express treats "all" and "reorder" as an id.
router.get('/all', protect, adminOnly, getAllSlides);
router.put('/reorder', protect, adminOnly, reorderSlides);

router.get('/:id', protect, adminOnly, getSlide);
router.post('/', protect, adminOnly, createSlide);
router.patch('/:id', protect, adminOnly, updateSlide);
router.delete('/:id', protect, adminOnly, deleteSlide);

export default router; // <- this is the line the error says is missing