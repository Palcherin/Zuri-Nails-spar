import fs from 'node:fs'
import * as Reviews from '../models/Review.js'

const handle = (fn) => async (req, res, next) => {
  try {
    await fn(req, res)
  } catch (err) {
    next(err)
  }
}

const fail = (res, status, message) => res.status(status).json({ success: false, message })

const SIGNATURES = {
  'image/jpeg': (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  'image/png': (b) => b[0] === 0x89 && b.toString('ascii', 1, 4) === 'PNG',
  'image/webp': (b) => b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP',
}

async function keepImages(files = []) {
  const urls = []
  for (const file of files) {
    try {
      const handle = await fs.promises.open(file.path, 'r')
      const head = Buffer.alloc(12)
      await handle.read(head, 0, 12, 0)
      await handle.close()
      if (SIGNATURES[file.mimetype]?.(head)) urls.push(`/uploads/reviews/${file.filename}`)
      else await fs.promises.unlink(file.path).catch(() => {})
    } catch {
      await fs.promises.unlink(file.path).catch(() => {})
    }
  }
  return urls
}

export const getPublicReviews = handle(async (_req, res) => {
  res.json({ success: true, reviews: await Reviews.listPublished() })
})

export const createReview = handle(async (req, res) => {
  const images = await keepImages(req.files || [])
  const result = await Reviews.createReview(req.body, images)
  if (result.error) return fail(res, 400, result.error)
  if (result.duplicate) return fail(res, 409, 'You have already posted this review.')
  res.status(201).json({ success: true, review: result.review })
})

export const getAllReviews = handle(async (_req, res) => {
  res.json({ success: true, reviews: await Reviews.listAll() })
})

export const updateReviewStatus = handle(async (req, res) => {
  const result = await Reviews.updateReview(req.params.id, req.body || {})
  if (result.notFound) return fail(res, 404, 'Review not found')
  if (result.error) return fail(res, 400, result.error)
  res.json({ success: true, review: result.review })
})

export const deleteReview = handle(async (req, res) => {
  const ok = await Reviews.deleteReview(req.params.id)
  if (!ok) return fail(res, 404, 'Review not found')
  res.json({ success: true, message: 'Review deleted' })
})
