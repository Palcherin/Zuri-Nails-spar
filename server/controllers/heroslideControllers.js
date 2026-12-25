import * as Hero from '../models/heroslide.js';

const handle = (fn) => async (req, res, next) => {
  try {
    await fn(req, res);
  } catch (err) {
    next(err);
  }
};

const fail = (res, status, message) => res.status(status).json({ success: false, message });

// GET /api/hero-slides  (public) -> { success, slides } in the shape the Hero component reads
export const getPublicSlides = handle(async (_req, res) => {
  res.json({ success: true, slides: await Hero.listSlides() });
});

// GET /api/hero-slides/all  (admin) -> includes hidden slides
export const getAllSlides = handle(async (_req, res) => {
  res.json({ success: true, slides: await Hero.listSlides({ includeInactive: true }) });
});

// GET /api/hero-slides/:id  (admin)
export const getSlide = handle(async (req, res) => {
  const slide = await Hero.getSlide(req.params.id);
  if (!slide) return fail(res, 404, 'Slide not found');
  res.json({ success: true, slide });
});

// POST /api/hero-slides  (admin)  body: { title, subtitle?, tag?, cta?, link?, image?, bg_color?, accent?, look_name?, look_shape?, look_finish?, look_colors?, active? }
export const createSlide = handle(async (req, res) => {
  const result = await Hero.createSlide(req.body);
  if (result.error) return fail(res, 400, result.error);
  res.status(201).json({ success: true, slide: result.slide });
});

// PATCH /api/hero-slides/:id  (admin)
export const updateSlide = handle(async (req, res) => {
  const result = await Hero.updateSlide(req.params.id, req.body);
  if (result.notFound) return fail(res, 404, 'Slide not found');
  if (result.error) return fail(res, 400, result.error);
  res.json({ success: true, slide: result.slide });
});

// PUT /api/hero-slides/reorder  (admin)  body: { ids: [3, 1, 2, 4] }
export const reorderSlides = handle(async (req, res) => {
  const result = await Hero.reorderSlides(req.body?.ids);
  if (result.error) return fail(res, 400, result.error);
  res.json({ success: true, slides: result.slides });
});

// DELETE /api/hero-slides/:id  (admin)
export const deleteSlide = handle(async (req, res) => {
  const ok = await Hero.deleteSlide(req.params.id);
  if (!ok) return fail(res, 404, 'Slide not found');
  res.json({ success: true, message: 'Slide deleted' });
});