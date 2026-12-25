import crypto from "crypto";
import pool from "../db/db.js";

/* ---------- helpers ---------- */
export const httpError = (status, message) => Object.assign(new Error(message), { status });

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I
const chunk = (n) => Array.from(crypto.randomBytes(n), (b) => CODE_CHARS[b % CODE_CHARS.length]).join("");
const generateCode = () => `LUM-${chunk(4)}-${chunk(4)}-${chunk(4)}`;

async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

/* ================= GIFT CARDS ================= */
export const GiftCard = {
  /** Called when the person clicks "Buy this gift card". Starts as 'pending' until payment is confirmed. */
  async create({ amount, buyerName, buyerEmail, buyerPhone, recipientName, recipientEmail, message }) {
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        const { rows } = await pool.query(
          `INSERT INTO gift_cards
             (code, amount, balance, buyer_name, buyer_email, buyer_phone, recipient_name, recipient_email, message)
           VALUES ($1,$2,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
          [generateCode(), amount, buyerName, buyerEmail, buyerPhone, recipientName, recipientEmail, message]
        );
        return rows[0];
      } catch (err) {
        if (err.code !== "23505") throw err; // retry only on duplicate code
      }
    }
    throw httpError(500, "Could not generate a unique gift card code");
  },

  /** Marks a pending card as paid (call from your M-Pesa/card webhook or the admin route). */
  confirmPayment(id, paymentRef) {
    return withTransaction(async (c) => {
      const { rows } = await c.query(
        `UPDATE gift_cards
            SET status='active', paid_at=NOW(), expires_at=NOW() + INTERVAL '12 months', payment_ref=$2
          WHERE id=$1 AND status='pending' RETURNING *`,
        [id, paymentRef || null]
      );
      if (!rows[0]) throw httpError(409, "Gift card not found or already paid");
      await c.query(
        `INSERT INTO gift_card_transactions (gift_card_id, type, amount, balance_after, note)
         VALUES ($1,'purchase',$2,$3,$4)`,
        [rows[0].id, rows[0].amount, rows[0].balance, paymentRef ? `Payment ${paymentRef}` : "Payment confirmed"]
      );
      return rows[0];
    });
  },

  async findByCode(code) {
    const { rows } = await pool.query("SELECT * FROM gift_cards WHERE code=$1", [code.toUpperCase()]);
    return rows[0] || null;
  },

  async findById(id) {
    const { rows } = await pool.query("SELECT * FROM gift_cards WHERE id=$1", [id]);
    return rows[0] || null;
  },

  async list({ status, limit = 50, offset = 0 } = {}) {
    const { rows } = await pool.query(
      `SELECT * FROM gift_cards
        WHERE ($1::text IS NULL OR status=$1)
        ORDER BY created_at DESC LIMIT $2 OFFSET $3`,
      [status || null, limit, offset]
    );
    return rows;
  },

  async transactions(giftCardId) {
    const { rows } = await pool.query(
      "SELECT * FROM gift_card_transactions WHERE gift_card_id=$1 ORDER BY created_at DESC",
      [giftCardId]
    );
    return rows;
  },

  /** Spend part or all of a card at the studio. Row-locked so two staff cannot double-spend. */
  redeem(code, amount, note) {
    return withTransaction(async (c) => {
      const { rows } = await c.query("SELECT * FROM gift_cards WHERE code=$1 FOR UPDATE", [code.toUpperCase()]);
      const card = rows[0];
      if (!card) throw httpError(404, "Gift card not found");
      if (card.status === "pending") throw httpError(409, "Gift card has not been paid for yet");
      if (card.status === "cancelled") throw httpError(409, "Gift card was cancelled");
      if (card.status === "redeemed") throw httpError(409, "Gift card has no balance left");
      if (card.expires_at && new Date(card.expires_at) < new Date()) {
        await c.query("UPDATE gift_cards SET status='expired' WHERE id=$1", [card.id]);
        throw httpError(410, "Gift card has expired");
      }
      if (amount > card.balance) throw httpError(400, `Insufficient balance (KES ${card.balance} left)`);

      const newBalance = card.balance - amount;
      const { rows: updated } = await c.query(
        `UPDATE gift_cards SET balance=$2, status=$3 WHERE id=$1 RETURNING *`,
        [card.id, newBalance, newBalance === 0 ? "redeemed" : "active"]
      );
      await c.query(
        `INSERT INTO gift_card_transactions (gift_card_id, type, amount, balance_after, note)
         VALUES ($1,'redeem',$2,$3,$4)`,
        [card.id, amount, newBalance, note || null]
      );
      return updated[0];
    });
  },

  async cancel(id) {
    return withTransaction(async (c) => {
      const { rows } = await c.query(
        `UPDATE gift_cards SET status='cancelled' WHERE id=$1 AND status IN ('pending','active') RETURNING *`,
        [id]
      );
      if (!rows[0]) throw httpError(409, "Gift card not found or cannot be cancelled");
      await c.query(
        `INSERT INTO gift_card_transactions (gift_card_id, type, amount, balance_after, note)
         VALUES ($1,'cancel',0,$2,'Cancelled')`,
        [id, rows[0].balance]
      );
      return rows[0];
    });
  },
};

/* ================= REVIEWS ================= */
export const Review = {
  async listApproved(limit = 12) {
    const { rows } = await pool.query(
      `SELECT id, name, service, rating, text, created_at
         FROM reviews WHERE status='approved' ORDER BY created_at DESC LIMIT $1`,
      [limit]
    );
    return rows;
  },
  async listAll(status) {
    const { rows } = await pool.query(
      `SELECT * FROM reviews WHERE ($1::text IS NULL OR status=$1) ORDER BY created_at DESC`,
      [status || null]
    );
    return rows;
  },
  async create({ name, service, rating, text }) {
    const { rows } = await pool.query(
      `INSERT INTO reviews (name, service, rating, text) VALUES ($1,$2,$3,$4) RETURNING *`,
      [name, service, rating, text]
    );
    return rows[0];
  },
  async setStatus(id, status) {
    const { rows } = await pool.query("UPDATE reviews SET status=$2 WHERE id=$1 RETURNING *", [id, status]);
    return rows[0] || null;
  },
  async remove(id) {
    const { rowCount } = await pool.query("DELETE FROM reviews WHERE id=$1", [id]);
    return rowCount > 0;
  },
};

/* ================= MEMBERSHIPS ================= */
export const Membership = {
  async listPlans({ includeInactive = false } = {}) {
    const { rows } = await pool.query(
      `SELECT * FROM membership_plans WHERE ($1 OR is_active) ORDER BY sort_order, id`,
      [includeInactive]
    );
    return rows;
  },
  async createPlan({ name, price, perks, featured, sortOrder }) {
    const { rows } = await pool.query(
      `INSERT INTO membership_plans (name, price, perks, featured, sort_order)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [name, price, perks, featured, sortOrder]
    );
    return rows[0];
  },
  async updatePlan(id, { name, price, perks, featured, isActive, sortOrder }) {
    const { rows } = await pool.query(
      `UPDATE membership_plans SET
          name       = COALESCE($2, name),
          price      = COALESCE($3, price),
          perks      = COALESCE($4, perks),
          featured   = COALESCE($5, featured),
          is_active  = COALESCE($6, is_active),
          sort_order = COALESCE($7, sort_order)
        WHERE id=$1 RETURNING *`,
      [id, name ?? null, price ?? null, perks ?? null, featured ?? null, isActive ?? null, sortOrder ?? null]
    );
    return rows[0] || null;
  },
  async removePlan(id) {
    // Soft delete so existing memberships keep their plan reference.
    const { rowCount } = await pool.query("UPDATE membership_plans SET is_active=FALSE WHERE id=$1", [id]);
    return rowCount > 0;
  },

  async subscribe({ planId, customerName, email, phone }) {
    const { rows: plan } = await pool.query("SELECT id FROM membership_plans WHERE id=$1 AND is_active", [planId]);
    if (!plan[0]) throw httpError(404, "Plan not found");
    try {
      const { rows } = await pool.query(
        `INSERT INTO memberships (plan_id, customer_name, email, phone) VALUES ($1,$2,$3,$4) RETURNING *`,
        [planId, customerName, email, phone]
      );
      return rows[0];
    } catch (err) {
      if (err.code === "23505") throw httpError(409, "This email already has an open membership");
      throw err;
    }
  },
  async list(status) {
    const { rows } = await pool.query(
      `SELECT m.*, p.name AS plan_name, p.price AS plan_price
         FROM memberships m JOIN membership_plans p ON p.id = m.plan_id
        WHERE ($1::text IS NULL OR m.status=$1) ORDER BY m.created_at DESC`,
      [status || null]
    );
    return rows;
  },
  async activate(id) {
    const { rows } = await pool.query(
      `UPDATE memberships SET status='active', started_at=NOW(), next_billing_date=(CURRENT_DATE + INTERVAL '1 month')
        WHERE id=$1 AND status='pending' RETURNING *`,
      [id]
    );
    if (!rows[0]) throw httpError(409, "Membership not found or not pending");
    return rows[0];
  },
  async cancel(id) {
    const { rows } = await pool.query(
      `UPDATE memberships SET status='cancelled', cancelled_at=NOW(), next_billing_date=NULL
        WHERE id=$1 AND status IN ('pending','active') RETURNING *`,
      [id]
    );
    if (!rows[0]) throw httpError(409, "Membership not found or already cancelled");
    return rows[0];
  },
};

/* ================= FAQ ================= */
export const Faq = {
  async list() {
    const { rows } = await pool.query(
      "SELECT id, question, answer FROM faqs WHERE is_active ORDER BY sort_order, id"
    );
    return rows;
  },
  async create({ question, answer, sortOrder }) {
    const { rows } = await pool.query(
      "INSERT INTO faqs (question, answer, sort_order) VALUES ($1,$2,$3) RETURNING *",
      [question, answer, sortOrder]
    );
    return rows[0];
  },
  async update(id, { question, answer, sortOrder, isActive }) {
    const { rows } = await pool.query(
      `UPDATE faqs SET
          question   = COALESCE($2, question),
          answer     = COALESCE($3, answer),
          sort_order = COALESCE($4, sort_order),
          is_active  = COALESCE($5, is_active)
        WHERE id=$1 RETURNING *`,
      [id, question ?? null, answer ?? null, sortOrder ?? null, isActive ?? null]
    );
    return rows[0] || null;
  },
  async remove(id) {
    const { rowCount } = await pool.query("DELETE FROM faqs WHERE id=$1", [id]);
    return rowCount > 0;
  },
};

/* ================= OUR STORY ================= */
export const Story = {
  async highlights() {
    const { rows } = await pool.query("SELECT id, title, text FROM story_highlights ORDER BY sort_order, id");
    return rows;
  },
};

/* ================= CONTACT & LOCATION ================= */
export const Contact = {
  async getInfo() {
    const { rows } = await pool.query("SELECT * FROM studio_info WHERE id=1");
    return rows[0] || null;
  },
  async updateInfo({ hours, phone, address, mapEmbedUrl, mapLink }) {
    const { rows } = await pool.query(
      `UPDATE studio_info SET
          hours         = COALESCE($1, hours),
          phone         = COALESCE($2, phone),
          address       = COALESCE($3, address),
          map_embed_url = COALESCE($4, map_embed_url),
          map_link      = COALESCE($5, map_link)
        WHERE id=1 RETURNING *`,
      [hours ?? null, phone ?? null, address ?? null, mapEmbedUrl ?? null, mapLink ?? null]
    );
    return rows[0];
  },
  async createMessage({ name, email, phone, message }) {
    const { rows } = await pool.query(
      "INSERT INTO contact_messages (name, email, phone, message) VALUES ($1,$2,$3,$4) RETURNING *",
      [name, email, phone, message]
    );
    return rows[0];
  },
  async listMessages() {
    const { rows } = await pool.query("SELECT * FROM contact_messages ORDER BY created_at DESC");
    return rows;
  },
  async markRead(id) {
    const { rows } = await pool.query("UPDATE contact_messages SET is_read=TRUE WHERE id=$1 RETURNING *", [id]);
    return rows[0] || null;
  },
};