import * as Services from '../models/Service.js';

const handle = (fn) => async (req, res, next) => {
  try {
    await fn(req, res);
  } catch (err) {
    next(err);
  }
};

const fail = (res, status, message) => res.status(status).json({ success: false, message });

// GET /api/services?category=nails  (public) -> { success, services }
// Each service has name, note and price ("KES 1,500"), the fields the Pricing list prints.
export const getPublicServices = handle(async (req, res) => {
  res.json({ success: true, services: await Services.listServices({ category: req.query.category }) });
});

// GET /api/services/all  (admin) -> includes hidden services
export const getAllServices = handle(async (_req, res) => {
  res.json({ success: true, services: await Services.listServices({ includeInactive: true }) });
});

// GET /api/services/:id  (admin)
export const getService = handle(async (req, res) => {
  const service = await Services.getService(req.params.id);
  if (!service) return fail(res, 404, 'Service not found');
  res.json({ success: true, service });
});

// POST /api/services  (admin)  body: { name, price_amount, note?, category?, duration_min?, active? }
export const createService = handle(async (req, res) => {
  const result = await Services.createService(req.body);
  if (result.error) return fail(res, 400, result.error);
  res.status(201).json({ success: true, service: result.service });
});

// PATCH /api/services/:id  (admin)
export const updateService = handle(async (req, res) => {
  const result = await Services.updateService(req.params.id, req.body);
  if (result.notFound) return fail(res, 404, 'Service not found');
  if (result.error) return fail(res, 400, result.error);
  res.json({ success: true, service: result.service });
});

// PUT /api/services/reorder  (admin)  body: { ids: [3, 1, 2, ...] }
export const reorderServices = handle(async (req, res) => {
  const result = await Services.reorderServices(req.body?.ids);
  if (result.error) return fail(res, 400, result.error);
  res.json({ success: true, services: result.services });
});

// DELETE /api/services/:id  (admin)
export const deleteService = handle(async (req, res) => {
  const ok = await Services.deleteService(req.params.id);
  if (!ok) return fail(res, 404, 'Service not found');
  res.json({ success: true, message: 'Service deleted' });
});