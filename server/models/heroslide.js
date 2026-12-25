/* In-memory data layer for the hero carousel slides. No database needed: it starts with the same
   four slides the frontend uses as its fallback, and keeps everything in memory (resets when
   the server restarts).

   Every function is async and returns plain objects in the snake_case shape the Hero component
   reads (bg_color, look_shape, ...). When you add your database later, only rewrite the function
   bodies in this file. The controller and routes stay the same. */

const FIELDS = ['title', 'subtitle', 'tag', 'cta', 'link', 'image', 'bg_color', 'accent', 'look_name', 'look_shape', 'look_finish', 'look_colors', 'active'];

// Sample data. Replace or edit through the admin routes.
const SEED = [
  {
    tag: 'Lumière Nail Spa · Nairobi',
    title: 'Nails, lashes and makeup,\\nbooked in a minute.',
    subtitle: 'Pick your services, choose an artist, see real open times, and bring a saved look from the gallery along with you.',
    cta: 'Book a visit', link: '/booking', image: '/assets/nails3.png', bg_color: '#F5E5EB', accent: '#A3174F',
    look_name: "Cat's Eye Berry", look_shape: 'almond', look_finish: 'cateye', look_colors: '#8E1F4A',
  },
  {
    tag: 'Party sets',
    title: 'Soft colour and gold\\nfor a night out',
    subtitle: 'Save a look from the gallery, then book it with an artist in Nairobi.',
    cta: 'Browse looks', link: '/inspo', image: '/assets/nails5.png', bg_color: '#FCE9DC', accent: '#C2410C',
    look_name: 'Nairobi Sunset', look_shape: 'coffin', look_finish: 'ombre', look_colors: '#E8603C,#F7B64B',
  },
  {
    tag: 'Bridal',
    title: 'Clean French\\nfor the big day',
    subtitle: 'A crisp white tip on a square gel manicure. Pair it with a bridal makeup trial.',
    cta: 'See services', link: '/services', image: '/assets/nails4.png', bg_color: '#F3EBE4', accent: '#7A3E58',
    look_name: 'Clean French', look_shape: 'square', look_finish: 'french', look_colors: '#F4DDD4,#FFFFFF',
  },
  {
    tag: 'Everyday',
    title: 'A calm visit\\nin Nairobi',
    subtitle: 'Monday to Saturday, 9:00 am to 6:00 pm. Closed Sundays.',
    cta: 'Meet your artists', link: '/team', image: '/assets/nails6.png', bg_color: '#EEE7F6', accent: '#6D4A9C',
    look_name: 'Jacaranda', look_shape: 'round', look_finish: 'glossy', look_colors: '#8C6BB1,#B79AD3,#8C6BB1,#B79AD3,#8C6BB1',
  },
];

const slides = new Map(); // id -> slide
let nextId = 1;
const now = () => new Date().toISOString();

const blank = () => ({ title: '', subtitle: '', tag: '', cta: 'Book a visit', link: '/booking', image: null, bg_color: '#F5E5EB', accent: '#A3174F', look_name: '', look_shape: '', look_finish: 'glossy', look_colors: '', active: true });

function add(data) {
  const id = nextId++;
  const position = slides.size ? Math.max(...[...slides.values()].map((s) => s.position)) + 1 : 0;
  const slide = { ...blank(), ...data, id, position, created_at: now(), updated_at: now() };
  slides.set(id, slide);
  return slide;
}
SEED.forEach(add);

const str = (v, max = 400) => (v == null ? '' : String(v).trim().slice(0, max));

// Cleans admin input. Returns { data } or { error }.
function clean(input, { partial }) {
  const out = {};
  for (const k of FIELDS) {
    if (!(k in (input || {}))) continue;
    let v = input[k];
    if (k === 'active') v = Boolean(v);
    else if (k === 'look_colors') v = (Array.isArray(v) ? v : String(v ?? '').split(',')).map((c) => String(c).trim()).filter(Boolean).join(',');
    else if (k === 'image') v = v ? str(v, 500) : null;
    else v = str(v, k === 'subtitle' ? 600 : 400);
    out[k] = v;
  }
  if (!partial && !out.title) return { error: 'title is required' };
  if ('title' in out && !out.title) return { error: 'title cannot be empty' };
  if (out.link && !/^(\/|https?:\/\/)/.test(out.link)) return { error: 'link must start with / or http(s)://' };
  for (const k of ['bg_color', 'accent']) if (out[k] && !/^#[0-9a-f]{6}$/i.test(out[k])) return { error: `${k} must be a hex colour like #A3174F` };
  return { data: out };
}

/* ---------- queries ---------- */

export async function listSlides({ includeInactive = false } = {}) {
  return [...slides.values()].filter((s) => includeInactive || s.active).sort((a, b) => a.position - b.position);
}

export async function getSlide(id) {
  return slides.get(Number(id)) || null;
}

/* ---------- admin writes ---------- */

export async function createSlide(input) {
  const { data, error } = clean(input, { partial: false });
  if (error) return { error };
  return { slide: add(data) };
}

export async function updateSlide(id, input) {
  const slide = slides.get(Number(id));
  if (!slide) return { notFound: true };
  const { data, error } = clean(input, { partial: true });
  if (error) return { error };
  Object.assign(slide, data, { updated_at: now() });
  return { slide };
}

export async function deleteSlide(id) {
  return slides.delete(Number(id));
}

// ids = the full list of slide ids in the new order
export async function reorderSlides(ids) {
  const list = (Array.isArray(ids) ? ids : []).map(Number);
  const unique = new Set(list);
  if (unique.size !== list.length || list.length !== slides.size || !list.every((id) => slides.has(id))) {
    return { error: 'ids must list every slide exactly once' };
  }
  list.forEach((id, i) => { slides.get(id).position = i; });
  return { slides: await listSlides({ includeInactive: true }) };
}