/**
 * server/routes/adminRoutes.js
 *
 * One router for the whole admin API, mounted in app.js as:
 *   app.use('/api/admin', adminRoutes)
 *
 * It signs every request in once (your `protect`), applies the role rules below, and mounts each
 * section's router from the routes/admin/ folder under /api/admin/<path>.
 *
 *   /api/admin/dashboard   routes/admin/dashBoardRoutes.js     admin, staff
 *   /api/admin/bookings    routes/admin/bookingRoutes.js       admin, staff
 *   /api/admin/customers   routes/admin/customerRoutes.js      admin, staff
 *   /api/admin/reviews     routes/admin/reviewRoutes.js        admin, staff
 *   /api/admin/shop        routes/admin/shopRoutes.js          admin, staff
 *   /api/admin/services    routes/admin/serviceRoutes.js       admin
 *   /api/admin/inspo       routes/admin/adminInspoRoutes.js    admin
 *   /api/admin/artists     routes/admin/artistRoutes.js        admin
 *   /api/admin/payments    routes/admin/paymentRoutes.js       admin
 *   /api/admin/reports     routes/admin/reportRoutes.js        admin
 *   /api/admin/settings    routes/admin/settingsRoutes.js      admin
 *
 * Files are looked up inside routes/admin/ ON PURPOSE: routes/ also holds your PUBLIC routers
 * (bookingRoutes.js, paymentRoutes.js, reviewRoutes.js, inspoRoutes.js ...) and those must never be
 * mounted as admin routes by accident.
 *
 * BUILD THEM ONE AT A TIME: a section whose file does not exist yet is skipped and listed in the startup
 * log line "[admin] mounted: ... | not built yet: ...". A file that exists but has an error (a wrong
 * import inside it, a syntax error, no default export) is NOT skipped: it stops startup with the real
 * message, so it cannot hide. File names are case-sensitive on Linux (dashBoardRoutes.js is not
 * dashboardRoutes.js).
 *
 * Requests this router does not handle fall through to the next router in app.js and finally to your
 * notFound handler, so other mounts under /api/admin (if you add any) keep working.
 *
 * Each section's own router may keep its own protect/role checks (customerRoutes.js does). The repeat
 * is harmless.
 */
import { Router } from 'express'
import { protect } from '../middlewares/Auth.js'

const STAFF = ['admin', 'staff']
const ADMIN = ['admin']

// Role check kept here so this file only needs `protect` from your Auth.js.
const restrictTo = (...roles) => (req, res, next) =>
  roles.includes(String(req.user?.role || '').toLowerCase())
    ? next()
    : res.status(403).json({ message: 'You do not have access to this.' })

const SECTIONS = [
  { key: 'dashboard', path: '/dashboard', file: 'admin/dashBoardRoutes.js', roles: STAFF },
  { key: 'bookings', path: '/bookings', file: 'admin/bookingRoutes.js', roles: STAFF },
  { key: 'customers', path: '/customers', file: '/customerRoutes.js', roles: STAFF },
  { key: 'reviews', path: '/reviews', file: 'admin/reviewRoutes.js', roles: STAFF },
  { key: 'shop', path: '/shop', file: 'admin/shopRoutes.js', roles: STAFF },
  { key: 'services', path: '/services', file: 'admin/serviceRoutes.js', roles: ADMIN },
  { key: 'inspo', path: '/inspo', file: 'admin/adminInspoRoutes.js', roles: ADMIN },
  { key: 'artists', path: '/artists', file: 'admin/artistRoutes.js', roles: ADMIN },
  { key: 'payments', path: '/payments', file: 'admin/paymentRoutes.js', roles: ADMIN },
  { key: 'reports', path: '/reports', file: 'admin/reportRoutes.js', roles: ADMIN },
  { key: 'settings', path: '/settings', file: 'admin/settingsRoutes.js', roles: ADMIN },
]

const router = Router()

// Admin data is private and changes often: never let a browser or proxy cache it.
router.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next() })

// Everything under /api/admin needs a signed-in user. Each section then narrows to its own roles.
router.use(protect)

/** Is this error "the route file itself was not found"? (Not "a file it imports was not found".) */
const isMissingFile = (err, file) => {
  if (err?.code !== 'ERR_MODULE_NOT_FOUND') return false
  const target = /Cannot find module '([^']+)'/.exec(String(err.message))?.[1] || ''
  return target.replace(/\\/g, '/').endsWith(`/${file}`)
}

for (const section of SECTIONS) {
  try {
    const mod = await import(`./${section.file}`)
    if (typeof mod.default !== 'function') throw new Error(`${section.file} must export an Express Router as its default export.`)
    router.use(section.path, restrictTo(...section.roles), mod.default)
    section.live = true
  } catch (err) {
    if (!isMissingFile(err, section.file)) throw err // real problems stop startup instead of hiding
    section.live = false
  }
}

const live = SECTIONS.filter((s) => s.live).map((s) => s.path)
const pending = SECTIONS.filter((s) => !s.live).map((s) => s.file)
console.log(`[admin] mounted: ${live.join(', ') || 'none'}${pending.length ? ` | not built yet: ${pending.join(', ')}` : ''}`)

/** GET /api/admin  ->  what this user can open and what is live (handy for hiding unfinished sidebar items). */
router.get('/', (req, res) => {
  const role = String(req.user?.role || '').toLowerCase()
  res.json({
    role,
    sections: SECTIONS.filter((s) => s.roles.includes(role)).map((s) => ({ key: s.key, path: `/api/admin${s.path}`, live: s.live })),
  })
})

export default router