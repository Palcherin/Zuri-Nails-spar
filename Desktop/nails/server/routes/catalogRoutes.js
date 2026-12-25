import { Router } from 'express'
import { getCatalog } from '../controllers/catalogControllers.js'

const router = Router()
router.get('/', getCatalog)
export default router