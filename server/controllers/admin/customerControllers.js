import * as Customers from '../../models/customerModels.js'
import { HttpError } from '../../utils/httperror.js'
import { asyncHandler } from '../../utils/asyncHandler.js'

/* Customers page endpoints (mounted by routes/index.js at /api/admin/customers).
   index.js has already checked the login and the admin / staff role. The two admin-only actions
   (delete, import) check req.user.role here, so this file needs no auth middleware of its own.
   Staff accounts never receive what a completed visit cost. */

/* ---------- reading what the page sent ---------- */
const bad = (msg) => { throw new HttpError(400, msg) }
const isAdmin = (req) => String(req.user?.role || '').toLowerCase() === 'admin'
const opts = (req) => ({ maskMoney: !isAdmin(req) })
const needAdmin = (req) => { if (!isAdmin(req)) throw new HttpError(403, 'Only an admin can do this.') }

const id = (value, label = 'customer') => {
  const n = Number(value)
  return Number.isInteger(n) && n > 0 ? n : bad(`That ${label} id is not valid.`)
}
const text = (v, max, label) => {
  const s = typeof v === 'string' ? v.trim() : v == null ? '' : bad(`${label} must be text.`)
  return s.length <= max ? s : bad(`${label} is too long (${max} characters at most).`)
}
const oneOf = (v, list, label) => (list.includes(v) ? v : bad(`${label} must be one of: ${list.join(', ')}.`))
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`))

function personFields(body = {}, { creating }) {
  const name = text(body.name, 120, 'Name')
  if (!name) bad('Enter the customer’s name.')
  const phone = Customers.normPhone(text(body.phone, 30, 'Phone'))
  if (phone && !Customers.phoneOk(phone)) bad('Enter a Kenyan number such as 0712 345 678.')
  const email = text(body.email, 160, 'Email').toLowerCase()
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) bad('That email address does not look right.')
  if (creating && !phone && !email) bad('Add a phone number or an email so you can reach them.')
  const tags = []
  for (const t of Array.isArray(body.tags) ? body.tags.slice(0, 10) : []) {
    const tag = text(t, 30, 'A tag')
    if (tag && !tags.some((x) => x.toLowerCase() === tag.toLowerCase())) tags.push(tag)
  }
  return {
    name, phone, email, tags,
    area: text(body.area, 120, 'Area'),
    source: body.source ? oneOf(body.source, Customers.SOURCES, 'Source') : 'Walk-in',
    artist: text(body.artist, 40, 'Artist'),
    notes: text(body.notes, 2000, 'Notes'),
  }
}

/* ---------- people ---------- */
// GET /  -> { people, enquiries, doneKeys }
export const getOverview = asyncHandler(async (req, res) => {
  res.json(await Customers.getOverview(opts(req)))
})

// POST /  -> the new person
export const createPerson = asyncHandler(async (req, res) => {
  const person = await Customers.createPerson(personFields(req.body, { creating: true }), req.user?.id)
  res.status(201).json(person)
})

// PUT /:id  -> the updated person
export const updatePerson = asyncHandler(async (req, res) => {
  res.json(await Customers.updatePerson(id(req.params.id), personFields(req.body, { creating: false })))
})

// PATCH /:id/archive   { archived: true | false }
export const archivePerson = asyncHandler(async (req, res) => {
  if (typeof req.body?.archived !== 'boolean') bad('Say whether to archive (true) or restore (false).')
  res.json(await Customers.setArchived(id(req.params.id), req.body.archived))
})

// DELETE /:id   (admin only; refused when the customer has completed visits)
export const deletePerson = asyncHandler(async (req, res) => {
  needAdmin(req)
  await Customers.deletePerson(id(req.params.id))
  res.json({ ok: true })
})

/* ---------- visits ---------- */
// POST /:id/visits   { date, service (id), artist (id), status, total }  -> the person with their visits
export const logVisit = asyncHandler(async (req, res) => {
  const b = req.body || {}
  const date = text(b.date, 10, 'Date')
  if (!isDate(date)) bad('Choose the visit date.')
  const total = Number(b.total)
  if (!Number.isFinite(total) || total < 0 || total > 1_000_000) bad('Enter an amount between 0 and 1,000,000.')
  const visit = {
    date, total: Math.round(total * 100) / 100,
    service: text(b.service, 40, 'Service') || bad('Choose a service.'),
    artist: text(b.artist, 40, 'Artist') || bad('Choose an artist.'),
    status: oneOf(b.status, Customers.VISIT_STATUSES, 'Status'),
  }
  res.status(201).json(await Customers.logVisit(id(req.params.id), visit, req.user?.id, opts(req)))
})

// PATCH /:id/visits/:visitId   { status }  -> the person with their visits
export const setVisitStatus = asyncHandler(async (req, res) => {
  const status = oneOf(req.body?.status, Customers.VISIT_STATUSES, 'Status')
  res.json(await Customers.setVisitStatus(id(req.params.id), id(req.params.visitId, 'visit'), status, req.user?.id, opts(req)))
})

/* ---------- enquiries ---------- */
// POST /enquiries   { personId } or { name, phone },  channel, message, interest? (service id)
export const createEnquiry = asyncHandler(async (req, res) => {
  const b = req.body || {}
  const channel = oneOf(b.channel, Customers.CHANNELS, 'Channel')
  const message = text(b.message, 2000, 'Message')
  if (!message) bad('Type what the customer asked.')
  const d = { channel, message, interest: text(b.interest, 40, 'Interest') }
  if (b.personId) d.personId = id(b.personId)
  else {
    d.name = text(b.name, 120, 'Name') || bad('Enter the customer’s name.')
    d.phone = Customers.normPhone(text(b.phone, 30, 'Phone'))
    if (!d.phone) bad('Add a phone number so you can reply.')
    if (!Customers.phoneOk(d.phone)) bad('Enter a Kenyan number such as 0712 345 678.')
  }
  res.status(201).json(await Customers.createEnquiry(d, req.user?.id, opts(req)))
})

// PATCH /enquiries/:id   { status }  -> the enquiry
export const setEnquiryStatus = asyncHandler(async (req, res) => {
  res.json(await Customers.setEnquiryStatus(id(req.params.id, 'enquiry'), oneOf(req.body?.status, Customers.ENQUIRY_STATUSES, 'Status')))
})

/* ---------- follow-ups ---------- */
// POST /followups/done   { key }
export const markFollowUpDone = asyncHandler(async (req, res) => {
  const key = text(req.body?.key, 80, 'Key')
  if (!/^(enq|pay|rem|win):[\w:-]+$/.test(key)) bad('That follow-up key is not valid.')
  await Customers.markFollowUpDone(key, req.user?.id)
  res.json({ ok: true })
})

/* ---------- import (admin only) ---------- */
// POST /import   { type: 'people' | 'enquiries', rows: [...] }  -> { imported, skipped }
export const importRows = asyncHandler(async (req, res) => {
  needAdmin(req)
  const { type, rows } = req.body || {}
  if (!Array.isArray(rows) || rows.length === 0) bad('Send at least one row to import.')
  if (rows.length > 2000) bad('Import 2,000 rows or fewer at a time.')
  const clean = rows.filter((r) => r && typeof r === 'object' && !Array.isArray(r))
  if (type === 'people') return res.json(await Customers.importPeople(clean, req.user?.id))
  if (type === 'enquiries') return res.json(await Customers.importEnquiries(clean, req.user?.id))
  return bad('Type must be "people" or "enquiries".')
})