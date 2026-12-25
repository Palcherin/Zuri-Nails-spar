import { useId, useMemo } from 'react';

/* ------------------------------------------------------------------
   Shared nail artwork. Used by the hero now and by the gallery later,
   so the shapes and finish names live here with the drawing.
------------------------------------------------------------------ */

// Outline paths for each nail shape, drawn in a 40 x 104 box.
export const NAIL_SHAPES = {
  square: 'M6 18Q6 8 14 8H26Q34 8 34 18V82Q34 98 20 98Q6 98 6 82Z',
  round: 'M6 34Q6 8 20 8Q34 8 34 34V82Q34 98 20 98Q6 98 6 82Z',
  almond: 'M6 52Q8 22 20 6Q32 22 34 52V82Q34 98 20 98Q6 98 6 82Z',
  coffin: 'M5 56L12 8H28L35 56V82Q35 98 20 98Q5 98 5 82Z',
};

// Display names for the finish filter and image alt text.
export const FINISH_LABELS = {
  glossy: 'Glossy',
  chrome: 'Chrome',
  french: 'French',
  glitter: 'Glitter',
  matte: 'Matte',
  ombre: 'Ombre',
  cateye: 'Cat-eye',
};

const NAIL_W = 40;
const NAIL_H = 104;
const FINGER_SCALE = [0.86, 0.96, 1, 0.96, 0.9];

/* ---- deterministic random, so glitter looks the same on every render ---- */

const hash = (str) => {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

const seededRandom = (seed) => {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/* ---- small drawing pieces ---- */

const Gloss = () => (
  <rect x="9" y="14" width="5" height="68" rx="2.5" fill="#fff" opacity=".34" />
);

const GlitterDots = ({ seed }) => {
  const dots = useMemo(() => {
    const rand = seededRandom(hash(seed));
    return Array.from({ length: 26 }, () => ({
      cx: (4 + rand() * 32).toFixed(1),
      cy: (6 + rand() * 90).toFixed(1),
      r: (0.7 + rand() * 1.1).toFixed(2),
      fill: rand() > 0.45 ? '#F6DA86' : '#fff',
    }));
  }, [seed]);

  return dots.map((d, i) => (
    <circle key={i} cx={d.cx} cy={d.cy} r={d.r} fill={d.fill} opacity=".92" />
  ));
};

// The painted surface of one nail, depending on the finish.
const NailFill = ({ finish, color, colors, ids, seed }) => {
  const base = <rect width={NAIL_W} height={NAIL_H} fill={color} />;

  switch (finish) {
    case 'ombre':
      return (
        <>
          <rect width={NAIL_W} height={NAIL_H} fill={`url(#${ids.ombre})`} />
          <Gloss />
        </>
      );
    case 'chrome':
      return (
        <>
          {base}
          <rect width={NAIL_W} height={NAIL_H} fill={`url(#${ids.chrome})`} />
          <Gloss />
        </>
      );
    case 'french':
      return (
        <>
          {base}
          <path d="M0 0H40V24Q20 14 0 24Z" fill={colors[1]} />
          <Gloss />
        </>
      );
    case 'cateye':
      return (
        <>
          {base}
          <rect width={NAIL_W} height={NAIL_H} fill={`url(#${ids.cateye})`} />
        </>
      );
    case 'matte':
      return (
        <>
          {base}
          <rect width={NAIL_W} height={NAIL_H} fill="#000" opacity=".05" />
        </>
      );
    case 'glitter':
      return (
        <>
          {base}
          <GlitterDots seed={seed} />
        </>
      );
    default:
      return (
        <>
          {base}
          <Gloss />
        </>
      );
  }
};

/**
 * A drawn hand of five nails.
 *
 * look: { name, shape: 'square'|'round'|'almond'|'coffin',
 *         finish: 'glossy'|'chrome'|'french'|'glitter'|'matte'|'ombre'|'cateye',
 *         colors: string[] }   // one colour per nail, repeated if fewer than five
 */
export const NailHandArt = ({ look, className }) => {
  // useId returns ":r1:"-style strings; strip colons so url(#id) is safe in SVG.
  const uid = `nail${useId().replace(/:/g, '')}`;
  const ids = {
    clip: `${uid}-clip`,
    chrome: `${uid}-chrome`,
    ombre: `${uid}-ombre`,
    cateye: `${uid}-cateye`,
  };

  const shapePath = NAIL_SHAPES[look.shape] ?? NAIL_SHAPES.almond;
  const finishLabel = FINISH_LABELS[look.finish] ?? 'Glossy';

  return (
    <svg
      className={className}
      viewBox="0 0 220 112"
      role="img"
      aria-label={`${look.name}, ${look.shape} nails, ${finishLabel} finish`}
    >
      <defs>
        <clipPath id={ids.clip}>
          <path d={shapePath} />
        </clipPath>

        <linearGradient id={ids.chrome} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".85" />
          <stop offset=".4" stopColor="#fff" stopOpacity=".08" />
          <stop offset=".75" stopColor="#000" stopOpacity=".18" />
          <stop offset="1" stopColor="#fff" stopOpacity=".45" />
        </linearGradient>

        {look.finish === 'ombre' && (
          <linearGradient id={ids.ombre} x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor={look.colors[0]} />
            <stop offset="1" stopColor={look.colors[1] ?? look.colors[0]} />
          </linearGradient>
        )}

        {look.finish === 'cateye' && (
          <linearGradient id={ids.cateye} x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#000" stopOpacity=".4" />
            <stop offset=".38" stopColor="#000" stopOpacity="0" />
            <stop offset=".5" stopColor="#fff" stopOpacity=".6" />
            <stop offset=".62" stopColor="#000" stopOpacity="0" />
            <stop offset="1" stopColor="#000" stopOpacity=".4" />
          </linearGradient>
        )}
      </defs>

      {FINGER_SCALE.map((scale, i) => {
        const x = i * 44 + 2 + (NAIL_W - NAIL_W * scale) / 2;
        const y = 108 - NAIL_H * scale;
        const color = look.colors[i % look.colors.length];

        return (
          <g key={i} transform={`translate(${x.toFixed(1)},${y.toFixed(1)}) scale(${scale})`}>
            <g clipPath={`url(#${ids.clip})`}>
              <NailFill
                finish={look.finish}
                color={color}
                colors={look.colors}
                ids={ids}
                seed={`${look.name}-${i}`}
              />
            </g>
            <path d={shapePath} fill="none" stroke="#000" strokeOpacity=".2" />
          </g>
        );
      })}
    </svg>
  );
};

export default NailHandArt;