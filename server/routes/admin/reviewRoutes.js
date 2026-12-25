import { Router } from 'express'
import * as Reviews from '../../models/Review.js'

const router = Router()

router.get('/', async (_req, res) => {
  try {
    res.json({ reviews: await Reviews.listAll() })
  } catch (err) {
    console.error('[reviews]', err)
    res.status(500).json({ message: 'Could not load reviews.' })
  }
})

router.patch('/:id', async (req, res) => {
  try {
    const result = await Reviews.updateReview(req.params.id, req.body || {})
    if (result.notFound) return res.status(404).json({ message: 'Review not found' })
    if (result.error) return res.status(400).json({ message: result.error })
    res.json(result.review)
  } catch (err) {
    console.error('[reviews]', err)
    res.status(500).json({ message: 'Could not update that review.' })
  }
})

router.delete('/', async (req, res) => {
  try {
    const ids = Array.isArray(req.body?.ids) ? req.body.ids : []
    for (const id of ids) await Reviews.deleteReview(id)
    res.json({ ok: true })
  } catch (err) {
    console.error('[reviews]', err)
    res.status(500).json({ message: 'Could not delete those reviews.' })
  }
})

router.post('/restore', async (req, res) => {
  try {
    res.json({ reviews: await Reviews.restoreReviews(req.body?.reviews || []) })
  } catch (err) {
    console.error('[reviews]', err)
    res.status(500).json({ message: 'Could not restore those reviews.' })
  }
})

export default router
