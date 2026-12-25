import * as Booking from "../models/admin/adminBookingModel.js";
import { sendAdminEmail } from "../services/Mailer.js";
import {
  SERVICES, ARTISTS, TRAVEL_FEE, TRAVEL_MINS, OPEN, CLOSE, LEAD_MINS, MAX_DAYS_AHEAD,
  depositFor, kenyaNow, addDays, isRealDate, weekday,
} from "../config/catalog.js";

const STATUSES = ["pending", "confirmed", "cancelled", "completed"];

const phoneOk = (p) => /^(\+?254|0)[17]\d{8}$/.test(p.replace(/[\s-]/g, ""));
const normalisePhone = (p) => p.replace(/[\s-]/g, "").replace(/^\+/, "").replace(/^0/, "254");
const clean = (v) => (typeof v === "string" ? v.trim() : "");

// What the client may see about their own booking.
const publicView = (b) => ({
  ref: b.ref,
  artistId: b.artistId,
  artistName: b.artistName,
  date: b.date,
  start: b.start,
  mins: b.mins,
  name: b.name,
  phone: "+" + b.phone,
  label: b.label,
  serviceIds: b.serviceIds,
  place: b.place,
  area: b.area || "",
  landmark: b.landmark || "",
  look: b.look || "",
  total: b.total,
  deposit: b.deposit,
  status: b.status,
  holdUntil: b.holdUntil,
  receipt: b.receipt,
});

// Emails the admin without making the client wait, and records whether it worked.
const notify = (booking, kind) => {
  sendAdminEmail(booking, kind)
    .then((r) => Booking.setNotified(booking.ref, kind, r.status))
    .catch((err) => {
      console.error(`Admin email (${kind}) failed for ${booking.ref}:`, err.message);
      return Booking.setNotified(booking.ref, kind, "failed").catch(() => {});
    });
};

const startOver = (res, code, message) => res.status(409).json({ code, message });
const failure = (res, result) => {
  if (result.error === "NOT_FOUND") return res.status(404).json({ message: "Booking not found." });
  if (result.error === "TIME_TAKEN") return startOver(res, "TIME_TAKEN", "That time is no longer available. Please pick a new time.");
  return startOver(res, "NOT_PENDING", `This booking is already ${result.booking.status}.`);
};

/* ---------------- Public ---------------- */

// GET /api/bookings/availability?from=2026-12-05&to=2026-12-16
export const getAvailability = async (req, res) => {
  try {
    const { from, to } = req.query;
    if (!isRealDate(from) || !isRealDate(to) || to < from || to > addDays(from, 45)) {
      return res.status(400).json({ message: "Send valid from and to dates, at most 45 days apart." });
    }
    res.json({ busy: await Booking.busyBetween(from, to) });
  } catch (err) {
    console.error("getAvailability:", err);
    res.status(500).json({ message: "Server error." });
  }
};

// POST /api/bookings
export const createBooking = async (req, res) => {
  try {
    const name = clean(req.body.name);
    const phone = clean(req.body.phone);
    const place = clean(req.body.place) || "studio";
    const area = clean(req.body.area);
    const landmark = clean(req.body.landmark);
    const look = clean(req.body.look);
    const date = clean(req.body.date);
    const start = Number(req.body.start);
    const wanted = clean(req.body.artist) || "any";
    const ids = Array.isArray(req.body.services) ? [...new Set(req.body.services.map(String))] : [];

    const errors = {};
    if (name.length < 2 || name.length > 100) errors.name = "Enter your full name.";
    if (!phoneOk(phone)) errors.phone = "Enter a Kenyan number such as 0712 345 678.";
    if (!["studio", "home"].includes(place)) errors.place = "Choose the studio or home.";
    if (place === "home" && (area.length < 2 || area.length > 100)) errors.area = "Tell us your area so we can plan the trip.";
    if (landmark.length > 150 || look.length > 100) errors.landmark = "That text is too long.";

    const items = ids.map((id) => SERVICES.find((v) => v.id === id));
    if (!ids.length || ids.length > 6 || items.some((v) => !v)) errors.services = "Choose at least one valid service.";
    if (Object.keys(errors).length) return res.status(400).json({ message: "Please check your details.", errors });

    const home = place === "home";
    const mins = items.reduce((a, v) => a + v.min, 0) + (home ? TRAVEL_MINS : 0);
    const total = items.reduce((a, v) => a + v.price, 0) + (home ? TRAVEL_FEE : 0);

    // Artists who can do every chosen service.
    const cats = [...new Set(items.map((v) => v.cat))];
    const eligible = ARTISTS.filter((a) => cats.every((c) => a.cats.includes(c)));
    const candidates = wanted === "any" ? eligible : eligible.filter((a) => a.id === wanted);
    if (!candidates.length) {
      return res.status(400).json({ message: "No single artist does all of these services. Please book them separately." });
    }

    // Day and time rules, in Kenya time.
    const today = kenyaNow();
    if (!isRealDate(date) || date < today.date || date > addDays(today.date, MAX_DAYS_AHEAD) || weekday(date) === 0) {
      return res.status(400).json({ message: "Choose an open day within the next 30 days. We are closed on Sundays." });
    }
    const timeOk = Number.isInteger(start) && start % 30 === 0 && start >= OPEN && start + mins <= CLOSE;
    if (!timeOk || (date === today.date && start < today.minutes + LEAD_MINS)) {
      return res.status(400).json({ message: "Choose a valid time within opening hours." });
    }

    const booking = await Booking.create({
      candidates, date, start, mins,
      name, phone: normalisePhone(phone),
      label: items.map((v) => v.name).join(" + "),
      serviceIds: items.map((v) => v.id),
      place, area: home ? area : null, landmark: home ? landmark : null, look,
      total, deposit: depositFor(total),
    });

    if (!booking) return startOver(res, "TIME_TAKEN", "That time was just taken. Please pick another.");

    if (process.env.NOTIFY_ON_PENDING !== "false") notify(booking, "new");
    res.status(201).json(publicView(booking));
  } catch (err) {
    console.error("createBooking:", err);
    res.status(500).json({ message: "We could not save your booking. Please try again, or call us." });
  }
};

// GET /api/bookings/:ref
export const getBooking = async (req, res) => {
  try {
    const b = await Booking.findByRef(clean(req.params.ref).toUpperCase());
    if (!b) return res.status(404).json({ message: "Booking not found." });
    res.json(publicView(b));
  } catch (err) {
    console.error("getBooking:", err);
    res.status(500).json({ message: "Server error." });
  }
};

// POST /api/bookings/:ref/pay  -> the client is about to pay: re-check the time and restart the hold
export const startPayment = async (req, res) => {
  try {
    const result = await Booking.renewHold(clean(req.params.ref).toUpperCase());
    if (result.error) return failure(res, result);
    res.json(publicView(result.booking));
  } catch (err) {
    console.error("startPayment:", err);
    res.status(500).json({ message: "Server error." });
  }
};

// POST /api/bookings/:ref/confirm  -> DEMO ONLY: pretends the M-Pesa deposit was paid.
// Switched on by PAYMENT_MODE=demo. With real M-Pesa, call Booking.confirm() from the payment callback instead.
export const confirmDemoPayment = async (req, res) => {
  try {
    if (process.env.PAYMENT_MODE !== "demo") {
      return res.status(403).json({ message: "Online payment is not enabled yet. Please call us to pay your deposit." });
    }
    const ref = clean(req.params.ref).toUpperCase();
    const existing = await Booking.findByRef(ref);
    if (existing?.status === "confirmed") return res.json(publicView(existing)); // double click: already done

    const receipt = "SIM" + Math.random().toString(16).slice(2, 8).toUpperCase();
    const result = await Booking.confirm(ref, { receipt });
    if (result.error) return failure(res, result);

    notify(result.booking, "paid");
    res.json(publicView(result.booking));
  } catch (err) {
    console.error("confirmDemoPayment:", err);
    res.status(500).json({ message: "Server error." });
  }
};

/* ---------------- Admin / staff ---------------- */

// GET /api/bookings?status=confirmed&date=2026-12-10&search=amina&page=1&limit=20
export const listBookings = async (req, res) => {
  try {
    const { status, date } = req.query;
    if (status && !STATUSES.includes(status)) return res.status(400).json({ message: "Unknown status." });
    if (date && !isRealDate(date)) return res.status(400).json({ message: "Date must look like 2026-12-10." });

    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = Math.min(parseInt(req.query.limit) || 20, 100);
    const { items, total } = await Booking.list({ status, date, search: req.query.search, page, limit });
    res.json({ items, total, page, pages: Math.ceil(total / limit) });
  } catch (err) {
    console.error("listBookings:", err);
    res.status(500).json({ message: "Server error." });
  }
};

// PATCH /api/bookings/:ref/status  { status: "confirmed" | "cancelled" | "completed", receipt? }
export const updateStatus = async (req, res) => {
  try {
    const ref = clean(req.params.ref).toUpperCase();
    const status = clean(req.body.status);

    if (status === "confirmed") {
      // e.g. the client paid the deposit by M-Pesa to your till and you are confirming it by hand
      const result = await Booking.confirm(ref, { receipt: clean(req.body.receipt) || "MANUAL" });
      if (result.error) return failure(res, result);
      return res.json(result.booking);
    }
    const from = { cancelled: ["pending", "confirmed"], completed: ["confirmed"] }[status];
    if (!from) return res.status(400).json({ message: "Status must be confirmed, cancelled or completed." });

    const b = await Booking.setStatus(ref, status, from);
    if (!b) return res.status(409).json({ message: "Booking not found or cannot move to that status." });
    res.json(b);
  } catch (err) {
    console.error("updateStatus:", err);
    res.status(500).json({ message: "Server error." });
  }
};