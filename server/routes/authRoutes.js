import express from "express";
import rateLimit from "express-rate-limit";
import { signup, login, me, changePassword, createUser, listUsers, updateUser } from "../controllers/authContollers.js";
import { protect, adminOnly } from "../middlewares/Auth.js";

const router = express.Router();

const limit = (windowMs, max, message) => rateLimit({ windowMs, max, message: { message } });
const loginLimiter = limit(15 * 60 * 1000, 20, "Too many sign-in attempts. Please try again later.");
const signupLimiter = limit(60 * 60 * 1000, 10, "Too many accounts created from this connection. Please try again later.");

/* Public */
router.post("/signup", signupLimiter, signup);
router.post("/login", loginLimiter, login);

/* Signed in */
router.get("/me", protect, me);
router.post("/change-password", protect, loginLimiter, changePassword);

/* Admin only */
router.get("/users", protect, adminOnly, listUsers);
router.post("/users", protect, adminOnly, createUser);
router.patch("/users/:id", protect, adminOnly, updateUser);

export default router;