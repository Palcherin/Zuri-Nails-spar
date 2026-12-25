import express from 'express'
import cors from 'cors'
import path from 'node:path'
import routes from './routes/index.js'
import adminRoutes from './routes/adminRoutes.js'
import catalogRoutes from './routes/catalogRoutes.js'
import { notFound, errorHandler } from './middlewares/errorHandler.js'
import bookingRoutes from './routes/bookingRoutes.js'
import paymentRoutes from './routes/paymentRoutes.js'
import inspoRoutes from './routes/inspoRoutes.js'
import heroslidesRoutes from './routes/heroslideRoutes.js'
import serviceRoutes from './routes/serviceRutes.js'
import reviewRoutes from './routes/reviewRoutes.js'
import contactRoutes from './routes/contactRoutes.js'
import authRoutes from './routes/authRoutes.js'
import customerRoutes from './routes/customerRoutes.js'
import artistPublicRoutes from './routes/artistPublicRoutes.js'
import { publicShopRouter } from './routes/admin/shopRoutes.js'
import { publicGalleryRouter } from './routes/admin/adminInspoRoutes.js'

const app = express()
app.use(cors({ origin: ['http://localhost:5173', 'http://localhost:5174'] }))
app.use(express.json({ limit: '50kb' }))
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')))

app.get('/api/health', (_req, res) => res.json({ ok: true }))

// 1. Specific routers first
app.use('/api/bookings', bookingRoutes)
app.use('/api/payments', paymentRoutes)
app.use('/api/inspo', inspoRoutes)
app.use('/api/heroslides', heroslidesRoutes)
app.use('/api/hero-slides', heroslidesRoutes)
app.use('/api/services', serviceRoutes)
app.use('/api/reviews', reviewRoutes)
app.use('/api/artists', artistPublicRoutes)
app.use('/api/shop', publicShopRouter)
app.use('/api/gallery', publicGalleryRouter)
app.use('/api/contact', contactRoutes)
app.use('/api/auth', authRoutes)
app.use('/api/catalog', catalogRoutes)   // the booking page's services, artists and looks
app.use('/api/customers', customerRoutes) // admin/staff only, mounted here for now

// 2. The admin API: /api/admin/dashboard, /api/admin/customers, ... (it checks the login itself)
app.use('/api/admin', adminRoutes)

// 3. The general router after them (and remove any bookings mount from routes/index.js)
app.use('/api', routes)

// 4. 404 and error handling ALWAYS LAST, and only once
app.use(notFound)
app.use(errorHandler)

export default app