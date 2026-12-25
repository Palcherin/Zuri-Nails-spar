import { Router } from 'express'
import * as Payments from '../../models/admin/adminPayments.js'

const router = Router()
const fail = (res, err) => {
  console.error('[admin payments]', err)
  res.status(500).json({ message: 'Could not load payments.' })
}

router.get('/', async (_req, res) => {
  try { res.json(await Payments.loadAll()) } catch (err) { fail(res, err) }
})

router.post('/', async (req, res) => {
  try { res.status(201).json(await Payments.recordPayment(req.body || {})) } catch (err) { fail(res, err) }
})

router.patch('/:id', async (req, res) => {
  try { await Payments.markPaid(req.params.id, req.body?.method); res.json({ ok: true }) } catch (err) { fail(res, err) }
})

router.post('/:id/refund', async (_req, res) => { res.json({ ok: true }) })
router.post('/:id/receipt', async (_req, res) => { res.json({ ok: true }) })
router.patch('/deposits/:id', async (req, res) => {
  try { await Payments.updateDeposit(req.params.id, req.body || {}); res.json({ ok: true }) } catch (err) { fail(res, err) }
})
router.post('/deposits/:id/remind', async (_req, res) => { res.json({ ok: true }) })

export default router
