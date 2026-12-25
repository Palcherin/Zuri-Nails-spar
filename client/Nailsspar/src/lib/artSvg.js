// Draws gallery looks as SVG strings. Pure functions with no browser APIs, so the same code
// runs in React and in scripts/make-hero-video.mjs. Replace with real photos whenever you have them.
// Text colours come from the page through CSS variables holding "r g b" channels.

export const SHAPES = {
  square: 'M6 18Q6 8 14 8H26Q34 8 34 18V82Q34 98 20 98Q6 98 6 82Z',
  round: 'M6 34Q6 8 20 8Q34 8 34 34V82Q34 98 20 98Q6 98 6 82Z',
  almond: 'M6 52Q8 22 20 6Q32 22 34 52V82Q34 98 20 98Q6 98 6 82Z',
  coffin: 'M5 56L12 8H28L35 56V82Q35 98 20 98Q5 98 5 82Z',
};
export const FINISHES = { glossy: 'Glossy', chrome: 'Chrome', french: 'French', glitter: 'Glitter', matte: 'Matte', ombre: 'Ombre', cateye: 'Cat-eye' };

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function rng(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Five nails, thumb-sized in the middle. `uid` keeps gradient ids unique when many looks share a page.
export function nailsSvg(look, uid = look.id) {
  const shape = SHAPES[look.shape];
  const scales = [0.86, 0.96, 1, 0.96, 0.9];
  let defs = `<clipPath id="${uid}-c"><path d="${shape}"/></clipPath>`;
  defs += `<linearGradient id="${uid}-ch" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset=".4" stop-color="#fff" stop-opacity=".08"/><stop offset=".75" stop-color="#000" stop-opacity=".18"/><stop offset="1" stop-color="#fff" stop-opacity=".45"/></linearGradient>`;
  if (look.finish === 'ombre') defs += `<linearGradient id="${uid}-o" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${look.colors[0]}"/><stop offset="1" stop-color="${look.colors[1]}"/></linearGradient>`;
  if (look.finish === 'cateye') defs += `<linearGradient id="${uid}-e" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".4"/><stop offset=".38" stop-color="#000" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".6"/><stop offset=".62" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".4"/></linearGradient>`;

  const gloss = '<rect x="9" y="14" width="5" height="68" rx="2.5" fill="#fff" opacity=".34"/>';
  let nails = '';
  for (let i = 0; i < 5; i++) {
    const s = scales[i];
    const c = look.colors[i % look.colors.length];
    let inner;
    if (look.finish === 'ombre') inner = `<rect width="40" height="104" fill="url(#${uid}-o)"/>${gloss}`;
    else if (look.finish === 'chrome') inner = `<rect width="40" height="104" fill="${c}"/><rect width="40" height="104" fill="url(#${uid}-ch)"/>${gloss}`;
    else if (look.finish === 'french') inner = `<rect width="40" height="104" fill="${c}"/><path d="M0 0H40V24Q20 14 0 24Z" fill="${look.colors[1]}"/>${gloss}`;
    else if (look.finish === 'cateye') inner = `<rect width="40" height="104" fill="${c}"/><rect width="40" height="104" fill="url(#${uid}-e)"/>`;
    else if (look.finish === 'matte') inner = `<rect width="40" height="104" fill="${c}"/><rect width="40" height="104" fill="#000" opacity=".05"/>`;
    else if (look.finish === 'glitter') {
      const r = rng(hash(uid + i));
      let dots = '';
      for (let k = 0; k < 26; k++) dots += `<circle cx="${(4 + r() * 32).toFixed(1)}" cy="${(6 + r() * 90).toFixed(1)}" r="${(0.7 + r() * 1.1).toFixed(2)}" fill="${r() > 0.45 ? '#F6DA86' : '#fff'}" opacity=".92"/>`;
      inner = `<rect width="40" height="104" fill="${c}"/>${dots}`;
    } else inner = `<rect width="40" height="104" fill="${c}"/>${gloss}`;
    const x = (i * 44 + 2 + (40 - 40 * s) / 2).toFixed(1);
    const y = (108 - 104 * s).toFixed(1);
    nails += `<g transform="translate(${x},${y}) scale(${s})"><g clip-path="url(#${uid}-c)">${inner}</g><path d="${shape}" fill="none" stroke="#000" stroke-opacity=".2"/></g>`;
  }
  const label = `${look.name}, ${look.shape} nails, ${FINISHES[look.finish]} finish`;
  return `<svg viewBox="0 0 220 112" role="img" aria-label="${esc(label)}" xmlns="http://www.w3.org/2000/svg"><defs>${defs}</defs>${nails}</svg>`;
}

// An open eye with lashes along the upper lid. Length, count, curl and where the fan is fullest all come from the look.
export function eyeSvg(look) {
  const P0 = [30, 76];
  const P1 = [110, 22];
  const P2 = [190, 76];
  let lashes = '';
  for (let i = 0; i < look.count; i++) {
    const t = (i + 0.5) / look.count;
    const u = 1 - t;
    const x = u * u * P0[0] + 2 * u * t * P1[0] + t * t * P2[0];
    const y = u * u * P0[1] + 2 * u * t * P1[1] + t * t * P2[1];
    let tx = 2 * u * (P1[0] - P0[0]) + 2 * t * (P2[0] - P1[0]);
    let ty = 2 * u * (P1[1] - P0[1]) + 2 * t * (P2[1] - P1[1]);
    const m = Math.hypot(tx, ty);
    tx /= m;
    ty /= m;
    let nx = ty;
    let ny = -tx;
    if (ny > 0) {
      nx = -nx;
      ny = -ny;
    }
    const w = look.shape === 'center' ? 0.55 + 0.7 * Math.sin(Math.PI * t) : look.shape === 'outer' ? 0.5 + 0.9 * t : 0.85 + 0.1 * Math.sin(Math.PI * t);
    const L = look.len * 26 * w;
    const flick = (t - 0.5) * 2 * look.curl * L * 0.6;
    const ex = x + nx * L + tx * flick;
    const ey = y + ny * L + ty * flick;
    const cx = x + nx * L * 0.55;
    const cy = y + ny * L * 0.55;
    lashes += `<path d="M${x.toFixed(1)} ${y.toFixed(1)}Q${cx.toFixed(1)} ${cy.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}" fill="none" stroke="rgb(var(--ink))" stroke-width="1.7" stroke-linecap="round"/>`;
  }
  return `<svg viewBox="0 0 220 120" role="img" aria-label="${esc(look.name)} lash style" xmlns="http://www.w3.org/2000/svg"><path d="M30 76Q110 22 190 76Q110 108 30 76Z" fill="rgb(var(--surface))" stroke="rgb(var(--ink))" stroke-width="1.6"/><circle cx="110" cy="70" r="17" fill="#5A3A2A"/><circle cx="110" cy="70" r="7" fill="#1B1010"/><circle cx="104" cy="64" r="3" fill="#fff" opacity=".8"/>${lashes}</svg>`;
}

// Eyeshadow, blush and lip swatches for a makeup look.
export function makeupSvg(look) {
  const [c1, c2, c3, c4] = look.colors;
  return `<svg viewBox="0 0 220 120" role="img" aria-label="${esc(look.name)} makeup palette" xmlns="http://www.w3.org/2000/svg"><defs><radialGradient id="${look.id}-b"><stop offset="0" stop-color="${c3}"/><stop offset="1" stop-color="${c3}" stop-opacity="0"/></radialGradient></defs><circle cx="50" cy="48" r="26" fill="${c1}"/><circle cx="76" cy="62" r="22" fill="${c2}"/><circle cx="104" cy="82" r="30" fill="url(#${look.id}-b)"/><path d="M138 72Q158 48 174 60Q190 48 210 72Q174 106 138 72Z" fill="${c4}"/><path d="M138 72Q174 80 210 72" fill="none" stroke="#000" stroke-opacity=".18"/></svg>`;
}

export function lookSvg(kind, look, uid) {
  if (kind === 'nails') return nailsSvg(look, uid);
  if (kind === 'lashes') return eyeSvg(look);
  return makeupSvg(look);
}