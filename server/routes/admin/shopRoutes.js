import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { Router } from "express";
import * as shop from "../../controllers/admin/shopControllers.js";
import { protect, adminOnly, staffOrAdmin } from "../../middlewares/Auth.js";

/* Save as server/routes/shopRoutes.js and mount it in app.js ABOVE the general router:

     import shopRoutes, { publicShopRouter } from './routes/shopRoutes.js'
     import path from 'node:path'

     app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')))   // serves product images
     app.use('/api/admin/shop', shopRoutes)         // admin and staff (login required)
     app.use('/api/shop', publicShopRouter)         // the public shop (no login)

   Who can do what:
     staff and admins  read products, categories and stock, adjust stock, see and move orders, record an order
     admins only       add, edit, archive and delete products and categories, upload images

   Image upload needs one package:  npm i multer   (without it, only the upload route is switched off) */

/* ---------------- image upload (optional) ---------------- */
const UPLOAD_DIR = path.join(process.cwd(), "uploads", "shop");
const EXT = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp" };
const MAX_BYTES = 5 * 1024 * 1024;

let multer = null;
try {
  multer = (await import("multer")).default;
} catch {
  console.warn("shopRoutes: multer is not installed, so product image upload is switched off. Run: npm i multer");
}

// The file's first bytes must really be a JPEG, PNG or WebP: the browser's label alone can be faked.
const SIGNATURES = {
  "image/jpeg": (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  "image/png": (b) => b[0] === 0x89 && b.toString("ascii", 1, 4) === "PNG",
  "image/webp": (b) => b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP",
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

let upload = null;
if (multer) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  upload = multer({
    storage: multer.diskStorage({
      destination: UPLOAD_DIR,
      // A random name, so nothing the visitor typed ends up in the file name or path.
      filename: (_req, file, cb) => cb(null, `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${EXT[file.mimetype]}`),
    }),
    fileFilter: (_req, file, cb) => (EXT[file.mimetype] ? cb(null, true) : cb(new Error("Only JPG, PNG or WebP images are allowed."))),
    limits: { fileSize: MAX_BYTES, files: 8 },
  });
}

// POST /uploads  (form field "images", up to 8 files)  ->  { urls: ["/uploads/shop/..."] }
const uploadImages = (req, res) => {
  if (!upload) return res.status(501).json({ message: "Image upload is not set up on the server yet (npm i multer)." });
  upload.array("images", 8)(req, res, async (err) => {
    if (err) return res.status(400).json({ message: err.code === "LIMIT_FILE_SIZE" ? "Each image must be 5 MB or smaller." : err.message || "Upload failed." });
    const urls = [];
    for (const file of req.files || []) {
      try {
        if (await looksLikeImage(file)) urls.push(`/uploads/shop/${file.filename}`);
        else await fs.promises.unlink(file.path);
      } catch (e) {
        console.error("uploadImages:", e);
      }
    }
    if (!urls.length) return res.status(400).json({ message: "Choose at least one JPG, PNG or WebP image." });
    res.status(201).json({ urls });
  });
};

/* ---------------- admin and staff ---------------- */
const router = Router();
router.use(protect);

router.get("/summary", staffOrAdmin, shop.summary);

// Categories
router.get("/categories", staffOrAdmin, shop.listCategories);
router.post("/categories", adminOnly, shop.createCategory);
router.put("/categories/:id", adminOnly, shop.updateCategory);
router.post("/categories/:id/move", adminOnly, shop.moveCategory);
router.delete("/categories/:id", adminOnly, shop.deleteCategory);

// Products
router.get("/products", staffOrAdmin, shop.listProducts);
router.post("/products", adminOnly, shop.createProduct);
router.get("/products/:id", staffOrAdmin, shop.getProduct);
router.put("/products/:id", adminOnly, shop.updateProduct);
router.patch("/products/:id/status", adminOnly, shop.setProductStatus);
router.delete("/products/:id", adminOnly, shop.deleteProduct);
router.post("/uploads", adminOnly, uploadImages);

// Stock
router.get("/stock", staffOrAdmin, shop.listStock);
router.get("/stock/log", staffOrAdmin, shop.listStockLog);
router.post("/stock/adjust", staffOrAdmin, shop.adjustStock);

// Orders
router.get("/orders", staffOrAdmin, shop.listOrders);
router.post("/orders", staffOrAdmin, shop.createOrder);
router.get("/orders/:id", staffOrAdmin, shop.getOrder);
router.post("/orders/:id/advance", staffOrAdmin, shop.advanceOrder);
router.post("/orders/:id/cancel", staffOrAdmin, shop.cancelOrder);

export default router;

/* ---------------- public shop ---------------- */
export const publicShopRouter = Router();
publicShopRouter.get("/categories", shop.publicCategories);
publicShopRouter.get("/products", shop.publicProducts);
publicShopRouter.get("/products/:id", shop.publicProduct);