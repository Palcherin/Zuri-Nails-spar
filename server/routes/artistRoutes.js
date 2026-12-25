import { Router } from "express";
import { requireAdmin } from "../middlewares/requireRole.js";
import * as c from "../controllers/artistControllers.js";

const router = Router();

/** Express 4 does not catch rejected promises from async handlers; forward them to errorHandler. */
const h = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/* ---------- ADMIN (declared first so "admin" is never read as a :slug) ---------- */
const admin = Router();
admin.use(requireAdmin);
admin.get("/", h(c.listAllArtists));
admin.post("/", h(c.createArtist));
admin.put("/:slug", h(c.updateArtist));        // also use this to re-activate: { "isActive": true }
admin.delete("/:slug", h(c.deactivateArtist)); // soft delete
router.use("/admin", admin);

/* ---------- PUBLIC (used by TeamPage.jsx and the booking page) ---------- */
router.get("/", h(c.getArtists));        // GET /api/artists?field=nails
router.get("/fields", h(c.getFields));   // filter chips
router.get("/:slug", h(c.getArtist));    // validate ?artist=<id> on the booking page

export default router;