import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { NailHandArt } from './NailHandArt';

// API base. VITE_API_URL already includes /api, for example http://localhost:5000/api.
const API = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/$/, '');

// Uploaded images live on the API server; bundled asset imports are already URLs
const API_ORIGIN = API.replace(/\/api$/, '');
const imgUrl = (p) => (p && p.startsWith('/uploads') ? `${API_ORIGIN}${p}` : p);

const SLIDE_MS = 7000;

// Pick dark or light text for any background colour, so admin-entered colours stay readable
const readableOn = (hex) => {
  const m = /^#?([0-9a-f]{6})$/i.exec((hex || '').trim());
  if (!m) return '#26121B';
  const n = parseInt(m[1], 16);
  const brightness = (((n >> 16) & 255) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000;
  return brightness > 150 ? '#26121B' : '#FFFFFF';
};

const parseColors = (str) => {
  const list = (str || '').split(',').map((c) => c.trim()).filter(Boolean);
  return list.length ? list : ['#A3174F'];
};

// Convert a DB row (snake_case) into the shape the carousel uses
const normalize = (s) => {
  const title = (s.title || '').replace(/\\n/g, '\n'); // admin form can't hold a real line break
  return {
    image: imgUrl(s.image),
    bgColor: s.bg_color || '#F5E5EB',
    accent: s.accent || '#A3174F',
    tag: s.tag || '',
    title,
    subtitle: s.subtitle || '',
    cta: s.cta || 'Book a visit',
    link: s.link || '/booking',
    // No photo? The slide draws a hand of nails from these fields instead
    look: s.look_shape
      ? {
          name: s.look_name || title.split('\n')[0],
          shape: s.look_shape,
          finish: s.look_finish || 'glossy',
          colors: parseColors(s.look_colors),
        }
      : null,
  };
};

// Fallback slides: shown until the API returns slides, or if it fails / is empty
const DEFAULT_SLIDES = [
  {
    image: '/assets/nails3.png',
    bgColor: '#F5E5EB',
    accent: '#A3174F',
    tag: 'Lumière Nail Spa · Nairobi',
    title: 'Nails, lashes and makeup,\nbooked in a minute.',
    subtitle:
      'Pick your services, choose an artist, see real open times, and bring a saved look from the gallery along with you.',
    cta: 'Book a visit',
    link: '/booking',
    look: { name: "Cat's Eye Berry", shape: 'almond', finish: 'cateye', colors: ['#8E1F4A'] },
  },
  {
    image: '/assets/nails5.png',
    bgColor: '#FCE9DC',
    accent: '#C2410C',
    tag: 'Party sets',
    title: 'Soft colour and gold\nfor a night out',
    subtitle: 'Save a look from the gallery, then book it with an artist in Nairobi.',
    cta: 'Browse looks',
    link: '/inspo',
    look: { name: 'Nairobi Sunset', shape: 'coffin', finish: 'ombre', colors: ['#E8603C', '#F7B64B'] },
  },
  {
    image: '/assets/nails4.png',
    bgColor: '#F3EBE4',
    accent: '#7A3E58',
    tag: 'Bridal',
    title: 'Clean French\nfor the big day',
    subtitle: 'A crisp white tip on a square gel manicure. Pair it with a bridal makeup trial.',
    cta: 'See services',
    link: '/services',
    look: { name: 'Clean French', shape: 'square', finish: 'french', colors: ['#F4DDD4', '#FFFFFF'] },
  },
  {
    image: '/assets/nails6.png',
    bgColor: '#EEE7F6',
    accent: '#6D4A9C',
    tag: 'Everyday',
    title: 'A calm visit\nin Nairobi',
    subtitle: 'Monday to Saturday, 9:00 am to 6:00 pm. Closed Sundays.',
    cta: 'Meet your artists',
    link: '/team',
    look: {
      name: 'Jacaranda',
      shape: 'round',
      finish: 'glossy',
      colors: ['#8C6BB1', '#B79AD3', '#8C6BB1', '#B79AD3', '#8C6BB1'],
    },
  },
];

const FALLBACK_LOOK = DEFAULT_SLIDES[0].look;

// Hours, deposit and patch-test notes under the carousel.
// Later these can come from the settings API so the owner edits them in admin.
const SALON_INFO = [
  { label: 'Hours', text: 'Monday to Saturday, 9:00 am to 6:00 pm. Closed Sundays.' },
  { label: 'Deposit', text: '30% holds your slot. Pay the rest at the salon.' },
  {
    label: 'Lash patch test',
    text: 'First-time lash clients are asked to book a patch test 24 hours before.',
  },
];

function InfoStrip({ items }) {
  return (
    <dl className="mt-5 grid grid-cols-[repeat(auto-fit,minmax(min(100%,240px),1fr))] gap-x-8 gap-y-3 border-y border-line py-[22px]">
      {items.map((item) => (
        <div key={item.label}>
          <dt className="mb-0.5 text-[0.72rem] font-semibold uppercase tracking-[0.12em] text-muted">
            {item.label}
          </dt>
          <dd>{item.text}</dd>
        </div>
      ))}
    </dl>
  );
}

export const Hero = ({ info = SALON_INFO }) => {
  const [slides, setSlides] = useState(DEFAULT_SLIDES);
  const [current, setCurrent] = useState(0);
  const [animKey, setAnimKey] = useState(0);

  // People who ask for less motion get no auto-advance or progress bar
  const [autoplay] = useState(
    () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  // Load slides managed from the admin dashboard
  useEffect(() => {
    let ignore = false;
    fetch(`${API}/hero-slides`)
      .then((r) => r.json())
      .then((d) => {
        if (!ignore && d.success && d.slides?.length) {
          setSlides(d.slides.map(normalize));
          setCurrent(0);
          setAnimKey((k) => k + 1);
        }
      })
      .catch(() => {}); // keep defaults on failure
    return () => {
      ignore = true;
    };
  }, []);

  const goTo = (index) => {
    setCurrent((index + slides.length) % slides.length);
    setAnimKey((k) => k + 1);
  };

  useEffect(() => {
    if (!autoplay || slides.length < 2) return;
    const timer = setInterval(() => goTo(current + 1), SLIDE_MS);
    return () => clearInterval(timer);
  }, [current, slides.length, autoplay]);

  const slide = slides[current] || slides[0];
  const ink = readableOn(slide.bgColor);
  const lines = slide.title.split('\n');

  return (
    <>
      <section
        aria-roledescription="carousel"
        aria-label="Featured looks and offers"
        className="relative mt-6 min-h-[540px] overflow-hidden rounded-[20px] transition-colors duration-700 md:min-h-[480px]"
        style={{ backgroundColor: slide.bgColor, color: ink }}
      >
        {/* Slide number */}
        <div className="absolute top-5 left-5 z-20 text-xs font-medium tracking-widest opacity-60 sm:left-8 lg:left-12">
          {String(current + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}
        </div>

        {/* Content + art */}
        <div
          key={animKey}
          className="grid items-center gap-6 px-5 pt-16 pb-24 sm:px-8 md:grid-cols-[1.1fr_1fr] md:gap-10 lg:px-12"
        >
          <div>
            {slide.tag && (
              <span
                className="zuri-rise mb-4 inline-block w-fit rounded-md px-3 py-1.5 text-[0.72rem] font-semibold tracking-[0.1em]"
                style={{
                  background: `${slide.accent}22`,
                  border: `1px solid ${slide.accent}55`,
                }}
              >
                {slide.tag}
              </span>
            )}

            <h1 className="zuri-rise zuri-rise-2 text-[clamp(2.2rem,5.4vw,4rem)] leading-[1.03]">
              {lines.map((line, i) => (
                <span key={i}>
                  {line}
                  {i < lines.length - 1 && <br />}
                </span>
              ))}
            </h1>

            {slide.subtitle && (
              <p className="zuri-rise zuri-rise-3 mt-4 max-w-[46ch] text-[1.05rem] leading-relaxed opacity-80">
                {slide.subtitle}
              </p>
            )}

            {/* CTA is coloured with the slide's accent (works for admin-entered colours) */}
            <Link
              to={slide.link}
              style={{ background: slide.accent, color: readableOn(slide.accent) }}
              className="zuri-rise zuri-rise-4 mt-7 inline-flex min-h-[42px] w-fit items-center gap-2 rounded-[10px] px-5 py-2.5 font-semibold no-underline transition hover:brightness-110"
            >
              {slide.cta}
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                <path d="M5 12h14M12 5l7 7-7 7" />
              </svg>
            </Link>
          </div>

          <div className="zuri-rise zuri-rise-2 rounded-2xl bg-white/40 p-5">
            {slide.image ? (
              <img
                src={slide.image}
                alt={slide.title.replace(/\n/g, ' ')}
                className="max-h-[360px] w-full rounded-xl object-cover"
              />
            ) : (
              <NailHandArt look={slide.look || FALLBACK_LOOK} className="block h-auto w-full" />
            )}
          </div>
        </div>

        {/* Dots + arrows */}
        {slides.length > 1 && (
          <div className="absolute right-5 bottom-6 left-5 z-20 flex items-center justify-between sm:right-8 sm:left-8 lg:right-12 lg:left-12">
            <div className="flex items-center gap-1.5">
              {slides.map((_, i) => (
                <button
                  key={i}
                  onClick={() => goTo(i)}
                  className="h-2 rounded-full bg-current transition-all duration-300"
                  style={{ width: i === current ? 24 : 8, opacity: i === current ? 1 : 0.3 }}
                  aria-label={`Go to slide ${i + 1}`}
                  aria-current={i === current}
                />
              ))}
            </div>

            <div className="flex gap-2">
              {['prev', 'next'].map((dir) => (
                <button
                  key={dir}
                  onClick={() => goTo(dir === 'prev' ? current - 1 : current + 1)}
                  className="flex size-10 items-center justify-center rounded-full border border-current/30 transition hover:bg-black/10"
                  aria-label={dir === 'prev' ? 'Previous slide' : 'Next slide'}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <path d={dir === 'prev' ? 'M15 18l-6-6 6-6' : 'M9 18l6-6-6-6'} />
                  </svg>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Progress bar */}
        {autoplay && slides.length > 1 && (
          <div className="absolute right-0 bottom-0 left-0 z-20 h-[3px] bg-black/10">
            <div
              key={`prog-${animKey}`}
              className="h-full rounded-r"
              style={{ background: slide.accent, animation: `zuri-progress ${SLIDE_MS}ms linear forwards` }}
            />
          </div>
        )}

        <style>{`
          @keyframes zuri-progress { from { width: 0% } to { width: 100% } }
          @keyframes zuri-rise {
            from { opacity: 0; transform: translateY(12px) }
            to { opacity: 1; transform: translateY(0) }
          }
          .zuri-rise { animation: zuri-rise 0.5s ease both }
          .zuri-rise-2 { animation-delay: 0.12s }
          .zuri-rise-3 { animation-delay: 0.24s }
          .zuri-rise-4 { animation-delay: 0.36s }
          @media (prefers-reduced-motion: reduce) { .zuri-rise { animation: none } }
        `}</style>
      </section>

      <InfoStrip items={info} />
    </>
  );
};

export default Hero;
