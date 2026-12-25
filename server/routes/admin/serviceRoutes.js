// Mounted by routes/adminRoutes.js at /api/admin/services (auth is applied there)
import { Router } from 'express'
import * as C from '../../controllers/admin/adminServiceControllers.js'

const router = Router()

router.get('/', C.getBundle)

router.put('/reorder', C.reorderServices)
router.put('/categories/reorder', C.reorderCategories)
router.post('/categories', C.createCategory)
router.patch('/categories/:id', C.updateCategory)
router.delete('/categories/:id', C.deleteCategory)

router.post('/addons', C.createAddon)
router.patch('/addons/:id', C.updateAddon)
router.delete('/addons/:id', C.deleteAddon)

router.post('/', C.createService)
router.patch('/:id', C.updateService)
router.delete('/:id', C.deleteService)

export default router
