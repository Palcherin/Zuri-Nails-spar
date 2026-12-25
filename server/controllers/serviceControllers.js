import * as Services from '../models/Service.js'

const handle = (fn) => async (req, res, next) => {
  try {
    await fn(req, res)
  } catch (err) {
    next(err)
  }
}

const fail = (res, status, message) => res.status(status).json({ success: false, message })

// GET /api/services?category=nails  (public) -> { success, services, categories }
export const getPublicServices = handle(async (req, res) => {
  const [services, categories] = await Promise.all([
    Services.listServices({ category: req.query.category }),
    Services.listCategories(),
  ])
  res.json({ success: true, services, categories })
})

// GET /api/services/menu  (public) -> grouped categories for /services, navbar and pricing
export const getPublicMenu = handle(async (_req, res) => {
  const [menu, addons] = await Promise.all([
    Services.listMenu(),
    Services.listAddons(),
  ])
  res.json({ success: true, categories: menu, addons })
})

// GET /api/services/menu/:slug  (public)
export const getPublicMenuCategory = handle(async (req, res) => {
  const category = await Services.getMenuCategory(req.params.slug)
  if (!category || !category.visible) return fail(res, 404, 'Service not found')
  res.json({ success: true, category })
})

// GET /api/services/all  (admin)
export const getAllServices = handle(async (_req, res) => {
  res.json({ success: true, services: await Services.listServices({ includeInactive: true }) })
})

export const getService = handle(async (req, res) => {
  const service = await Services.getService(req.params.id)
  if (!service) return fail(res, 404, 'Service not found')
  res.json({ success: true, service })
})

export const createService = handle(async (req, res) => {
  const result = await Services.createService(req.body)
  if (result.error) return fail(res, 400, result.error)
  res.status(201).json({ success: true, service: result.service })
})

export const updateService = handle(async (req, res) => {
  const result = await Services.updateService(req.params.id, req.body)
  if (result.notFound) return fail(res, 404, 'Service not found')
  if (result.error) return fail(res, 400, result.error)
  res.json({ success: true, service: result.service })
})

export const reorderServices = handle(async (req, res) => {
  const result = await Services.reorderServices(req.body?.ids)
  if (result.error) return fail(res, 400, result.error)
  res.json({ success: true, services: result.services })
})

export const deleteService = handle(async (req, res) => {
  const result = await Services.deleteService(req.params.id)
  if (result.notFound) return fail(res, 404, 'Service not found')
  if (result.error) return fail(res, 400, result.error)
  res.json({ success: true, message: 'Service deleted' })
})
