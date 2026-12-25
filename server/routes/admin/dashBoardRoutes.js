/**
 * dashboardRoutes.js  ->  server/routes/dashboardRoutes.js
 *
 * MOUNT IT (server.js / app.js):
 *   import dashboardRoutes from "./routes/dashboardRoutes.js";
 *   app.use("/api/admin/dashboard", dashboardRoutes);
 *
 * ENDPOINTS (all GET, all need a signed-in admin or staff user)
 *   /                  everything for the dashboard page in one response
 *   /summary           hero counts and sidebar badges
 *   /stats             the four stat cards (revenue card only for admin)
 *   /revenue           6-month revenue chart data (admin only)
 *   /bookings/today    today's appointments          ?limit=20
 *   /orders/recent     latest shop orders             ?limit=3
 *   /stock/low         low-stock products             ?limit=3
 *   /services/top      booking share by service       ?days=30&top=3
 *   /reviews/latest    latest reviews                 ?limit=3
 *   /inspos/preview    published inspo photos         ?limit=6
 *
 * AUTH: this expects middleware that sets req.user = { id, role } where role is "admin" or "staff".
 * Adjust the import path and names below to match your own auth file.
 */
import { Router } from "express";
import { protect, restrictTo } from "../../middlewares/Auth.js";
import {
  getDashboard, getSummary, getStats, getRevenue, getTodaysBookings, getRecentOrders,
  getLowStock, getTopServices, getLatestReviews, getInspoPreview,
} from "../../controllers/dashboardControllers.js";

const router = Router();

// Everything here is for signed-in salon users only.
router.use(protect, restrictTo("admin", "staff"));

router.get("/", getDashboard);
router.get("/summary", getSummary);
router.get("/stats", getStats);
router.get("/revenue", restrictTo("admin"), getRevenue);
router.get("/bookings/today", getTodaysBookings);
router.get("/orders/recent", getRecentOrders);
router.get("/stock/low", getLowStock);
router.get("/services/top", getTopServices);
router.get("/reviews/latest", getLatestReviews);
router.get("/inspos/preview", getInspoPreview);

export default router;