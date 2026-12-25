import crypto from "node:crypto";
import fs from "node:fs";
import { Router } from "express";
import * as inspo from "../../controllers/admin/adminInspoControllers.js";
import { protect, adminOnly } from "../../middlewares/Auth.js";

/* Save as server/routes/adminInspoRoutes.js and mount it in app.js ABOVE the general router:

     import adminInspoRoutes, { publicGalleryRouter } from './routes/adminInspoRoutes.js'
     import path from 'node:path'

     app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')))   // serves the photos
     app.use('/api/admin/inspo', adminInspoRoutes)      // admins only
     app.use('/api/gallery', publicGalleryRouter)        // public: GET /api/gallery/inspo

   Photo upload needs one package:  npm i multer  (without it, only the upload routes are switched off). */

/* ---------------- file upload (optional) ---------------- */
const EXT = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "image/gif": ".gif" };
const MAX_BYTES = 5 * 1024 * 1024;

let multer = null;
try {
  multer = (await import("multer")).default;
} catch {
  console.warn("adminInspoRoutes: multer is not installed, so photo upload is switched off. Run: npm i multer");
}

let upload = null;
if (multer) {
  fs.mkdirSync(inspo.UPLOAD_DIR, { recursive: true });
  upload = multer({
    storage: multer.diskStorage({
      destination: inspo.UPLOAD_DIR,
      // A random name, so nothing the visitor typed ends up in the file name or path.
      filename: (_req, file, cb) => cb(null, `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${EXT[file.mimetype]}`),
    }),
    // A file that is not an image is skipped and reported, instead of failing the whole upload.
    fileFilter: (req, file, cb) => {
      if (EXT[file.mimetype]) return cb(null, true);
      (req.skipped ||= []).push(`${file.originalname} (not a JPG, PNG, WebP or GIF)`);
      return cb(null, false);
    },
    limits: { fileSize: MAX_BYTES, files: 12 },
  });
}

/** Runs multer for one field, then hands the files to the controller as req.files. */
const withUpload = (field, maxFiles) => (req, res, next) => {
  if (!upload) return res.status(501).json({ message: "Photo upload is not set up on the server yet (npm i multer)." });
  const run = maxFiles > 1 ? upload.array(field, maxFiles) : upload.single(field);
  run(req, res, (err) => {
    if (err) {
      const message = err.code === "LIMIT_FILE_SIZE" ? "Each photo must be 5 MB or smaller."
        : err.code === "LIMIT_FILE_COUNT" || err.code === "LIMIT_UNEXPECTED_FILE" ? "You can upload up to 12 photos at a time."
        : err.message || "Upload failed.";
      return res.status(400).json({ message });
    }
    if (req.file) req.files = [req.file];
    next();
  });
};

/* ---------------- admin (login and admin role required) ---------------- */
const router = Router();
router.use(protect, adminOnly);

// Fixed paths first, so they are never read as a photo id
router.get("/options", inspo.options);
router.get("/", inspo.list);
router.post("/upload", withUpload("images", 12), inspo.upload);
router.post("/import", inspo.importRows);
router.post("/bulk", inspo.bulk);
router.post("/swap", inspo.swap);

router.patch("/:id", inspo.update);
router.put("/:id/image", withUpload("image", 1), inspo.replaceImage);
router.delete("/:id", inspo.remove);

export default router;

/* ---------------- public gallery ---------------- */
export const publicGalleryRouter = Router();
publicGalleryRouter.get("/admin/inspo", inspo.publicList);