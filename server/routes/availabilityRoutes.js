import { Router } from 'express'
import { getAvailability } from '../controllers/AvailabilityControllers.js'

const router = Router()
router.get('/', getAvailability)
export default router