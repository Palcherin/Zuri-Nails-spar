import * as Inspo from '../models/inspoReview.js';

const handle = (fn) => async (req, res, next) => {
  try {
    await fn(req, res);
  } catch (err) {
    next(err);
  }
};

/* ---------- Public: looks ---------- */

// GET /api/inspo?category=nails&finish=chrome&q=rose&page=1&limit=24
export const listLooks = handle(async (req, res) => {
  res.json(await Inspo.listLooks(req.query));
});

// GET /api/inspo/featured?limit=5  (the home page teaser; the first one is the big tile)
export const featuredLooks = handle(async (req, res) => {
  res.json({ looks: await Inspo.featuredLooks(req.query) });
});

// GET /api/inspo/:lookId
export const getLook = handle(async (req, res) => {
  const look = await Inspo.getLook(req.params.lookId);
  if (!look) return res.status(404).json({ message: 'Look not found' });
  res.json({ look });
});

/* ---------- Public: favourites ---------- */

// GET /api/inspo/favourites -> { favs: ['n2', 'n7'] }
export const getFavourites = handle(async (req, res) => {
  res.json({ favs: await Inspo.getFavourites(req.visitorId) });
});

// POST /api/inspo/favourites/:lookId/toggle -> { saved, favs }
export const toggleFavourite = handle(async (req, res) => {
  const result = await Inspo.toggleFavourite(req.visitorId, req.params.lookId);
  if (!result) return res.status(404).json({ message: 'Look not found' });
  res.json(result);
});

// POST /api/inspo/favourites/sync  body: { favs: ['n2', 'n3'] }
export const syncFavourites = handle(async (req, res) => {
  const ids = Array.isArray(req.body?.favs) ? req.body.favs : [];
  res.json({ favs: await Inspo.syncFavourites(req.visitorId, ids) });
});

/* ---------- Admin: manage looks ---------- */

// POST /api/inspo  body: { lookId, name, finish, art?, category?, featured?, featuredOrder? }
export const createLook = handle(async (req, res) => {
  const result = await Inspo.createLook(req.body);
  if (result.error === 'invalid') return res.status(400).json({ message: 'lookId, name and finish are required' });
  if (result.error === 'duplicate') return res.status(409).json({ message: 'A look with that lookId already exists' });
  res.status(201).json({ look: result.look });
});

// PATCH /api/inspo/:lookId
export const updateLook = handle(async (req, res) => {
  const look = await Inspo.updateLook(req.params.lookId, req.body);
  if (!look) return res.status(404).json({ message: 'Look not found' });
  res.json({ look });
});

// DELETE /api/inspo/:lookId
export const deleteLook = handle(async (req, res) => {
  const ok = await Inspo.deleteLook(req.params.lookId);
  if (!ok) return res.status(404).json({ message: 'Look not found' });
  res.json({ message: 'Look deleted' });
});