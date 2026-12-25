import { Router } from "express";
import { protect, staffOrAdmin } from "../middlewares/Auth.js";
import * as c from "../controllers/BookingControllers.js";

const router = Router();

/** Express 4 does not catch rejected promises from async handlers; forward them to errorHandler. */
const h = (name) => (req, res, next) => {
  const fn = c[name];
  if (typeof fn !== "function") {
    return next(new Error(`Route handler "${name}" is missing from BookingControllers.js`));
  }
  return Promise.resolve(fn(req, res, next)).catch(next);
};

/* ---------- PUBLIC (used by BookingFlow.jsx) ---------- */
router.get("/availability", h("getAvailability"));   // before /:ref so it is not read as a ref
router.post("/", h("createBooking"));
router.get("/:ref", h("getBooking"));
router.post("/:ref/pay", h("startPayment"));
router.post("/:ref/confirm", h("confirmDemoPayment")); // works only when PAYMENT_MODE=demo

/* ---------- ADMIN / STAFF ---------- */
router.get("/", protect, staffOrAdmin, h("listBookings"));
router.patch("/:ref/status", protect, staffOrAdmin, h("updateStatus"));

export default router;