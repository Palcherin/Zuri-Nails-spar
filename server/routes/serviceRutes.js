/* Public menu: GET /api/services and GET /api/services/menu
   Admin writes for the dashboard live at /api/admin/services (JWT).
   The older x-admin-key routes below stay for scripts that already use ADMIN_API_KEY. */
import { Router } from 'express'
import { timingSafeEqual } from 'node:crypto'
import {
  getPublicServices,
  getPublicMenu,
  getPublicMenuCategory,
  getAllServices,
  getService,
  createService,
  updateService,
  reorderServices,
  deleteService,
} from '../controllers/serviceControllers.js'

const requireAdmin = (req, res, next) => {
  const expected = process.env.ADMIN_API_KEY
  if (!expected) return res.status(500).json({ success: false, message: 'ADMIN_API_KEY is not configured' })
  const given = Buffer.from(String(req.get('x-admin-key') || ''))
  const want = Buffer.from(expected)
  if (given.length !== want.length || !timingSafeEqual(given, want)) {
    return res.status(401).json({ success: false, message: 'Unauthorized' })
  }
  next()
}

const router = Router()

router.get('/', getPublicServices)
router.get('/menu', getPublicMenu)
router.get('/menu/:slug', getPublicMenuCategory)

router.get('/all', requireAdmin, getAllServices)
router.put('/reorder', requireAdmin, reorderServices)
router.get('/:id', requireAdmin, getService)
router.post('/', requireAdmin, createService)
router.patch('/:id', requireAdmin, updateService)
router.delete('/:id', requireAdmin, deleteService)

export default router
