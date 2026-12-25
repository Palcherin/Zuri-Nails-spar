import { Router } from 'express'
import * as Artists from '../models/Artists.js'

const router = Router()

router.get('/', async (req, res) => {
  try {
    res.json({ artists: await Artists.listPublic({ field: req.query.field }) })
  } catch (err) {
    console.error('[artists]', err)
    res.status(500).json({ message: 'Could not load the team.' })
  }
})

router.get('/:id', async (req, res) => {
  try {
    const artist = await Artists.getPublic(req.params.id)
    if (!artist) return res.status(404).json({ message: 'Artist not found.' })
    res.json({ artist })
  } catch (err) {
    console.error('[artists]', err)
    res.status(500).json({ message: 'Could not load that artist.' })
  }
})

export default router
