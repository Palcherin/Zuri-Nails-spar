import * as M from '../../models/admin/adminServices.js'

const wrap = (fn) => (req, res) => fn(req, res).catch((err) => {
  console.error('[services]', err)
  res.status(500).json({ message: 'Something went wrong on the server.' })
})
const bad = (res, message, code = 400) => res.status(code).json({ message })

export const getBundle = wrap(async (_req, res) => {
  res.json(await M.getAdminBundle())
})

export const createService = wrap(async (req, res) => {
  const result = await M.createService(req.body)
  if (result.error) return bad(res, result.error)
  res.status(201).json(result)
})

export const updateService = wrap(async (req, res) => {
  const result = await M.updateService(req.params.id, req.body)
  if (result.notFound) return bad(res, 'Service not found', 404)
  if (result.error) return bad(res, result.error)
  res.json(result)
})

export const reorderServices = wrap(async (req, res) => {
  const result = await M.reorderServices(req.body?.ids)
  if (result.error) return bad(res, result.error)
  res.json(result)
})

export const deleteService = wrap(async (req, res) => {
  const result = await M.deleteService(req.params.id)
  if (result.notFound) return bad(res, 'Service not found', 404)
  if (result.error) return bad(res, result.error)
  res.json({ ok: true })
})

export const createCategory = wrap(async (req, res) => {
  const result = await M.createCategory(req.body)
  if (result.error) return bad(res, result.error)
  res.status(201).json(result)
})

export const updateCategory = wrap(async (req, res) => {
  const result = await M.updateCategory(req.params.id, req.body)
  if (result.notFound) return bad(res, 'Category not found', 404)
  if (result.error) return bad(res, result.error)
  res.json(result)
})

export const reorderCategories = wrap(async (req, res) => {
  const result = await M.reorderCategories(req.body?.ids)
  if (result.error) return bad(res, result.error)
  res.json(result)
})

export const deleteCategory = wrap(async (req, res) => {
  const result = await M.deleteCategory(req.params.id, req.body?.moveTo || req.query.moveTo)
  if (result.notFound) return bad(res, 'Category not found', 404)
  if (result.error) return bad(res, result.error)
  res.json({ ok: true })
})

export const createAddon = wrap(async (req, res) => {
  const result = await M.createAddon(req.body)
  if (result.error) return bad(res, result.error)
  res.status(201).json(result)
})

export const updateAddon = wrap(async (req, res) => {
  const result = await M.updateAddon(req.params.id, req.body)
  if (result.notFound) return bad(res, 'Add-on not found', 404)
  if (result.error) return bad(res, result.error)
  res.json(result)
})

export const deleteAddon = wrap(async (req, res) => {
  const result = await M.deleteAddon(req.params.id)
  if (result.notFound) return bad(res, 'Add-on not found', 404)
  res.json({ ok: true })
})
