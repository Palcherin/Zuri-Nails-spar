import crypto from 'node:crypto'
import fs from 'node:fs'
import { Router } from 'express'
import {
  getPublicReviews,
  createReview,
} from '../controllers/reviewControllers.js'
import { UPLOAD_DIR } from '../models/Review.js'

const EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' }
const MAX_BYTES = 5 * 1024 * 1024

let upload = null
try {
  const multer = (await import('multer')).default
  fs.mkdirSync(UPLOAD_DIR, { recursive: true })
  upload = multer({
    storage: multer.diskStorage({
      destination: UPLOAD_DIR,
      filename: (_req, file, cb) => cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${EXT[file.mimetype] || '.jpg'}`),
    }),
    fileFilter: (_req, file, cb) => (EXT[file.mimetype] ? cb(null, true) : cb(new Error('Only JPG, PNG or WebP images are allowed.'))),
    limits: { fileSize: MAX_BYTES, files: 4 },
  })
} catch {
  console.warn('reviewRoutes: multer is not installed, so review photos are switched off.')
}

const withImages = (req, res, next) => {
  if (!upload) return next()
  upload.array('images', 4)(req, res, (err) => {
    if (err) return res.status(400).json({ success: false, message: err.code === 'LIMIT_FILE_SIZE' ? 'Each photo must be 5 MB or smaller.' : err.message || 'Upload failed.' })
    next()
  })
}

const WINDOW_MS = 60 * 60 * 1000
const MAX_POSTS = 3
const hits = new Map()
setInterval(() => {
  const cutoff = Date.now() - WINDOW_MS
  for (const [ip, list] of hits) {
    const recent = list.filter((t) => t > cutoff)
    recent.length ? hits.set(ip, recent) : hits.delete(ip)
  }
}, 10 * 60 * 1000).unref()

const limitPosts = (req, res, next) => {
  const ip = req.ip || 'unknown'
  const cutoff = Date.now() - WINDOW_MS
  const recent = (hits.get(ip) || []).filter((t) => t > cutoff)
  if (recent.length >= MAX_POSTS) {
    res.set('Retry-After', String(Math.ceil((recent[0] + WINDOW_MS - Date.now()) / 1000)))
    return res.status(429).json({ success: false, message: 'You have posted a few reviews already. Please try again later.' })
  }
  res.on('finish', () => {
    if (res.statusCode !== 201) return
    hits.set(ip, [...(hits.get(ip) || []).filter((t) => t > Date.now() - WINDOW_MS), Date.now()])
  })
  next()
}

const router = Router()
router.get('/', getPublicReviews)
router.post('/', limitPosts, withImages, createReview)
export default router
