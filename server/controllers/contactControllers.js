import * as Contact from "../models/Contact.js";

const MIN_MSG = 10;
const MAX_MSG = 500;

// Postgres error 22P02 = invalid input syntax (e.g. a malformed UUID in the URL).
const isBadId = (err) => err.code === "22P02";

const phoneOk = (p) => /^(\+?254|0)[17]\d{8}$/.test(p.replace(/[\s-]/g, ""));
const emailOk = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
// 0712 345 678 / +254712345678 -> 254712345678
const normalisePhone = (p) => p.replace(/[\s-]/g, "").replace(/^\+/, "").replace(/^0/, "254");

const clean = (v) => (typeof v === "string" ? v.trim() : "");

/* ---------------- Public ---------------- */

// POST /api/contact
// Body (same fields the Contact.jsx form builds): { name, phone, email, topic, via, message }
export const createMessage = async (req, res) => {
  try {
    const name = clean(req.body.name);
    const phone = clean(req.body.phone);
    const email = clean(req.body.email).toLowerCase();
    const topic = clean(req.body.topic);
    const replyVia = clean(req.body.via);
    const message = clean(req.body.message);

    const errors = {};
    if (name.length < 2 || name.length > 100) errors.name = "Enter your name.";
    if (!Contact.REPLY_VIA.includes(replyVia)) errors.via = "Choose how we should reply.";
    if (!Contact.TOPICS.includes(topic)) errors.topic = "Choose a topic.";
    if (replyVia !== "email" && !phoneOk(phone)) errors.phone = "Enter a Kenyan number such as 0712 345 678.";
    if (phone && !phoneOk(phone)) errors.phone = "Enter a Kenyan number such as 0712 345 678.";
    if (replyVia === "email" && !emailOk(email)) errors.email = "Enter an email address so we can reply.";
    if (email && !emailOk(email)) errors.email = "That email address does not look right.";
    if (message.length < MIN_MSG) errors.message = "Tell us a little more, at least a short sentence.";
    if (message.length > MAX_MSG) errors.message = `Please keep your message under ${MAX_MSG} characters.`;

    if (Object.keys(errors).length) return res.status(400).json({ message: "Please check your details.", errors });

    const saved = await Contact.create({
      name,
      phone: phone ? normalisePhone(phone) : null,
      email: email || null,
      topic,
      replyVia,
      message,
      ip: req.ip,
    });

    // TODO: email or WhatsApp the studio about the new message here (e.g. nodemailer).
    // Do not await it, so a slow mail server never makes the visitor wait or see an error.

    // The visitor only needs the reference back.
    res.status(201).json({ ref: saved.ref, createdAt: saved.createdAt });
  } catch (err) {
    console.error("createMessage:", err);
    res.status(500).json({ message: "We could not send your message. Please try again, or call us." });
  }
};

/* ---------------- Admin / staff ---------------- */

// GET /api/contact?status=new&topic=Home visits&search=amina&page=1&limit=20
export const listMessages = async (req, res) => {
  try {
    const { status, topic } = req.query;
    if (status && !Contact.STATUSES.includes(status)) return res.status(400).json({ message: "Unknown status." });

    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = Math.min(parseInt(req.query.limit) || 20, 100);
    const { items, total } = await Contact.list({ status, topic, search: req.query.search, page, limit });
    res.json({ items, total, page, pages: Math.ceil(total / limit) });
  } catch (err) {
    console.error("listMessages:", err);
    res.status(500).json({ message: "Server error." });
  }
};

// GET /api/contact/stats  -> { new: 3, read: 1, replied: 12, archived: 4 }
export const getStats = async (req, res) => {
  try {
    res.json(await Contact.counts());
  } catch (err) {
    console.error("getStats:", err);
    res.status(500).json({ message: "Server error." });
  }
};

// GET /api/contact/:id  (opening a new message marks it as read)
export const getMessage = async (req, res) => {
  try {
    let msg = await Contact.findById(req.params.id);
    if (!msg) return res.status(404).json({ message: "Message not found." });
    if (msg.status === "new") msg = await Contact.update(msg.id, { status: "read" });
    res.json(msg);
  } catch (err) {
    if (isBadId(err)) return res.status(400).json({ message: "Invalid message id." });
    console.error("getMessage:", err);
    res.status(500).json({ message: "Server error." });
  }
};

// PATCH /api/contact/:id  { status?, adminNote? }
export const updateMessage = async (req, res) => {
  try {
    const { status, adminNote } = req.body;
    if (status === undefined && adminNote === undefined) {
      return res.status(400).json({ message: "Send a status or an adminNote to update." });
    }
    if (status !== undefined && !Contact.STATUSES.includes(status)) {
      return res.status(400).json({ message: `Status must be one of: ${Contact.STATUSES.join(", ")}.` });
    }
    if (adminNote !== undefined && String(adminNote).length > 500) {
      return res.status(400).json({ message: "Note must be 500 characters or fewer." });
    }

    const msg = await Contact.update(req.params.id, {
      status,
      adminNote: adminNote === undefined ? undefined : clean(adminNote),
    });
    if (!msg) return res.status(404).json({ message: "Message not found." });
    res.json(msg);
  } catch (err) {
    if (isBadId(err)) return res.status(400).json({ message: "Invalid message id." });
    console.error("updateMessage:", err);
    res.status(500).json({ message: "Server error." });
  }
};

// DELETE /api/contact/:id
export const deleteMessage = async (req, res) => {
  try {
    const ok = await Contact.remove(req.params.id);
    if (!ok) return res.status(404).json({ message: "Message not found." });
    res.status(204).end();
  } catch (err) {
    if (isBadId(err)) return res.status(400).json({ message: "Invalid message id." });
    console.error("deleteMessage:", err);
    res.status(500).json({ message: "Server error." });
  }
};