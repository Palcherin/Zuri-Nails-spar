import express from 'express'
import cors from 'cors'
import routes from './routes/index.js'
import { notFound, errorHandler } from './middlewares/errorHandler.js'

const app = express()
app.use(cors({ origin: process.env.CLIENT_ORIGIN || true }))
app.use(express.json({ limit: '50kb' }))
app.get('/api/health', (_req, res) => res.json({ ok: true }))
app.use('/api', routes)
app.use(notFound)
app.use(errorHandler)

export default app