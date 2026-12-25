import fs from "node:fs";
import path from "node:path";
import * as Inspo from "../../models/admin/adminInspoModels.js";
import { SERVICES, ARTISTS } from "../../config/catalog.js";

/* Request handling for the inspo photos. Save as server/controllers/adminInspoControllers.js.
   Services and artists come from config/catalog.js, the same lists the booking uses, so a photo's
   "Book this look" link always points at a service the booking form knows. */

export const UPLOAD_DIR = path.join(process.cwd(), "uploads", "inspo");
const URL_PREFIX = "/uploads/inspo/";

/* ---------------- helpers ---------------- */
const clean = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const idOf = (v) => { const x = Number(v); return Number.isInteger(x) && x > 0 ? x : null; };
const idList = (v, max = 500) => (Array.isArray(v) ? [...new Set(v.map(idOf))].filter(Boolean).slice(0, max) : []);
const serviceName = (id) => SERVICES.find((s) => s.id === id)?.name || "";
const artistName = (id) => ARTISTS.find((a) => a.id === id)?.name || "";
const titleFromFile = (name) =>
  clean(String(name).replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").replace(/\s+/g, " "), 120).replace(/^./, (c) => c.toUpperCase()) || "Untitled";

const fail = (res, err, label) => {
  if (err.status) return res.status(err.status).json({ message: err.message });
  console.error(`${label}:`, err);
  return res.status(500).json({ message: "Server error. Please try again." });
};

/** Deletes an uploaded file. Only files inside the inspo upload folder can ever be removed. */
async function deleteFile(url) {
  if (typeof url !== "string" || !url.startsWith(URL_PREFIX)) return;
  await fs.promises.unlink(path.join(UPLOAD_DIR, path.basename(url))).catch(() => {});
}

// The file's first bytes must really be an image: the browser's label alone can be faked.
const SIGNATURES = {
  "image/jpeg": (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  "image/png": (b) => b[0] === 0x89 && b.toString("ascii", 1, 4) === "PNG",
  "image/webp": (b) => b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP",
  "image/gif": (b) => b.toString("ascii", 0, 4) === "GIF8",
};
async function looksLikeImage(file) {
  const handle = await fs.promises.open(file.path, "r");
  try {
    const head = Buffer.alloc(12);
    await handle.read(head, 0, 12, 0);
    return Boolean(SIGNATURES[file.mimetype]?.(head));
  } finally {
    await handle.close();
  }
}

/** Checks the fields the editor sends. With partial, only the fields present are checked. */
function parseFields(body, { partial = false } = {}) {
  const d = {};
  const errors = {};
  const has = (k) => body[k] !== undefined;

  if (!partial || has("title")) {
    d.title = clean(body.title, 120);
    if (!d.title) errors.title = "Add a title.";
  }
  if (has("description")) d.description = clean(body.description, 200);
  if (has("alt")) d.alt = clean(body.alt, 200);
  if (has("tags")) {
    const list = Array.isArray(body.tags) ? body.tags : [];
    const seen = new Set();
    d.tags = list.map((t) => clean(t, 30).replace(/^#/, "")).filter((t) => t && !seen.has(t.toLowerCase()) && seen.add(t.toLowerCase())).slice(0, 20);
  }
  if (has("serviceId")) {
    d.serviceId = clean(body.serviceId, 20);
    if (d.serviceId && !SERVICES.some((s) => s.id === d.serviceId)) errors.serviceId = "Choose a service from the list.";
  }
  if (has("artistId")) {
    d.artistId = clean(body.artistId, 20);
    if (d.artistId && !ARTISTS.some((a) => a.id === d.artistId)) errors.artistId = "Choose an artist from the list.";
  }
  if (has("featured")) d.featured = Boolean(body.featured);
  if (has("status")) {
    if (!Inspo.STATUSES.includes(body.status)) errors.status = "Status must be Published or Draft.";
    else d.status = body.status;
  }
  return { data: d, errors };
}

const invalid = (res, errors) => res.status(400).json({ message: Object.values(errors)[0] || "Please check the details.", errors });

/* =====================================================================
   ADMIN
   ===================================================================== */
// GET /options  -> the services and artists the editor offers (same ids the booking form uses)
export const options = (_req, res) => {
  res.json({
    services: SERVICES.map(({ id, name, cat }) => ({ id, name, cat })),
    artists: ARTISTS.map(({ id, name, role }) => ({ id, name, role })),
  });
};

// GET /  -> { items } every photo in the saved (manual) order; the page does the searching and sorting
export const list = async (_req, res) => {
  try { res.json({ items: await Inspo.list() }); } catch (err) { fail(res, err, "inspo list"); }
};

// POST /upload  (multipart, field "images")  -> new photos, saved as drafts
export const upload = async (req, res) => {
  const files = req.files || [];
  const skipped = [...(req.skipped || [])];
  const items = [];
  const keep = [];
  try {
    for (const f of files) {
      if (await looksLikeImage(f)) {
        items.push({ title: titleFromFile(f.originalname), image: `${URL_PREFIX}${f.filename}`, status: "Draft" });
        keep.push(f);
      } else {
        skipped.push(`${f.originalname} (not a real image)`);
        await fs.promises.unlink(f.path).catch(() => {});
      }
    }
    if (!items.length) return res.status(400).json({ message: "Choose at least one JPG, PNG, WebP or GIF image.", skipped });
    res.status(201).json({ items: await Inspo.createMany(items, req.user.id), skipped });
  } catch (err) {
    await Promise.all(keep.map((f) => fs.promises.unlink(f.path).catch(() => {}))); // do not leave files without a record
    fail(res, err, "inspo upload");
  }
};

// PATCH /:id  { title?, description?, alt?, tags?, serviceId?, artistId?, featured?, status? }
export const update = async (req, res) => {
  try {
    const id = idOf(req.params.id);
    if (!id) return res.status(400).json({ message: "Invalid photo." });
    const { data, errors } = parseFields(req.body, { partial: true });
    if (Object.keys(errors).length) return invalid(res, errors);
    const photo = await Inspo.update(id, data);
    if (!photo) return res.status(404).json({ message: "Photo not found." });
    res.json(photo);
  } catch (err) { fail(res, err, "inspo update"); }
};

// PUT /:id/image  (multipart, field "image")  -> keeps every detail, swaps only the picture
export const replaceImage = async (req, res) => {
  const file = (req.files || [])[0];
  try {
    const id = idOf(req.params.id);
    if (!id) { if (file) await fs.promises.unlink(file.path).catch(() => {}); return res.status(400).json({ message: "Invalid photo." }); }
    if (!file) return res.status(400).json({ message: "Choose a JPG, PNG, WebP or GIF image.", skipped: req.skipped || [] });
    if (!(await looksLikeImage(file))) {
      await fs.promises.unlink(file.path).catch(() => {});
      return res.status(400).json({ message: "That file is not a real image." });
    }
    const { photo, oldImage } = await Inspo.setImage(id, `${URL_PREFIX}${file.filename}`);
    await deleteFile(oldImage);
    res.json(photo);
  } catch (err) {
    if (file) await fs.promises.unlink(file.path).catch(() => {});
    fail(res, err, "inspo replaceImage");
  }
};

// DELETE /:id
export const remove = async (req, res) => {
  try {
    const id = idOf(req.params.id);
    if (!id) return res.status(400).json({ message: "Invalid photo." });
    const images = await Inspo.remove([id]);
    await Promise.all(images.map(deleteFile));
    res.status(204).end();
  } catch (err) { fail(res, err, "inspo remove"); }
};

// POST /bulk  { action: "publish" | "draft" | "feature" | "unfeature" | "tag" | "delete", ids: [..], tag? }
export const bulk = async (req, res) => {
  try {
    const ids = idList(req.body.ids);
    const action = req.body.action;
    if (!ids.length) return res.status(400).json({ message: "Select at least one photo." });
    if (!["publish", "draft", "feature", "unfeature", "tag", "delete"].includes(action)) return res.status(400).json({ message: "Unknown action." });

    if (action === "delete") {
      const images = await Inspo.remove(ids);
      await Promise.all(images.map(deleteFile));
      return res.json({ count: images.length || ids.length });
    }
    let tag = "";
    if (action === "tag") {
      tag = clean(req.body.tag, 30).replace(/^#/, "");
      if (!tag) return res.status(400).json({ message: "Type the tag to add." });
    }
    res.json({ count: await Inspo.bulk(action, ids, tag) });
  } catch (err) { fail(res, err, "inspo bulk"); }
};

// POST /swap  { a, b }  -> two photos trade places in the manual order
export const swap = async (req, res) => {
  try {
    const a = idOf(req.body.a);
    const b = idOf(req.body.b);
    if (!a || !b || a === b) return res.status(400).json({ message: "Choose two different photos." });
    await Inspo.swap(a, b);
    res.json({ ok: true });
  } catch (err) { fail(res, err, "inspo swap"); }
};

// POST /import  { rows: [{ title, description, image, tags, serviceId, featured, status }] }  (links only, no files)
export const importRows = async (req, res) => {
  try {
    const rows = Array.isArray(req.body.rows) ? req.body.rows.slice(0, 200) : [];
    if (!rows.length) return res.status(400).json({ message: "There is nothing to import." });
    const items = rows.map((r) => {
      const { data } = parseFields({ ...r, serviceId: SERVICES.some((s) => s.id === r.serviceId) ? r.serviceId : "" });
      const image = clean(r.image, 500);
      const okImage = /^https?:\/\/\S+$/.test(image) && !image.includes("..");
      return { ...data, title: data.title || "Untitled", image: okImage ? image : "", status: Inspo.STATUSES.includes(r.status) ? r.status : "Draft" };
    });
    const made = await Inspo.createMany(items, req.user.id);
    res.status(201).json({ count: made.length });
  } catch (err) { fail(res, err, "inspo import"); }
};

/* =====================================================================
   PUBLIC  (what the website shows: published photos only, no login)
   ===================================================================== */
// GET /api/gallery/inspo
export const publicList = async (_req, res) => {
  try {
    const items = await Inspo.list({ publishedOnly: true });
    res.json({
      items: items.map((p) => ({
        id: p.id,
        title: p.title,
        description: p.description,
        alt: p.alt || p.title,
        image: p.image,
        tags: p.tags,
        featured: p.featured,
        service: p.serviceId ? { id: p.serviceId, name: serviceName(p.serviceId) } : null,
        artist: p.artistId ? { id: p.artistId, name: artistName(p.artistId) } : null,
      })),
    });
  } catch (err) { fail(res, err, "inspo publicList"); }
};