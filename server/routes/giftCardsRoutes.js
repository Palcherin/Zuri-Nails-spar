import { Router } from "express";
import crypto from "crypto";
import * as c from "../controllers/giftCardControllers.js";

const router = Router();

/** Express 4 does not catch rejected promises from async handlers; this forwards them to errorHandler. */
const h = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/**
 * Minimal admin guard using an API key header. Replace with your real auth
 * (JWT / session / role check) before going live.
 */
const requireAdmin = (req, res, next) => {
  const key = process.env.ADMIN_API_KEY || "";
  const sent = String(req.get("x-admin-key") || "");
  const valid =
    key.length > 0 &&
    sent.length === key.length &&
    crypto.timingSafeEqual(Buffer.from(sent), Buffer.from(key));
  if (!valid) return res.status(401).json({ success: false, message: "Unauthorized" });
  next();
};

/* ============ PUBLIC (used by MoreSections.jsx) ============ */
// Our Story
router.get("/story", h(c.getStory));

// Reviews
router.get("/reviews", h(c.getReviews));
router.post("/reviews", h(c.submitReview));

// Gift Cards
router.get("/gift-cards/options", h(c.getGiftCardOptions));
router.post("/gift-cards", h(c.purchaseGiftCard));
router.get("/gift-cards/:code/balance", h(c.checkGiftCardBalance));

// Memberships
router.get("/memberships/plans", h(c.getPlans));
router.post("/memberships", h(c.subscribeToPlan));

// FAQ
router.get("/faqs", h(c.getFaqs));

// Contact & Location
router.get("/contact-info", h(c.getContactInfo));
router.post("/contact", h(c.sendContactMessage));

/* ============ ADMIN ============ */
const admin = Router();
admin.use(requireAdmin);

// Gift cards
admin.get("/gift-cards", h(c.listGiftCards));
admin.get("/gift-cards/:id", h(c.getGiftCard));
admin.post("/gift-cards/:id/confirm-payment", h(c.confirmGiftCardPayment));
admin.post("/gift-cards/:code/redeem", h(c.redeemGiftCard));
admin.patch("/gift-cards/:id/cancel", h(c.cancelGiftCard));

// Reviews
admin.get("/reviews", h(c.listAllReviews));
admin.patch("/reviews/:id/status", h(c.moderateReview));
admin.delete("/reviews/:id", h(c.deleteReview));

// Membership plans + subscribers
admin.get("/memberships/plans", h(c.listAllPlans));
admin.post("/memberships/plans", h(c.createPlan));
admin.put("/memberships/plans/:id", h(c.updatePlan));
admin.delete("/memberships/plans/:id", h(c.deletePlan));
admin.get("/memberships", h(c.listMemberships));
admin.patch("/memberships/:id/activate", h(c.activateMembership));
admin.patch("/memberships/:id/cancel", h(c.cancelMembership));

// FAQ
admin.post("/faqs", h(c.createFaq));
admin.put("/faqs/:id", h(c.updateFaq));
admin.delete("/faqs/:id", h(c.deleteFaq));

// Contact info + inbox
admin.put("/contact-info", h(c.updateContactInfo));
admin.get("/contact-messages", h(c.listContactMessages));
admin.patch("/contact-messages/:id/read", h(c.markMessageRead));

router.use("/admin", admin);

export default router;