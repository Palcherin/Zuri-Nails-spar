import { Router } from 'express'
import * as Artists from '../../models/Artists.js'

const router = Router()
const fail = (res, err) => {
  console.error('[admin artists]', err)
  res.status(err.status || 500).json({ message: err.message || 'Could not save that artist.' })
}

router.get('/', async (_req, res) => {
  try { res.json(await Artists.adminBundle()) } catch (err) { fail(res, err) }
})

router.post('/', async (req, res) => {
  try { res.status(201).json(await Artists.saveArtist(req.body || {})) } catch (err) { fail(res, err) }
})

router.put('/:id', async (req, res) => {
  try { res.json(await Artists.saveArtist({ ...(req.body || {}), id: req.params.id })) } catch (err) { fail(res, err) }
})

router.patch('/:id/active', async (req, res) => {
  try { await Artists.setActive(req.params.id, req.body?.active); res.json({ ok: true }) } catch (err) { fail(res, err) }
})

router.delete('/:id', async (req, res) => {
  try { await Artists.removeArtist(req.params.id); res.json({ ok: true }) } catch (err) { fail(res, err) }
})

router.post('/leaves', async (req, res) => {
  try { res.status(201).json(await Artists.saveLeave(req.body || {})) } catch (err) { fail(res, err) }
})

router.delete('/leaves/:id', async (req, res) => {
  try { await Artists.deleteLeave(req.params.id); res.json({ ok: true }) } catch (err) { fail(res, err) }
})

export default router
