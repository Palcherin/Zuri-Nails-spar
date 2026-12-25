import { Router } from 'express'
import { mpesaCallback, simulate } from '../controllers/paymentControllers.js'

const router = Router()
router.post('/mpesa/callback/:secret', mpesaCallback)
router.post('/simulate', simulate)
export default router