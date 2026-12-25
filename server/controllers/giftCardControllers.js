import { GiftCard, Review, Membership, Faq, Story, Contact, httpError } from "../models/giftCardModel.js";

/* ---------- config (keep in sync with GIFT_AMOUNTS in MoreSections.jsx) ---------- */
const GIFT_PRESETS = [2000, 5000, 10000];
const GIFT_MIN = 500;
const GIFT_MAX = 100000;

/* ---------- helpers ---------- */
const isEmail = (v) => typeof v === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
const str = (v, max = 500) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const optStr = (v, max = 500) => (str(v, max) || null);
const toInt = (v) => (Number.isInteger(Number(v)) && v !== "" && v !== null ? Number(v) : NaN);
const id = (req) => {
  const n = toInt(req.params.id);
  if (!(n > 0)) throw httpError(400, "Invalid id");
  return n;
};
const ok = (res, data, status = 200) => res.status(status).json({ success: true, data });

/** Public view of a card: never leak buyer/recipient details. */
const publicCard = (c) => ({
  code: c.code,
  amount: c.amount,
  balance: c.balance,
  status: c.status,
  expires_at: c.expires_at,
});

/** Central error handler: mount LAST in server.js with app.use(errorHandler). */
export const errorHandler = (err, req, res, _next) => {
  const status = err.status || 500;
  if (status === 500) console.error(err);
  res.status(status).json({ success: false, message: status === 500 ? "Something went wrong" : err.message });
};

/* ================= GIFT CARDS ================= */
export const getGiftCardOptions = (req, res) =>
  ok(res, { presets: GIFT_PRESETS, min: GIFT_MIN, max: GIFT_MAX, currency: "KES", validityMonths: 12 });

// POST /gift-cards   (frontend onBuy(amount) -> { amount, ...optional details })
export const purchaseGiftCard = async (req, res) => {
  const amount = toInt(req.body.amount);
  if (!(amount >= GIFT_MIN && amount <= GIFT_MAX)) {
    throw httpError(400, `Amount must be between KES ${GIFT_MIN} and KES ${GIFT_MAX}`);
  }
  const buyerEmail = optStr(req.body.buyerEmail, 160);
  const recipientEmail = optStr(req.body.recipientEmail, 160);
  if (buyerEmail && !isEmail(buyerEmail)) throw httpError(400, "Invalid buyer email");
  if (recipientEmail && !isEmail(recipientEmail)) throw httpError(400, "Invalid recipient email");

  const card = await GiftCard.create({
    amount,
    buyerName: optStr(req.body.buyerName, 120),
    buyerEmail,
    buyerPhone: optStr(req.body.buyerPhone, 30),
    recipientName: optStr(req.body.recipientName, 120),
    recipientEmail,
    message: optStr(req.body.message, 500),
  });
  // Next step: start payment (e.g. M-Pesa STK push) using card.id as the reference,
  // then call confirmGiftCardPayment from your payment webhook.
  ok(res, { id: card.id, code: card.code, amount: card.amount, status: card.status }, 201);
};

// GET /gift-cards/:code/balance
export const checkGiftCardBalance = async (req, res) => {
  const card = await GiftCard.findByCode(str(req.params.code, 20));
  if (!card || card.status === "pending") throw httpError(404, "Gift card not found");
  ok(res, publicCard(card));
};

/* ---- admin ---- */
export const listGiftCards = async (req, res) => {
  const limit = Math.min(toInt(req.query.limit) || 50, 200);
  const offset = Math.max(toInt(req.query.offset) || 0, 0);
  ok(res, await GiftCard.list({ status: req.query.status, limit, offset }));
};

export const getGiftCard = async (req, res) => {
  const card = await GiftCard.findById(id(req));
  if (!card) throw httpError(404, "Gift card not found");
  ok(res, { ...card, transactions: await GiftCard.transactions(card.id) });
};

export const confirmGiftCardPayment = async (req, res) =>
  ok(res, await GiftCard.confirmPayment(id(req), optStr(req.body.paymentRef, 80)));

export const redeemGiftCard = async (req, res) => {
  const amount = toInt(req.body.amount);
  if (!(amount > 0)) throw httpError(400, "Amount must be a positive whole number");
  ok(res, await GiftCard.redeem(str(req.params.code, 20), amount, optStr(req.body.note, 200)));
};

export const cancelGiftCard = async (req, res) => ok(res, await GiftCard.cancel(id(req)));

/* ================= REVIEWS ================= */
export const getReviews = async (req, res) => {
  const limit = Math.min(toInt(req.query.limit) || 12, 50);
  ok(res, await Review.listApproved(limit));
};

export const submitReview = async (req, res) => {
  const name = str(req.body.name, 80);
  const text = str(req.body.text, 600);
  const rating = req.body.rating === undefined ? 5 : toInt(req.body.rating);
  if (!name) throw httpError(400, "Name is required");
  if (text.length < 10) throw httpError(400, "Review must be at least 10 characters");
  if (!(rating >= 1 && rating <= 5)) throw httpError(400, "Rating must be 1 to 5");
  const review = await Review.create({ name, service: optStr(req.body.service, 120), rating, text });
  ok(res, { id: review.id, status: review.status, message: "Thanks! Your review will appear once approved." }, 201);
};

export const listAllReviews = async (req, res) => ok(res, await Review.listAll(req.query.status));

export const moderateReview = async (req, res) => {
  const status = req.body.status;
  if (!["approved", "rejected", "pending"].includes(status)) throw httpError(400, "Invalid status");
  const review = await Review.setStatus(id(req), status);
  if (!review) throw httpError(404, "Review not found");
  ok(res, review);
};

export const deleteReview = async (req, res) => {
  if (!(await Review.remove(id(req)))) throw httpError(404, "Review not found");
  ok(res, { deleted: true });
};

/* ================= MEMBERSHIPS ================= */
const parsePerks = (v) =>
  Array.isArray(v) ? v.map((p) => str(p, 120)).filter(Boolean) : undefined;

export const getPlans = async (req, res) => ok(res, await Membership.listPlans());

export const subscribeToPlan = async (req, res) => {
  const planId = toInt(req.body.planId);
  const customerName = str(req.body.customerName, 120);
  const email = str(req.body.email, 160);
  const phone = str(req.body.phone, 30);
  if (!(planId > 0)) throw httpError(400, "planId is required");
  if (!customerName) throw httpError(400, "Name is required");
  if (!isEmail(email)) throw httpError(400, "A valid email is required");
  if (phone.length < 9) throw httpError(400, "A valid phone number is required");
  const m = await Membership.subscribe({ planId, customerName, email, phone });
  ok(res, { id: m.id, status: m.status }, 201);
};

/* ---- admin ---- */
export const listAllPlans = async (req, res) => ok(res, await Membership.listPlans({ includeInactive: true }));

export const createPlan = async (req, res) => {
  const name = str(req.body.name, 60);
  const price = toInt(req.body.price);
  const perks = parsePerks(req.body.perks) || [];
  if (!name) throw httpError(400, "Name is required");
  if (!(price > 0)) throw httpError(400, "Price must be a positive whole number");
  ok(res, await Membership.createPlan({
    name, price, perks, featured: !!req.body.featured, sortOrder: toInt(req.body.sortOrder) || 0,
  }), 201);
};

export const updatePlan = async (req, res) => {
  const b = req.body;
  const price = b.price === undefined ? undefined : toInt(b.price);
  if (price !== undefined && !(price > 0)) throw httpError(400, "Price must be a positive whole number");
  const plan = await Membership.updatePlan(id(req), {
    name: b.name === undefined ? undefined : str(b.name, 60),
    price,
    perks: parsePerks(b.perks),
    featured: b.featured,
    isActive: b.isActive,
    sortOrder: b.sortOrder === undefined ? undefined : toInt(b.sortOrder),
  });
  if (!plan) throw httpError(404, "Plan not found");
  ok(res, plan);
};

export const deletePlan = async (req, res) => {
  if (!(await Membership.removePlan(id(req)))) throw httpError(404, "Plan not found");
  ok(res, { deactivated: true });
};

export const listMemberships = async (req, res) => ok(res, await Membership.list(req.query.status));
export const activateMembership = async (req, res) => ok(res, await Membership.activate(id(req)));
export const cancelMembership = async (req, res) => ok(res, await Membership.cancel(id(req)));

/* ================= FAQ ================= */
export const getFaqs = async (req, res) => ok(res, await Faq.list());

export const createFaq = async (req, res) => {
  const question = str(req.body.question, 300);
  const answer = str(req.body.answer, 2000);
  if (!question || !answer) throw httpError(400, "Question and answer are required");
  ok(res, await Faq.create({ question, answer, sortOrder: toInt(req.body.sortOrder) || 0 }), 201);
};

export const updateFaq = async (req, res) => {
  const b = req.body;
  const faq = await Faq.update(id(req), {
    question: b.question === undefined ? undefined : str(b.question, 300),
    answer: b.answer === undefined ? undefined : str(b.answer, 2000),
    sortOrder: b.sortOrder === undefined ? undefined : toInt(b.sortOrder),
    isActive: b.isActive,
  });
  if (!faq) throw httpError(404, "FAQ not found");
  ok(res, faq);
};

export const deleteFaq = async (req, res) => {
  if (!(await Faq.remove(id(req)))) throw httpError(404, "FAQ not found");
  ok(res, { deleted: true });
};

/* ================= OUR STORY ================= */
export const getStory = async (req, res) => ok(res, { highlights: await Story.highlights() });

/* ================= CONTACT & LOCATION ================= */
export const getContactInfo = async (req, res) => {
  const info = await Contact.getInfo();
  if (!info) throw httpError(404, "Contact info not set");
  ok(res, info);
};

export const updateContactInfo = async (req, res) => {
  const b = req.body;
  const pick = (v, max) => (v === undefined ? undefined : str(v, max));
  ok(res, await Contact.updateInfo({
    hours: pick(b.hours, 200), phone: pick(b.phone, 30), address: pick(b.address, 300),
    mapEmbedUrl: pick(b.mapEmbedUrl, 1000), mapLink: pick(b.mapLink, 500),
  }));
};

export const sendContactMessage = async (req, res) => {
  const name = str(req.body.name, 120);
  const message = str(req.body.message, 2000);
  const email = optStr(req.body.email, 160);
  const phone = optStr(req.body.phone, 30);
  if (!name || !message) throw httpError(400, "Name and message are required");
  if (!email && !phone) throw httpError(400, "Provide an email or phone number so we can reply");
  if (email && !isEmail(email)) throw httpError(400, "Invalid email");
  await Contact.createMessage({ name, email, phone, message });
  ok(res, { message: "Thanks, we will get back to you soon." }, 201);
};

export const listContactMessages = async (req, res) => ok(res, await Contact.listMessages());

export const markMessageRead = async (req, res) => {
  const m = await Contact.markRead(id(req));
  if (!m) throw httpError(404, "Message not found");
  ok(res, m);
};