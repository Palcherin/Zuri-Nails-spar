/* In-memory data layer for customer reviews. No database needed: it starts empty and keeps
   everything in memory (resets when the server restarts).

   Every function is async and returns plain objects. When you add your database later, only
   rewrite the function bodies in this file. The controller and routes stay the same. */

const MAX_PUBLIC = 200; // the Review component paginates on the page, so send the newest 200
export const STATUSES = ['published', 'hidden'];

const reviews = new Map(); // id -> review
let nextId = 1;
const now = () => new Date().toISOString();

// Collapse stray whitespace and drop control characters, keep line breaks in the comment
const tidy = (v, { max, multiline = false }) => {
  let s = String(v ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
  s = multiline ? s.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n') : s.replace(/\s+/g, ' ');
  return s.trim().slice(0, max);
};

// Public shape: exactly what the Review component reads
const pub = ({ id, name, rating, comment, service, created_at }) => ({ id, name, rating, comment, service, created_at });

/* ---------- queries ---------- */

export async function listPublished() {
  return [...reviews.values()]
    .filter((r) => r.status === 'published')
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, MAX_PUBLIC)
    .map(pub);
}

// Admin view: everything, including hidden reviews and their status
export async function listAll() {
  return [...reviews.values()].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

/* ---------- writes ---------- */

// input: { name, rating, comment, service? } -> { review } | { error } | { duplicate: true }
export async function createReview(input) {
  const name = tidy(input?.name, { max: 60 });
  const comment = tidy(input?.comment, { max: 500, multiline: true });
  const service = tidy(input?.service, { max: 80 });
  const rating = Number(input?.rating);

  if (name.length < 2) return { error: 'Enter your name.' };
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { error: 'Rating must be a whole number from 1 to 5.' };
  if (comment.length < 10) return { error: 'Write at least 10 characters.' };
  if (String(input?.comment ?? '').trim().length > 550) return { error: 'Keep your review under 500 characters.' };

  // Same person pasting the same review twice
  const dup = [...reviews.values()].some((r) => r.name.toLowerCase() === name.toLowerCase() && r.comment === comment);
  if (dup) return { duplicate: true };

  const review = { id: nextId++, name, rating, comment, service, status: 'published', created_at: now(), updated_at: now() };
  reviews.set(review.id, review);
  return { review: pub(review) };
}

export async function setStatus(id, status) {
  const r = reviews.get(Number(id));
  if (!r) return { notFound: true };
  if (!STATUSES.includes(status)) return { error: `status must be one of: ${STATUSES.join(', ')}` };
  r.status = status;
  r.updated_at = now();
  return { review: r };
}

export async function deleteReview(id) {
  return reviews.delete(Number(id));
}