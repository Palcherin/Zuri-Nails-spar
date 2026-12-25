import express from "express";
import rateLimit from "express-rate-limit";
import {
  createMessage,
  listMessages,
  getStats,
  getMessage,
  updateMessage,
  deleteMessage,
} from "../controllers/contactControllers.js";
// Same auth middleware as the gift card routes.
import { protect, adminOnly } from "../middlewares/Auth.js";

const router = express.Router();

// Limits spam from the public form: 5 messages per IP every 15 minutes.
const sendLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: { message: "Too many messages. Please try again later, or call us." },
});

/* Public */
router.post("/", sendLimiter, createMessage);

/* Staff / admin (declare fixed paths before "/:id") */
router.get("/stats", protect, adminOnly, getStats);
router.get("/", protect, adminOnly, listMessages);
router.get("/:id", protect, adminOnly, getMessage);
router.patch("/:id", protect, adminOnly, updateMessage);
router.delete("/:id", protect, adminOnly, deleteMessage);

export default router;