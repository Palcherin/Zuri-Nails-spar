import fs from 'node:fs'
import path from 'node:path'
import pool from '../db/db.js'

export const STATUSES = ['pending', 'published', 'flagged', 'rejected']
export const UPLOAD_DIR = path.join(process.cwd(), 'uploads', 'reviews')
const URL_PREFIX = '/uploads/reviews/'
const MAX_PUBLIC = 200

let ready = null
export async function ensureSchema() {
  if (ready) return ready
  ready = (async () => {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true })
    await pool.query(`
      CREATE TABLE IF NOT EXISTS reviews (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        rating INT NOT NULL,
        comment TEXT NOT NULL,
        service TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'published',
        featured BOOLEAN NOT NULL DEFAULT FALSE,
        reply TEXT,
        reply_at TIMESTAMPTZ,
        flag_reason TEXT NOT NULL DEFAULT '',
        images TEXT[] NOT NULL DEFAULT '{}',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )`)
  })().catch((err) => { ready = null; throw err })
  return ready
}

const tidy = (v, { max, multiline = false }) => {
  let s = String(v ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
  s = multiline ? s.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n') : s.replace(/\s+/g, ' ')
  return s.trim().slice(0, max)
}

const pub = (r) => ({
  id: r.id,
  name: r.name,
  rating: r.rating,
  comment: r.comment,
  service: r.service,
  images: r.images || [],
  reply: r.reply ? { text: r.reply, date: r.reply_at } : null,
  created_at: r.created_at,
})

const admin = (r) => ({
  id: String(r.id),
  customer: r.name,
  rating: r.rating,
  status: r.status,
  type: 'service',
  item: r.service || '',
  date: r.created_at,
  text: r.comment,
  title: '',
  verified: false,
  featured: Boolean(r.featured),
  reply: r.reply ? { text: r.reply, date: r.reply_at } : null,
  flagReason: r.flag_reason || '',
  photos: (r.images || []).length,
  images: r.images || [],
})

export async function listPublished() {
  await ensureSchema()
  const { rows } = await pool.query(
    `SELECT * FROM reviews WHERE status = 'published' ORDER BY featured DESC, created_at DESC LIMIT $1`,
    [MAX_PUBLIC]
  )
  return rows.map(pub)
}

export async function listAll() {
  await ensureSchema()
  const { rows } = await pool.query(`SELECT * FROM reviews ORDER BY created_at DESC`)
  return rows.map(admin)
}

export async function createReview(input, imageUrls = []) {
  await ensureSchema()
  const name = tidy(input?.name, { max: 60 })
  const comment = tidy(input?.comment, { max: 500, multiline: true })
  const service = tidy(input?.service, { max: 80 })
  const rating = Number(input?.rating)

  if (name.length < 2) return { error: 'Enter your name.' }
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { error: 'Rating must be a whole number from 1 to 5.' }
  if (comment.length < 10) return { error: 'Write at least 10 characters.' }
  if (String(input?.comment ?? '').trim().length > 550) return { error: 'Keep your review under 500 characters.' }

  const dup = await pool.query(
    `SELECT 1 FROM reviews WHERE LOWER(name) = LOWER($1) AND comment = $2 LIMIT 1`,
    [name, comment]
  )
  if (dup.rows.length) return { duplicate: true }

  const { rows } = await pool.query(
    `INSERT INTO reviews (name, rating, comment, service, status, images)
     VALUES ($1, $2, $3, $4, 'published', $5)
     RETURNING *`,
    [name, rating, comment, service, imageUrls]
  )
  return { review: pub(rows[0]) }
}

export async function updateReview(id, patch = {}) {
  await ensureSchema()
  const current = await pool.query(`SELECT * FROM reviews WHERE id = $1`, [Number(id)])
  if (!current.rows[0]) return { notFound: true }
  const row = current.rows[0]
  const status = patch.status != null ? String(patch.status) : row.status
  if (!STATUSES.includes(status)) return { error: `status must be one of: ${STATUSES.join(', ')}` }
  const reply = patch.reply === null ? null : patch.reply?.text != null ? String(patch.reply.text).slice(0, 500) : row.reply
  const replyAt = patch.reply === null ? null : patch.reply?.text != null ? new Date() : row.reply_at
  const { rows } = await pool.query(
    `UPDATE reviews
        SET status = $1,
            featured = $2,
            reply = $3,
            reply_at = $4,
            flag_reason = $5,
            updated_at = NOW()
      WHERE id = $6
      RETURNING *`,
    [
      status,
      patch.featured != null ? Boolean(patch.featured) : row.featured,
      reply,
      replyAt,
      patch.flagReason != null ? String(patch.flagReason).slice(0, 200) : row.flag_reason,
      Number(id),
    ]
  )
  return { review: admin(rows[0]) }
}

export async function setStatus(id, status) {
  return updateReview(id, { status: status === 'hidden' ? 'rejected' : status })
}

export async function deleteReview(id) {
  await ensureSchema()
  const { rows } = await pool.query(`DELETE FROM reviews WHERE id = $1 RETURNING images`, [Number(id)])
  for (const url of rows[0]?.images || []) {
    if (typeof url === 'string' && url.startsWith(URL_PREFIX)) {
      await fs.promises.unlink(path.join(UPLOAD_DIR, path.basename(url))).catch(() => {})
    }
  }
  return rows.length > 0
}

export async function restoreReviews(list = []) {
  await ensureSchema()
  const restored = []
  for (const r of list) {
    const { rows } = await pool.query(
      `INSERT INTO reviews (name, rating, comment, service, status, featured, reply, flag_reason, images)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [r.customer || r.name, r.rating, r.text || r.comment, r.item || r.service || '', r.status || 'pending', Boolean(r.featured), r.reply?.text || null, r.flagReason || '', r.images || []]
    )
    restored.push(admin(rows[0]))
  }
  return restored
}
