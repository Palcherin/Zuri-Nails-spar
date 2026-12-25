import { Router } from 'express'
import * as c from '../controllers/admin/customerControllers.js'
import { HttpError } from '../utils/httperror.js'
import { protect } from '../middlewares/Auth.js'

/* server/routes/admin/customerRoutes.js
   Mounted by routes/adminRoutes.js (SECTIONS entry "customers") at /api/admin/customers.
   Do NOT also mount it in routes/index.js.
   It signs the user in (your `protect`) and then allows admin and staff only.
   Delete and import are admin only; the controller checks that. */
const router = Router()

const staffOrAdmin = (req, res, next) =>
  ['admin', 'staff'].includes(String(req.user?.role || '').toLowerCase())
    ? next()
    : res.status(403).json({ message: 'You do not have access to this.' })

router.use(protect, staffOrAdmin)

router.get('/', c.getOverview)
router.post('/', c.createPerson)

// Fixed paths first, so they are never read as a customer id
router.post('/import', c.importRows)
router.post('/enquiries', c.createEnquiry)
router.patch('/enquiries/:id', c.setEnquiryStatus)
router.post('/followups/done', c.markFollowUpDone)

router.put('/:id', c.updatePerson)
router.patch('/:id/archive', c.archivePerson)
router.delete('/:id', c.deletePerson)
router.post('/:id/visits', c.logVisit)
router.patch('/:id/visits/:visitId', c.setVisitStatus)

// Turns HttpError (and the database's "value not valid" errors) into JSON answers
router.use((err, _req, res, next) => {
  if (err instanceof HttpError) return res.status(err.status).json({ message: err.message })
  if (err.code === '22P02' || err.code === '22007') return res.status(400).json({ message: 'One of the values sent is not valid.' })
  return next(err)
})

export default router