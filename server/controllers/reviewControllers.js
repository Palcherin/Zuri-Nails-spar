import * as Reviews from '../models/Review.js';

const handle = (fn) => async (req, res, next) => {
  try {
    await fn(req, res);
  } catch (err) {
    next(err);
  }
};

const fail = (res, status, message) => res.status(status).json({ success: false, message });

// GET /api/reviews  (public) -> { success, reviews } in the shape the Review component reads
export const getPublicReviews = handle(async (_req, res) => {
  res.json({ success: true, reviews: await Reviews.listPublished() });
});

// POST /api/reviews  (public)  body: { name, rating, comment, service? } -> { success, review }
export const createReview = handle(async (req, res) => {
  const result = await Reviews.createReview(req.body);
  if (result.error) return fail(res, 400, result.error);
  if (result.duplicate) return fail(res, 409, 'You have already posted this review.');
  res.status(201).json({ success: true, review: result.review });
});

// GET /api/reviews/all  (admin) -> includes hidden reviews
export const getAllReviews = handle(async (_req, res) => {
  res.json({ success: true, reviews: await Reviews.listAll() });
});

// PATCH /api/reviews/:id  (admin)  body: { status: 'published' | 'hidden' }
export const updateReviewStatus = handle(async (req, res) => {
  const result = await Reviews.setStatus(req.params.id, req.body?.status);
  if (result.notFound) return fail(res, 404, 'Review not found');
  if (result.error) return fail(res, 400, result.error);
  res.json({ success: true, review: result.review });
});

// DELETE /api/reviews/:id  (admin)
export const deleteReview = handle(async (req, res) => {
  const ok = await Reviews.deleteReview(req.params.id);
  if (!ok) return fail(res, 404, 'Review not found');
  res.json({ success: true, message: 'Review deleted' });
});