import { Artist, FIELDS } from "../models/artistModel.js";
import { httpError } from "../models/Giftcards.js";

const FIELD_KEYS = FIELDS.map(([k]) => k);
const RESERVED = ["any", "admin", "fields"];

/* ---------- helpers ---------- */
const ok = (res, data, status = 200) => res.status(status).json({ success: true, data });
const str = (v, max = 500) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const int = (v) => (v !== "" && v !== null && Number.isInteger(Number(v)) ? Number(v) : NaN);
const slugify = (s) =>
  s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);

const list = (v, { max, itemMax }) => {
  if (!Array.isArray(v)) throw httpError(400, "Expected a list of text values");
  const out = [...new Set(v.map((x) => str(x, itemMax)).filter(Boolean))];
  if (out.length > max) throw httpError(400, `At most ${max} items allowed`);
  return out;
};

const parseFields = (v) => {
  const f = list(v, { max: 2, itemMax: 20 });
  if (f.length < 1 || f.length > 2 || !f.every((x) => FIELD_KEYS.includes(x))) {
    throw httpError(400, `fields must be one or two of: ${FIELD_KEYS.join(", ")}`);
  }
  return f;
};

/** Image is a site path ('/team/amani.jpg'), an https URL, or '' (frontend then shows initials). */
const parseImage = (v) => {
  const img = str(v, 500);
  if (img && !/^(\/[\w./-]+|https:\/\/\S+)$/.test(img)) throw httpError(400, "image must be a /path or https URL");
  return img;
};

const parseYears = (v) => {
  const n = int(v);
  if (!(n >= 0 && n <= 60)) throw httpError(400, "years must be between 0 and 60");
  return n;
};
const parsePrice = (v) => {
  const n = int(v);
  if (!(n > 0 && n <= 1000000)) throw httpError(400, "from must be a positive whole number (KES)");
  return n;
};

/* ================= PUBLIC ================= */

// GET /artists?field=nails
export const getArtists = async (req, res) => {
  const field = req.query.field;
  if (field && field !== "all" && !FIELD_KEYS.includes(field)) throw httpError(400, "Unknown field");
  ok(res, await Artist.listPublic({ field: field === "all" ? undefined : field }));
};

// GET /artists/fields  -> filter chips: [{ id, label }]
export const getFields = (req, res) => ok(res, FIELDS.map(([id, label]) => ({ id, label })));

// GET /artists/:slug  (used by the booking page to validate ?artist=<id>)
export const getArtist = async (req, res) => {
  const artist = await Artist.findBySlug(str(req.params.slug, 40).toLowerCase());
  if (!artist) throw httpError(404, "Artist not found");
  ok(res, artist);
};

/* ================= ADMIN ================= */

export const listAllArtists = async (req, res) => ok(res, await Artist.listAll());

export const createArtist = async (req, res) => {
  const b = req.body;
  const name = str(b.name, 120);
  const role = str(b.role, 120);
  if (!name || !role) throw httpError(400, "name and role are required");

  const slug = slugify(str(b.id, 40) || name.split(" ")[0]);
  if (slug.length < 2 || RESERVED.includes(slug)) throw httpError(400, "Invalid or reserved artist id");

  ok(res, await Artist.create({
    slug,
    name,
    role,
    fields: parseFields(b.fields),
    image: parseImage(b.image ?? ""),
    years: b.years === undefined ? 0 : parseYears(b.years),
    bio: str(b.bio, 1000),
    specialties: b.specialties === undefined ? [] : list(b.specialties, { max: 8, itemMax: 60 }),
    languages: b.languages === undefined ? [] : list(b.languages, { max: 6, itemMax: 30 }),
    days: str(b.days, 60),
    from: parsePrice(b.from),
    sortOrder: b.sortOrder === undefined ? 0 : int(b.sortOrder) || 0,
  }), 201);
};

export const updateArtist = async (req, res) => {
  const b = req.body;
  const has = (k) => b[k] !== undefined;
  const artist = await Artist.update(str(req.params.slug, 40).toLowerCase(), {
    name: has("name") ? str(b.name, 120) || undefined : undefined,
    role: has("role") ? str(b.role, 120) || undefined : undefined,
    fields: has("fields") ? parseFields(b.fields) : undefined,
    image: has("image") ? parseImage(b.image) : undefined,
    years: has("years") ? parseYears(b.years) : undefined,
    bio: has("bio") ? str(b.bio, 1000) : undefined,
    specialties: has("specialties") ? list(b.specialties, { max: 8, itemMax: 60 }) : undefined,
    languages: has("languages") ? list(b.languages, { max: 6, itemMax: 30 }) : undefined,
    days: has("days") ? str(b.days, 60) : undefined,
    from: has("from") ? parsePrice(b.from) : undefined,
    isActive: has("isActive") ? !!b.isActive : undefined,
    sortOrder: has("sortOrder") ? int(b.sortOrder) || 0 : undefined,
  });
  if (!artist) throw httpError(404, "Artist not found");
  ok(res, artist);
};

export const deactivateArtist = async (req, res) => {
  if (!(await Artist.deactivate(str(req.params.slug, 40).toLowerCase()))) throw httpError(404, "Artist not found");
  ok(res, { deactivated: true });
};