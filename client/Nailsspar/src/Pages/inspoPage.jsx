import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Art from '../Components/inspo/Art';
import { HeartIcon } from '../Components/inspo/icons';
import { LOOKS, OCCASIONS, SERVICES } from '../Components/data/catalog';
import { ART_VARS, BTN, CHIP, EYEBROW, FOCUS_RING, ICON_BTN, SANS, SERIF, TAG, WRAP } from '../Components/inspo/ui';
import { FINISHES } from '../lib/artSvg';
import { kes } from '../lib/format';
import { useFavs } from '../lib/useFavs';
import { imgSrc, usePublishedInspo } from '../lib/useInspo';

const TABS = [
  ['nails', 'Nails'],
  ['lashes', 'Lashes'],
  ['makeup', 'Makeup'],
];
const SHAPES = ['almond', 'coffin', 'square', 'round'];
const NONE = { shape: '', finish: '', occ: '' };

const INSPO_ROUTE = '/inspo';
const BOOK_ROUTE = '/booking';

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const svcById = new Map(SERVICES.map((s) => [s.id, s]));
const occById = new Map(OCCASIONS.map((o) => [o.id, o.name]));
const ALL = Object.entries(LOOKS).flatMap(([kind, list]) => list.map((l) => ({ ...l, kind })));
const COUNTS = Object.fromEntries(Object.entries(LOOKS).map(([k, v]) => [k, v.length]));

const tagsFor = (l) => [...(l.kind === 'nails' ? [cap(l.shape), FINISHES[l.finish]] : l.kind === 'lashes' ? [l.style] : []), occById.get(l.occ)].filter(Boolean);

function FilterRow({ label, name, options, value, onPick }) {
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label={label}>
      {/* The label sits on its own line on phones so the chips get the full width. */}
      <span className="w-full text-xs font-semibold uppercase tracking-[.14em] text-[#5a3a4b] sm:w-20 sm:flex-none">{label}</span>
      {[['', 'All'], ...options].map(([id, text]) => (
        <button key={id || 'all'} type="button" className={CHIP} aria-pressed={value === id} onClick={() => onPick(name, id)}>
          {text}
        </button>
      ))}
    </div>
  );
}

function SaveButton({ look, saved, onToggle }) {
  return (
    <button type="button" className={ICON_BTN} aria-pressed={saved} aria-label={`${saved ? 'Remove' : 'Save'} ${look.name}`} onClick={() => onToggle(look.id)}>
      <HeartIcon filled={saved} />
    </button>
  );
}

// The image and title are a link to the look's own page: /inspo/:id
function Card({ look, saved, onToggle, onBook }) {
  const svc = svcById.get(look.svc);
  return (
    <article className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-[#3b1f2e]/10 bg-white">
      <Link to={`${INSPO_ROUTE}/${look.id}`} className={`block w-full text-left ${FOCUS_RING}`} aria-label={`View ${look.name}`}>
        <div className="bg-[#fbeff0] px-3.5 pb-2.5 pt-5">
          <Art kind={look.kind} look={look} />
        </div>
        <div className="grid gap-1 px-4 pt-4">
          <h3 className={`${SERIF} text-[1.4rem] font-bold leading-tight`}>{look.name}</h3>
          <p className="text-sm text-[#5a3a4b]">
            {svc.name} from {kes(svc.price)}
          </p>
        </div>
      </Link>
      <div className="flex flex-1 flex-col gap-3 p-4 pt-3">
        <div className="flex flex-wrap gap-1.5">
          {tagsFor(look).map((t) => (
            <span key={t} className={TAG}>{t}</span>
          ))}
        </div>
        <div className="mt-auto flex gap-2 pt-1">
          <SaveButton look={look} saved={saved} onToggle={onToggle} />
          <button type="button" className={`${BTN} flex-1`} onClick={() => onBook(look)}>
            Book this look
          </button>
        </div>
      </div>
    </article>
  );
}

/**
 * Full inspo page.
 * Props: `onBook(look)` runs when someone taps Book this look. Without it the visitor goes to /book
 * with the look in router state, ready for <BookingFlow look={...} />.
 * `homeHref` is the back link in the header.
 */
export default function InspoPage({ onBook, homeHref = '/' }) {
  const { favs, toggleFav } = useFavs();
  const { photos } = usePublishedInspo();
  const navigate = useNavigate();
  const [tab, setTab] = useState('nails');
  const [f, setF] = useState(NONE);

  useEffect(() => {
    document.title = 'Inspo | Lumière Nail Spa';
    window.scrollTo(0, 0);
  }, []);

  const book = (look) => {
    if (onBook) onBook(look);
    else navigate(BOOK_ROUTE, { state: { look: { id: look.id, name: look.name, svc: look.svc, artist: look.artist } } });
  };

  const shown = useMemo(() => {
    const pool = tab === 'saved' ? ALL.filter((l) => favs.includes(l.id)) : ALL.filter((l) => l.kind === tab);
    return pool.filter((l) => (!f.shape || l.shape === f.shape) && (!f.finish || l.finish === f.finish) && (!f.occ || l.occ === f.occ));
  }, [tab, f, favs]);

  const pick = (name, id) => setF((cur) => ({ ...cur, [name]: id }));
  const filtered = f.shape || f.finish || f.occ;
  const go = (id) => {
    setTab(id);
    setF(NONE);
  };

  if (photos.length) {
    const shownPhotos = tab === 'saved' ? photos.filter((p) => favs.includes(String(p.id))) : photos;
    return (
      <div className={`${SANS} overflow-x-clip bg-white text-[#3b1f2e]`} style={ART_VARS}>
        <header className="bg-[#3b1f2e] py-10 text-[#f6e7ea] sm:py-16">
          <div className={WRAP}>
            <Link to={homeHref} className={`inline-block text-sm text-[#e5ccd3] underline-offset-4 hover:text-white hover:underline ${FOCUS_RING}`}>
              &larr; Lumière Nail Spa
            </Link>
            <p className={`${EYEBROW} mt-6 text-[#e8a9b5]`}>Inspo</p>
            <h1 className={`${SERIF} mt-2 max-w-[18ch] text-[2.6rem] font-bold leading-[1.05] sm:text-[3.6rem]`}>Every set we love, in one place</h1>
            <p className="mt-4 max-w-[58ch] leading-relaxed text-[#e5ccd3]">
              {photos.length} published {photos.length === 1 ? 'look' : 'looks'} from the studio. Save the ones you like, then book with the right service already chosen.
            </p>
          </div>
        </header>
        <div className="border-b border-[#3b1f2e]/10 bg-white">
          <div className={`${WRAP} flex flex-wrap gap-2 py-3`}>
            <button type="button" className={CHIP} aria-pressed={tab !== 'saved'} onClick={() => go('nails')}>All <span className="tabular-nums opacity-70">{photos.length}</span></button>
            <button type="button" className={CHIP} aria-pressed={tab === 'saved'} onClick={() => go('saved')}>Saved <span className="tabular-nums opacity-70">{favs.length}</span></button>
          </div>
        </div>
        <main id="main" className={`${WRAP} py-8 sm:py-10`}>
          {shownPhotos.length ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {shownPhotos.map((p) => (
                <article key={p.id} className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-[#3b1f2e]/10 bg-white">
                  <Link to={`${INSPO_ROUTE}/${p.id}`} className={`block ${FOCUS_RING}`}>
                    <img src={imgSrc(p.image)} alt={p.alt || p.title} className="aspect-[4/5] w-full object-cover" />
                    <div className="grid gap-1 px-4 pt-4">
                      <h3 className={`${SERIF} text-[1.4rem] font-bold leading-tight`}>{p.title}</h3>
                      {p.service?.name && <p className="text-sm text-[#5a3a4b]">{p.service.name}</p>}
                    </div>
                  </Link>
                  <div className="flex flex-1 flex-col gap-3 p-4 pt-3">
                    <div className="flex flex-wrap gap-1.5">{(p.tags || []).map((t) => <span key={t} className={TAG}>{t}</span>)}</div>
                    <div className="mt-auto flex gap-2 pt-1">
                      <SaveButton look={{ id: String(p.id), name: p.title }} saved={favs.includes(String(p.id))} onToggle={toggleFav} />
                      <button type="button" className={`${BTN} flex-1`} onClick={() => book({ id: p.id, name: p.title, svc: p.service?.id, artist: p.artist?.id })}>Book this look</button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p className="rounded-2xl border border-dashed border-[#3b1f2e]/20 p-8 text-center text-[#5a3a4b]">Nothing saved yet. Tap the heart on any look to keep it here.</p>
          )}
        </main>
      </div>
    );
  }

  return (
    <div className={`${SANS} overflow-x-clip bg-white text-[#3b1f2e]`} style={ART_VARS}>
      <header className="bg-[#3b1f2e] py-10 text-[#f6e7ea] sm:py-16">
        <div className={WRAP}>
          <Link to={homeHref} className={`inline-block text-sm text-[#e5ccd3] underline-offset-4 hover:text-white hover:underline ${FOCUS_RING}`}>
            &larr; Lumière Nail Spa
          </Link>
          <p className={`${EYEBROW} mt-6 text-[#e8a9b5]`}>Inspo</p>
          <h1 className={`${SERIF} mt-2 max-w-[18ch] text-[2.6rem] font-bold leading-[1.05] sm:text-[3.6rem]`}>Every set we love, in one place</h1>
          <p className="mt-4 max-w-[58ch] leading-relaxed text-[#e5ccd3]">
            {ALL.length} looks across nails, lashes and makeup. Save the ones you like, open one for the price and artist, then book it with the right service already chosen.
          </p>
        </div>
      </header>

      <div className="border-b border-[#3b1f2e]/10 bg-white">
        <div className={`${WRAP} flex flex-wrap gap-2 py-3`} role="group" aria-label="Look type">
          {TABS.map(([id, text]) => (
            <button key={id} type="button" className={CHIP} aria-pressed={tab === id} onClick={() => go(id)}>
              {text} <span className="tabular-nums opacity-70">{COUNTS[id]}</span>
            </button>
          ))}
          <button type="button" className={CHIP} aria-pressed={tab === 'saved'} onClick={() => go('saved')}>
            Saved <span className="tabular-nums opacity-70">{favs.length}</span>
          </button>
        </div>
      </div>

      <main id="main" className={`${WRAP} py-8 sm:py-10`}>
        <div className="mb-7 grid gap-4">
          {tab === 'nails' && (
            <>
              <FilterRow label="Shape" name="shape" value={f.shape} onPick={pick} options={SHAPES.map((s) => [s, cap(s)])} />
              <FilterRow label="Finish" name="finish" value={f.finish} onPick={pick} options={Object.entries(FINISHES)} />
            </>
          )}
          <FilterRow label="Occasion" name="occ" value={f.occ} onPick={pick} options={OCCASIONS.map((o) => [o.id, o.name])} />
        </div>

        <div className="mb-4 flex items-center justify-between gap-3 text-sm text-[#5a3a4b]" aria-live="polite">
          <p>
            Showing {shown.length} {shown.length === 1 ? 'look' : 'looks'}
          </p>
          {filtered ? (
            <button type="button" className={`font-semibold text-[#a94560] underline-offset-4 hover:underline ${FOCUS_RING}`} onClick={() => setF(NONE)}>
              Clear filters
            </button>
          ) : null}
        </div>

        {shown.length ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((l) => (
              <Card key={l.id} look={l} saved={favs.includes(l.id)} onToggle={toggleFav} onBook={book} />
            ))}
          </div>
        ) : (
          <p className="rounded-2xl border border-dashed border-[#3b1f2e]/20 p-8 text-center text-[#5a3a4b]">
            {tab === 'saved' && !filtered ? 'Nothing saved yet. Tap the heart on any look to keep it here.' : 'No looks match these filters. Try clearing one.'}
          </p>
        )}
      </main>
    </div>
  );
}