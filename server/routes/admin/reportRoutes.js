import { Router } from 'express'
import { records } from '../../models/admin/adminReports.js'

const router = Router()

router.get('/records', async (_req, res) => {
  try { res.json(await records()) } catch (err) {
    console.error('[admin reports]', err)
    res.status(500).json({ message: 'Could not load reports.' })
  }
})

router.get('/', async (_req, res) => {
  try { res.json({ records: await records() }) } catch (err) {
    console.error('[admin reports]', err)
    res.status(500).json({ message: 'Could not load reports.' })
  }
})

export default router
