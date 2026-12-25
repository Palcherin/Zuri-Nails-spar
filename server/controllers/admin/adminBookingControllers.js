/**
 * BookingControllers.js: request validation and HTTP handlers.
 * Hard errors (leave, double-booking) are enforced here.
 * Soft warnings (outside hours, daily cap, expertise) stay in the frontend ("Book anyway").
 */
import * as M from "../../models/admin/adminBookingModel.js";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const STATUSES = ["Pending", "Confirmed", "Arrived", "Completed", "Cancelled", "No-show"];
const WAIT_STATUSES = ["Waiting", "Offered", "Booked"];
const PAY_METHODS = ["Card", "Cash", "Bank transfer"];
const CANCEL_REASONS = ["Customer request", "Artist unavailable", "Salon closure", "Other"];

// from -> allowed next statuses
const FLOW = {
  Pending: ["Confirmed", "Cancelled"],
  Confirmed: ["Arrived", "No-show", "Cancelled"],
  Arrived: ["Completed", "Cancelled"],
};

const toMin = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => {
  console.error("[bookings]", e);
  res.status(500).json({ message: "Something went wrong on the server." });
});
const bad = (res, message, code = 400) => res.status(code).json({ message });

/** Returns a cleaned booking or { error }. */
function cleanBooking(b = {}) {
  const out = {
    customer: String(b.customer || "").trim(), phone: String(b.phone || "").trim(), service: b.service,
    artistId: b.artistId || "", date: b.date, time: b.time, mins: Number(b.mins), price: Number(b.price),
    deposit: Number(b.deposit) || 0, depositPaid: !!b.depositPaid, status: b.status || "Confirmed",
    source: b.source || "Phone", allergy: String(b.allergy || "").trim(), note: String(b.note || "").trim(),
  };
  if (!out.customer) return { error: "Customer name is required." };
  if (!out.service) return { error: "Service is required." };
  if (!DATE_RE.test(out.date || "")) return { error: "A valid date (YYYY-MM-DD) is required." };
  if (!TIME_RE.test(out.time || "")) return { error: "A valid start time (HH:MM) is required." };
  if (!(out.mins >= 15)) return { error: "Duration must be at least 15 minutes." };
  if (!(out.price >= 0) || out.deposit < 0) return { error: "Price and deposit cannot be negative." };
  if (!STATUSES.includes(out.status)) return { error: "Unknown status." };
  return { value: out };
}

/** Auto-assigns when no artist is chosen, then checks leave and clashes. Returns { error, code } or { value }. */
async function checkAvailability(b, excludeId) {
  let rec = b;
  if (!rec.artistId) {
    const a = await M.autoAssign({ ...rec, id: excludeId });
    if (!a) return { error: "No qualified artist is free at this time.", code: 409 };
    rec = { ...rec, artistId: a.id };
  }
  if (await M.hasLeave(rec.artistId, rec.date)) return { error: "That artist is on approved leave on this date.", code: 422 };
  const start = toMin(rec.time);
  const clash = await M.findClashes(rec.artistId, rec.date, start, start + rec.mins, excludeId);
  if (clash.length) return { error: `That artist already has ${clash.map((c) => `${c.time} ${c.customer}`).join(", ")}.`, code: 409 };
  return { value: rec };
}

/* ---------------------------- handlers ---------------------------- */
export const getMeta = wrap(async (req, res) => res.json(await M.getMeta()));

export const listBookings = wrap(async (req, res) => {
  const { from, to } = req.query;
  if ((from && !DATE_RE.test(from)) || (to && !DATE_RE.test(to))) return bad(res, "from/to must be YYYY-MM-DD.");
  res.json(await M.listBookings({ from, to }));
});

export const getBooking = wrap(async (req, res) => {
  const b = await M.getBooking(req.params.id);
  return b ? res.json(b) : bad(res, "Booking not found.", 404);
});

export const createBooking = wrap(async (req, res) => {
  const { value, error } = cleanBooking(req.body);
  if (error) return bad(res, error);
  const avail = await checkAvailability(value, null);
  if (avail.error) return bad(res, avail.error, avail.code);
  const created = await M.createBooking(avail.value);
  if (req.body.waitId) await M.setWaitStatus(req.body.waitId, "Booked");
  res.status(201).json(created);
});

export const updateBooking = wrap(async (req, res) => {
  const existing = await M.getBooking(req.params.id);
  if (!existing) return bad(res, "Booking not found.", 404);
  if (["Completed", "Cancelled", "No-show"].includes(existing.status)) return bad(res, `A ${existing.status.toLowerCase()} booking cannot be edited.`, 409);
  const { value, error } = cleanBooking({ ...req.body, status: existing.status });
  if (error) return bad(res, error);
  const avail = await checkAvailability(value, req.params.id);
  if (avail.error) return bad(res, avail.error, avail.code);
  res.json(await M.updateBooking(req.params.id, avail.value));
});

export const setStatus = wrap(async (req, res) => {
  const { status } = req.body;
  const existing = await M.getBooking(req.params.id);
  if (!existing) return bad(res, "Booking not found.", 404);
  if (!(FLOW[existing.status] || []).includes(status)) return bad(res, `Cannot move a ${existing.status} booking to ${status}.`, 409);
  if (status === "Completed" || status === "Cancelled") return bad(res, "Use the complete or cancel endpoint for that.");
  res.json(await M.setStatus(req.params.id, status));
});

export const completeBooking = wrap(async (req, res) => {
  const amount = Number(req.body.amount), method = req.body.method;
  if (!(amount >= 0)) return bad(res, "Amount must be a number of 0 or more.");
  if (!PAY_METHODS.includes(method)) return bad(res, "Unknown payment method.");
  const existing = await M.getBooking(req.params.id);
  if (!existing) return bad(res, "Booking not found.", 404);
  if (existing.status !== "Arrived") return bad(res, "Only a booking marked arrived can be completed.", 409);
  res.json(await M.completeBooking(req.params.id, { amount, method }));
});

export const cancelBooking = wrap(async (req, res) => {
  const { reason, deposit = "refund", offer = false } = req.body;
  if (!CANCEL_REASONS.includes(reason)) return bad(res, "Choose a cancellation reason.");
  if (!["refund", "keep"].includes(deposit)) return bad(res, "Deposit must be refund or keep.");
  const existing = await M.getBooking(req.params.id);
  if (!existing) return bad(res, "Booking not found.", 404);
  if (["Completed", "Cancelled", "No-show"].includes(existing.status)) return bad(res, `This booking is already ${existing.status.toLowerCase()}.`, 409);
  res.json(await M.cancelBooking(req.params.id, { reason, deposit, offer: !!offer }));
});

/* ---- waitlist ---- */
export const listWaitlist = wrap(async (req, res) => res.json(await M.listWaitlist()));

export const createWait = wrap(async (req, res) => {
  const w = req.body || {};
  if (!String(w.customer || "").trim()) return bad(res, "Customer name is required.");
  if (!w.service) return bad(res, "Service is required.");
  if (w.date && !DATE_RE.test(w.date)) return bad(res, "Preferred date must be YYYY-MM-DD.");
  const added = DATE_RE.test(w.added || "") ? w.added : new Date().toISOString().slice(0, 10);
  res.status(201).json(await M.createWait({ ...w, customer: w.customer.trim(), added }));
});

export const setWaitStatus = wrap(async (req, res) => {
  if (!WAIT_STATUSES.includes(req.body.status)) return bad(res, "Unknown status.");
  const w = await M.setWaitStatus(req.params.id, req.body.status);
  return w ? res.json(w) : bad(res, "Waitlist entry not found.", 404);
});

export const removeWait = wrap(async (req, res) => {
  const ok = await M.removeWait(req.params.id);
  return ok ? res.json({ deleted: true }) : bad(res, "Waitlist entry not found.", 404);
});