/* In-memory data layer for the inspo feature. No database needed: it starts with a few sample
   looks and keeps everything in memory (it resets when the server restarts).

   Every function is async and returns plain objects, so when you add your database later you
   only rewrite the function bodies in this file. The controller and routes stay the same. */

const MAX_LIMIT = 60;

// Sample data. Replace with your real catalog (same fields as the frontend LOOKS.nails).
const SEED = [
  { lookId: 'n1', name: 'Rose Chrome', finish: 'chrome', featured: true, featuredOrder: 0 },
  { lookId: 'n2', name: 'Milky Glaze', finish: 'glossy', featured: true, featuredOrder: 1 },
  { lookId: 'n3', name: 'Berry French', finish: 'glossy', featured: true, featuredOrder: 2 },
  { lookId: 'n4', name: 'Midnight Matte', finish: 'matte', featured: true, featuredOrder: 3 },
  { lookId: 'n5', name: 'Gold Fleck', finish: 'glitter', featured: true, featuredOrder: 4 },
  { lookId: 'n6', name: 'Cat Eye Plum', finish: 'cat-eye', featured: false, featuredOrder: 0 },
  { lookId: 'n7', name: 'Nude Almond', finish: 'matte', featured: false, featuredOrder: 0 },
];

const looks = new Map(); // lookId -> look
const favourites = new Map(); // visitorId -> Set of lookIds (insertion order)

const now = () => new Date().toISOString();

SEED.forEach((s) => {
  looks.set(s.lookId, { category: 'nails', art: {}, featured: false, featuredOrder: 0, active: true, saves: 0, createdAt: now(), updatedAt: now(), ...s });
});

// Same shape the frontend catalog uses: { id, name, finish, ...art }
const toLook = (l) => ({ ...l.art, id: l.lookId, category: l.category, name: l.name, finish: l.finish, featured: l.featured, saves: l.saves });

const favList = (visitorId) => [...(favourites.get(visitorId) || [])].reverse(); // newest first

/* ---------- looks ---------- */

export async function listLooks({ category = 'nails', finish, q, page = 1, limit = 24 } = {}) {
  page = Math.max(parseInt(page, 10) || 1, 1);
  limit = Math.min(Math.max(parseInt(limit, 10) || 24, 1), MAX_LIMIT);
  const term = q ? String(q).slice(0, 60).toLowerCase() : '';

  const all = [...looks.values()]
    .filter((l) => l.active && l.category === category)
    .filter((l) => !finish || l.finish === finish)
    .filter((l) => !term || l.name.toLowerCase().includes(term))
    .sort((a, b) => Number(b.featured) - Number(a.featured) || b.saves - a.saves || b.createdAt.localeCompare(a.createdAt));

  return { looks: all.slice((page - 1) * limit, page * limit).map(toLook), page, limit, total: all.length, pages: Math.ceil(all.length / limit) };
}

export async function featuredLooks({ category = 'nails', limit = 5 } = {}) {
  limit = Math.min(Math.max(parseInt(limit, 10) || 5, 1), 12);
  return [...looks.values()]
    .filter((l) => l.active && l.featured && l.category === category)
    .sort((a, b) => a.featuredOrder - b.featuredOrder)
    .slice(0, limit)
    .map(toLook);
}

export async function getLook(lookId) {
  const l = looks.get(lookId);
  return l && l.active ? toLook(l) : null;
}

const EDITABLE = ['category', 'name', 'finish', 'art', 'featured', 'featuredOrder', 'active'];
const pick = (obj) => Object.fromEntries(Object.entries(obj || {}).filter(([k]) => EDITABLE.includes(k)));

export async function createLook(data) {
  const { lookId, name, finish } = data || {};
  if (!lookId || !name || !finish) return { error: 'invalid' };
  if (looks.has(String(lookId))) return { error: 'duplicate' };
  const l = { category: 'nails', art: {}, featured: false, featuredOrder: 0, active: true, saves: 0, createdAt: now(), updatedAt: now(), ...pick(data), lookId: String(lookId) };
  looks.set(l.lookId, l);
  return { look: toLook(l) };
}

export async function updateLook(lookId, data) {
  const l = looks.get(lookId);
  if (!l) return null;
  Object.assign(l, pick(data), { updatedAt: now() });
  return toLook(l);
}

export async function deleteLook(lookId) {
  if (!looks.delete(lookId)) return false;
  favourites.forEach((set) => set.delete(lookId));
  return true;
}

/* ---------- favourites (per anonymous visitor) ---------- */

export async function getFavourites(visitorId) {
  return favList(visitorId);
}

// Returns null when the look does not exist, otherwise { saved, favs }
export async function toggleFavourite(visitorId, lookId) {
  const l = looks.get(lookId);
  if (!l || !l.active) return null;
  if (!favourites.has(visitorId)) favourites.set(visitorId, new Set());
  const set = favourites.get(visitorId);
  let saved;
  if (set.has(lookId)) { set.delete(lookId); l.saves = Math.max(0, l.saves - 1); saved = false; }
  else { set.add(lookId); l.saves += 1; saved = true; }
  return { saved, favs: favList(visitorId) };
}

// Merge favourites that were saved in the browser (localStorage) into the server
export async function syncFavourites(visitorId, ids) {
  if (!favourites.has(visitorId)) favourites.set(visitorId, new Set());
  const set = favourites.get(visitorId);
  [...new Set((ids || []).map(String))].slice(0, 200).forEach((id) => {
    const l = looks.get(id);
    if (l && l.active && !set.has(id)) { set.add(id); l.saves += 1; }
  });
  return favList(visitorId);
}