import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Art from '../../Components/inspo/Art';
import { HeartIcon } from '../../Components/inspo/icons';
import { ARTISTS, LOOKS, OCCASIONS, SERVICES } from '../../Components/data/catalog';
import { ART_VARS, BTN, EYEBROW, FOCUS_RING, ICON_BTN, SANS, SERIF, TAG, WRAP } from '../../Components/inspo/ui';
import { FINISHES } from '../../lib/artSvg';
import { duration, kes } from '../../lib/format';
import { useFavs } from '../../lib/useFavs';
import { imgSrc, usePublishedInspo } from '../../lib/useInspo';

const INSPO_ROUTE = '/inspo';
const BOOK_ROUTE = '/booking';

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const svcById = new Map(SERVICES.map((s) => [s.id, s]));
const artistById = new Map(ARTISTS.map((a) => [a.id, a]));
const occById = new Map(OCCASIONS.map((o) => [o.id, o.name]));
const ALL = Object.entries(LOOKS).flatMap(([kind, list]) => list.map((l) => ({ ...l, kind })));
const byId = new Map(ALL.map((l) => [l.id, l]));

const tagsFor = (l) =>
  [...(l.kind === 'nails' ? [cap(l.shape), FINISHES[l.finish]] : l.kind === 'lashes' ? [l.style] : []), occById.get(l.occ)].filter(Boolean);

// Looks of the same kind that share the most with this one (shape, finish, occasion).
function relatedTo(look, count = 3) {
  const score = (l) => (l.shape && l.shape === look.shape ? 1 : 0) + (l.finish && l.finish === look.finish ? 1 : 0) + (l.occ && l.occ === look.occ ? 1 : 0);
  return ALL.filter((l) => l.kind === look.kind && l.id !== look.id)
    .sort((a, b) => score(b) - score(a))
    .slice(0, count);
}

/**
 * Page for one look, shown at /inspo/:id (for example /inspo/n2).
 * Route:  <Route path="/inspo/:id" element={<InspoDetail />} />
 * Props:  `onBook(look)` runs when someone taps Book this look. Without it the visitor goes to /book
 *         with the look in router state, ready for <BookingFlow look={...} />.
 */
export default function InspoDetail({ onBook }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const { favs, toggleFav } = useFavs();
  const { photos, ready } = usePublishedInspo();
  const photo = photos.find((p) => String(p.id) === String(id));
  const look = photo ? null : byId.get(id);
  const related = useMemo(() => (look ? relatedTo(look) : []), [look]);

  useEffect(() => {
    document.title = photo ? `${photo.title} | Lumière Nail Spa` : look ? `${look.name} | Lumière Nail Spa` : 'Look not found | Lumière Nail Spa';
    window.scrollTo(0, 0);
  }, [look, photo]);

  const book = (l) => {
    if (onBook) onBook(l);
    else navigate(BOOK_ROUTE, { state: { look: { id: l.id, name: l.name, svc: l.svc, artist: l.artist } } });
  };

  if (photo) {
    const savedPhoto = favs.includes(String(photo.id));
    return (
      <div className={`${SANS} overflow-x-clip bg-white text-[#3b1f2e]`} style={ART_VARS}>
        <header className="bg-[#3b1f2e] py-6 text-[#f6e7ea] sm:py-8">
          <div className={WRAP}>
            <Link to={INSPO_ROUTE} className={`inline-block text-sm text-[#e5ccd3] underline-offset-4 hover:text-white hover:underline ${FOCUS_RING}`}>&larr; All inspo</Link>
          </div>
        </header>
        <main id="main" className={`${WRAP} py-8 sm:py-12`}>
          <div className="grid gap-8 md:grid-cols-2 md:items-start md:gap-12">
            <img src={imgSrc(photo.image)} alt={photo.alt || photo.title} className="w-full rounded-2xl object-cover" />
            <div className="grid gap-6">
              <div>
                <p className={`${EYEBROW} text-[#5a3a4b]`}>Studio look</p>
                <h1 className={`${SERIF} mt-2 text-[2.4rem] font-bold leading-[1.05] sm:text-[3rem]`}>{photo.title}</h1>
                <div className="mt-4 flex flex-wrap gap-1.5">{(photo.tags || []).map((t) => <span key={t} className={TAG}>{t}</span>)}</div>
              </div>
              {photo.description && <p className="max-w-[58ch] text-sm leading-relaxed text-[#5a3a4b]">{photo.description}</p>}
              <div className="flex gap-2">
                <button type="button" className={ICON_BTN} aria-pressed={savedPhoto} aria-label={`${savedPhoto ? 'Remove' : 'Save'} ${photo.title}`} onClick={() => toggleFav(String(photo.id))}>
                  <HeartIcon filled={savedPhoto} />
                </button>
                <button type="button" className={`${BTN} flex-1`} onClick={() => book({ id: photo.id, name: photo.title, svc: photo.service?.id, artist: photo.artist?.id })}>Book this look</button>
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (!ready && /^\d+$/.test(id)) {
    return <div className={`${SANS} min-h-screen bg-white p-24 text-center text-[#5a3a4b]`}>Loading this look...</div>;
  }

  if (!look) {
    return (
      <div className={`${SANS} min-h-screen bg-white text-[#3b1f2e]`}>
        <div className={`${WRAP} py-24 text-center`}>
          <h1 className={`${SERIF} text-3xl font-bold`}>We could not find that look</h1>
          <p className="mt-3 text-[#5a3a4b]">It may have been removed. Browse the full collection to find another.</p>
          <Link to={INSPO_ROUTE} className={`${BTN} mt-8 inline-flex`}>
            Back to inspo
          </Link>
        </div>
      </div>
    );
  }

  const svc = svcById.get(look.svc);
  const artist = artistById.get(look.artist);
  const saved = favs.includes(look.id);

  return (
    <div className={`${SANS} overflow-x-clip bg-white text-[#3b1f2e]`} style={ART_VARS}>
      <header className="bg-[#3b1f2e] py-6 text-[#f6e7ea] sm:py-8">
        <div className={WRAP}>
          <Link to={INSPO_ROUTE} className={`inline-block text-sm text-[#e5ccd3] underline-offset-4 hover:text-white hover:underline ${FOCUS_RING}`}>
            &larr; All inspo
          </Link>
        </div>
      </header>

      <main id="main" className={`${WRAP} py-8 sm:py-12`}>
        <div className="grid gap-8 md:grid-cols-2 md:items-start md:gap-12">
          <div className="overflow-hidden rounded-2xl border border-[#3b1f2e]/10 bg-[#fbeff0] px-6 pb-5 pt-10 sm:px-10">
            <Art kind={look.kind} look={look} />
          </div>

          <div className="grid gap-6">
            <div>
              <p className={`${EYEBROW} text-[#5a3a4b]`}>{cap(look.kind)} look</p>
              <h1 className={`${SERIF} mt-2 text-[2.4rem] font-bold leading-[1.05] sm:text-[3rem]`}>{look.name}</h1>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {tagsFor(look).map((t) => (
                  <span key={t} className={TAG}>{t}</span>
                ))}
              </div>
            </div>

            <dl className="grid gap-3 text-sm">
              <div className="flex justify-between gap-4 border-b border-[#3b1f2e]/10 pb-3">
                <dt className="text-[#5a3a4b]">Service</dt>
                <dd className="text-right font-medium">{svc.name}</dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-[#3b1f2e]/10 pb-3">
                <dt className="text-[#5a3a4b]">Price</dt>
                <dd className="font-medium tabular-nums">from {kes(svc.price)}</dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-[#3b1f2e]/10 pb-3">
                <dt className="text-[#5a3a4b]">Time</dt>
                <dd className="font-medium tabular-nums">{duration(svc.min)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#5a3a4b]">Artist</dt>
                <dd className="text-right font-medium">
                  {artist.name}
                  <span className="block text-xs font-normal text-[#5a3a4b]">{artist.role}</span>
                </dd>
              </div>
            </dl>

            <p className="max-w-[58ch] text-sm leading-relaxed text-[#5a3a4b]">{svc.note}. Colours and finish can be adjusted on the day.</p>

            <div className="flex gap-2">
              <button
                type="button"
                className={ICON_BTN}
                aria-pressed={saved}
                aria-label={`${saved ? 'Remove' : 'Save'} ${look.name}`}
                onClick={() => toggleFav(look.id)}
              >
                <HeartIcon filled={saved} />
              </button>
              <button type="button" className={`${BTN} flex-1`} onClick={() => book(look)}>
                Book this look
              </button>
            </div>
          </div>
        </div>

        {related.length > 0 && (
          <section className="mt-14 sm:mt-20" aria-labelledby="related-heading">
            <h2 id="related-heading" className={`${SERIF} text-2xl font-bold sm:text-3xl`}>You may also like</h2>
            <ul className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-3">
              {related.map((r) => (
                <li key={r.id} className="min-w-0">
                  <Link
                    to={`${INSPO_ROUTE}/${r.id}`}
                    aria-label={`View ${r.name}`}
                    className={`block overflow-hidden rounded-2xl border border-[#3b1f2e]/10 bg-white ${FOCUS_RING}`}
                  >
                    <div className="bg-[#fbeff0] px-3.5 pb-2.5 pt-5">
                      <Art kind={r.kind} look={r} />
                    </div>
                    <div className="grid gap-1 p-4">
                      <h3 className={`${SERIF} text-[1.3rem] font-bold leading-tight`}>{r.name}</h3>
                      <p className="text-sm text-[#5a3a4b]">
                        {svcById.get(r.svc).name} from {kes(svcById.get(r.svc).price)}
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </div>
  );
}