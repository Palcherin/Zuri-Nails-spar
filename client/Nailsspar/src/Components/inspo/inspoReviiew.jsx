import { Link } from 'react-router-dom';
import { LOOKS } from '../../Components/data/catalog';
import { imgSrc, usePublishedInspo } from '../../lib/useInspo';
import { FINISHES } from '../../lib/artSvg';
import { useFavs } from '../../lib/useFavs';
import Art from './Art';
import { ArrowIcon, HeartIcon } from '../../Components/inspo/icons';
import { BTN_ROSE, EYEBROW, FOCUS_RING_DARK, SANS, SERIF, WRAP } from './ui';

const INSPO_ROUTE = '/inspo';

// Five nail sets from the catalog. The first one fills a 2 x 2 block, the rest tile beside it.
const PICKS = [
  ['n2', 'col-span-2 row-span-2'],
  ['n3', ''],
  ['n4', ''],
  ['n7', ''],
  ['n9', ''],
];

const byId = new Map(LOOKS.nails.map((l) => [l.id, l]));
const INSPO = PICKS.map(([id, layout]) => ({ look: byId.get(id), layout })).filter((i) => i.look);

/**
 * Home page teaser for the inspo page.
 * Each tile opens that design's own page (/inspo/:id); the button opens the full inspo page.
 * Props: `route` is the inspo page path (default /inspo).
 */
export default function InspoPreview({ route = INSPO_ROUTE }) {
  const { favs, toggleFav } = useFavs();
  const { photos } = usePublishedInspo();
  const live = photos.slice(0, 5);

  return (
    <section id="inspo" aria-labelledby="inspo-heading" className={`${SANS} scroll-mt-24 overflow-x-clip bg-[#3b1f2e] py-14 text-[#f6e7ea] sm:py-24`}>
      <div className={WRAP}>
        <div className="mx-auto max-w-2xl text-center">
          <p className={`${EYEBROW} text-[#e8a9b5]`}>Nail inspo</p>
          <h2 id="inspo-heading" className={`${SERIF} mt-3 text-[2.2rem] font-bold leading-tight sm:text-[3rem]`}>
            Find the set you&rsquo;ll fall in love with
          </h2>
          <p className="mt-4 leading-relaxed text-[#e5ccd3]">A peek at the designs our clients love most. Save a few favourites, then bring them to your appointment.</p>
        </div>

        <ul className="mt-10 grid auto-rows-[150px] grid-cols-2 gap-3 sm:mt-12 sm:auto-rows-[190px] sm:gap-4 md:auto-rows-[220px] md:grid-cols-4">
          {live.length ? live.map((photo, i) => {
            const saved = favs.includes(String(photo.id));
            const layout = i === 0 ? 'col-span-2 row-span-2' : '';
            return (
              <li key={photo.id} className={`relative min-w-0 ${layout}`}>
                <Link to={`${route}/${photo.id}`} aria-label={`${photo.title}. View this design`} className={`group relative block h-full w-full overflow-hidden rounded-2xl bg-gradient-to-br from-[#5a3048] to-[#432235] ring-1 ring-[#7a4560]/60 ${FOCUS_RING_DARK}`}>
                  <img src={imgSrc(photo.image)} alt={photo.alt || photo.title} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#2a1420]/90 via-[#2a1420]/50 to-transparent p-3 pt-10 sm:p-4 sm:pt-12">
                    <p className={`${SERIF} text-[1.05rem] font-semibold leading-tight text-white sm:text-xl`}>{photo.title}</p>
                  </div>
                </Link>
                <button type="button" aria-pressed={saved} aria-label={`${saved ? 'Remove' : 'Save'} ${photo.title}`} onClick={() => toggleFav(String(photo.id))} className={`absolute right-2 top-2 grid h-11 w-11 place-items-center rounded-full bg-[#2a1420]/60 text-white backdrop-blur-sm sm:right-3 sm:top-3 ${FOCUS_RING_DARK}`}>
                  <HeartIcon filled={saved} />
                </button>
              </li>
            );
          }) : INSPO.map(({ look, layout }) => {
            const saved = favs.includes(look.id);
            return (
              <li key={look.id} className={`relative min-w-0 ${layout}`}>
                <Link
                  to={`${route}/${look.id}`}
                  aria-label={`${look.name}, ${FINISHES[look.finish]}. View this design`}
                  className={`group relative block h-full w-full overflow-hidden rounded-2xl bg-gradient-to-br from-[#5a3048] to-[#432235] ring-1 ring-[#7a4560]/60 transition duration-300 hover:ring-[#e8a9b5] ${FOCUS_RING_DARK}`}
                >
                  <Art
                    kind="nails"
                    look={look}
                    className="grid h-full w-full place-items-center p-3 pb-14 transition-transform duration-500 group-hover:scale-105 sm:p-4 sm:pb-16 [&_svg]:h-full [&_svg]:w-full"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#2a1420]/90 via-[#2a1420]/50 to-transparent p-3 pt-10 sm:p-4 sm:pt-12">
                    <span className="mb-1 inline-block rounded-full bg-white/15 px-2 py-0.5 text-[.62rem] font-medium uppercase tracking-wider text-white backdrop-blur-sm sm:mb-1.5 sm:px-2.5 sm:text-[.68rem]">
                      {FINISHES[look.finish]}
                    </span>
                    <p className={`${SERIF} text-[1.05rem] font-semibold leading-tight text-white sm:text-xl`}>{look.name}</p>
                  </div>
                </Link>
                <button
                  type="button"
                  aria-pressed={saved}
                  aria-label={`${saved ? 'Remove' : 'Save'} ${look.name}`}
                  onClick={() => toggleFav(look.id)}
                  className={`absolute right-2 top-2 grid h-11 w-11 place-items-center rounded-full bg-[#2a1420]/60 text-white backdrop-blur-sm transition hover:bg-[#2a1420]/80 aria-pressed:bg-[#e8a9b5] aria-pressed:text-[#2a1420] sm:right-3 sm:top-3 ${FOCUS_RING_DARK}`}
                >
                  <HeartIcon filled={saved} />
                </button>
              </li>
            );
          })}
        </ul>

        <div className="mt-10 flex justify-center sm:mt-12">
          <Link to={route} className={`${BTN_ROSE} group`}>
            View more inspo
            <ArrowIcon />
          </Link>
        </div>
      </div>
    </section>
  );
}