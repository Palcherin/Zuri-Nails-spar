import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

/* ------------------------------------------------------------------------------------------
   SAMPLE TEAM. Replace names, photos and details with your real artists.
   - fields: one or two of nails | lashes | makeup | brows
   - image: path to a photo, e.g. '/team/amani.jpg'. Leave '' to show initials instead.
   - id: the value sent to the booking page as ?artist=<id>
------------------------------------------------------------------------------------------ */
const FIELDS = [
  ['nails', 'Nails'],
  ['lashes', 'Lashes'],
  ['makeup', 'Makeup'],
  ['brows', 'Brows'],
];
const FIELD_LABEL = Object.fromEntries(FIELDS);

const TEAM = [
  {
    id: 'amani',
    name: 'Amani Otieno',
    role: 'Senior nail artist',
    fields: ['nails'],
    image: '',
    years: 8,
    bio: 'Sculpted sets, chrome and fine hand-painted art. Bring a photo and she will fit it to your nail shape.',
    specialties: ['Acrylic sculpting', 'Chrome and cat-eye', 'Hand-painted art', 'Long coffin sets'],
    languages: ['English', 'Kiswahili'],
    days: 'Mon to Sat',
    from: 3000,
  },
  {
    id: 'njeri',
    name: 'Njeri Kamau',
    role: 'Nail and brow artist',
    fields: ['nails', 'brows'],
    image: '',
    years: 5,
    bio: 'Neat, natural looks. Gel manicures and pedicures, clean French tips and brows shaped to your face.',
    specialties: ['Gel manicure', 'Gel pedicure', 'French tips', 'Brow shape and tint'],
    languages: ['English', 'Kiswahili', 'Kikuyu'],
    days: 'Tue to Sat',
    from: 1500,
  },
  {
    id: 'wanjiru',
    name: 'Wanjiru Mwangi',
    role: 'Lash and brow artist',
    fields: ['lashes', 'brows'],
    image: '',
    years: 6,
    bio: 'From a light classic set to full volume fans. Also lash lifts and brow lamination for a brushed-up look.',
    specialties: ['Classic and hybrid sets', 'Volume fans', 'Lash lift and tint', 'Brow lamination'],
    languages: ['English', 'Kiswahili'],
    days: 'Mon to Fri',
    from: 3000,
  },
  {
    id: 'faith',
    name: 'Faith Achieng',
    role: 'Makeup artist',
    fields: ['makeup', 'lashes'],
    image: '',
    years: 7,
    bio: 'Bridal trials, event glam and everyday polish. Skin first, then colour. Lashes can be added to any look.',
    specialties: ['Bridal makeup', 'Soft glam', 'Full glam', 'Trials and touch-up kits'],
    languages: ['English', 'Kiswahili', 'Luo'],
    days: 'Wed to Sat',
    from: 3500,
  },
];

const BOOK_ROUTE = '/booking';
const kes = (n) => `KES ${n.toLocaleString('en-KE')}`;
const initials = (name) => name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();
const prettySlug = (s) => s.replace(/[-_]+/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
const joinFields = (fields) => fields.map((f) => FIELD_LABEL[f]).join(' and ');

const RING = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c9677e]';
const CHIP = `rounded-full border border-[#3b1f2e]/15 bg-white px-4 py-2 text-[.92rem] font-medium transition-colors hover:border-[#c9677e] aria-pressed:border-[#3b1f2e] aria-pressed:bg-[#3b1f2e] aria-pressed:text-white ${RING}`;
const CARD =
  'flex h-full flex-col overflow-hidden rounded-2xl border border-[#3b1f2e]/10 bg-white transition-colors hover:border-[#c9677e]/50 peer-checked:border-[#c9677e] peer-checked:ring-2 peer-checked:ring-[#c9677e] peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#c9677e]';

function Photo({ member }) {
  const [failed, setFailed] = useState(false);
  if (member.image && !failed) {
    return <img src={member.image} alt={`${member.name}, ${member.role}`} loading="lazy" onError={() => setFailed(true)} className="h-full w-full object-cover" />;
  }
  // No photo yet: dark purple tile with the artist's initials.
  return (
    <div aria-hidden="true" className="grid h-full w-full place-items-center bg-gradient-to-br from-[#44205f] to-[#1f0d2e]">
      <span className="font-['Cormorant_Garamond',serif] text-6xl font-bold text-[#f6eefa]/90">{initials(member.name)}</span>
    </div>
  );
}

const Tick = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5" aria-hidden="true">
    <path d="m5 12 5 5 9-10" />
  </svg>
);

function SelectedBadge() {
  return (
    <span className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-[#c9677e] px-3 py-1 text-[.78rem] font-semibold text-white shadow-md">
      <Tick /> Selected
    </span>
  );
}

function Fact({ label, children }) {
  return (
    <div className="flex justify-between gap-4 py-2">
      <dt className="text-[#5a3a4b]">{label}</dt>
      <dd className="text-right font-medium">{children}</dd>
    </div>
  );
}

function MemberCard({ member, selected, onSelect }) {
  const first = member.name.split(' ')[0];
  return (
    <li className="min-w-0">
      <label className="relative block h-full cursor-pointer">
        <input type="radio" name="artist" value={member.id} checked={selected} onChange={() => onSelect(member.id)} className="peer sr-only" />
        <div className={CARD}>
          <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#fbeff0] sm:aspect-[4/5]">
            <Photo member={member} />
            <div className="absolute inset-x-0 bottom-0 flex flex-wrap gap-1.5 bg-gradient-to-t from-[#150720]/80 to-transparent p-3 pt-10">
              {(member.fields || []).map((f) => (
                <span key={f} className="rounded-full bg-white/90 px-2.5 py-0.5 text-[.7rem] font-semibold uppercase tracking-wider text-[#3b1f2e]">
                  {FIELD_LABEL[f]}
                </span>
              ))}
            </div>
            {selected && <SelectedBadge />}
          </div>

          <div className="flex flex-1 flex-col p-5">
            <h3 className="font-['Cormorant_Garamond',serif] text-[1.6rem] font-bold leading-tight">{member.name}</h3>
            <p className="text-[.92rem] text-[#a94560]">{member.role}</p>
            <p className="mt-3 text-[.95rem] leading-relaxed text-[#5a3a4b]">{member.bio}</p>

            <ul className="mt-4 flex flex-wrap gap-1.5" aria-label={`${first}'s specialties`}>
              {(member.specialties || []).map((s) => (
                <li key={s} className="rounded-full bg-[#fbeff0] px-2.5 py-1 text-[.78rem] font-medium text-[#5a3a4b]">
                  {s}
                </li>
              ))}
            </ul>

            <dl className="mt-4 divide-y divide-[#3b1f2e]/10 border-t border-[#3b1f2e]/10 text-[.9rem]">
              <Fact label="Experience">{member.years} years</Fact>
              <Fact label="Works">{member.days}</Fact>
              <Fact label="Speaks">{(member.languages || []).join(', ')}</Fact>
              <Fact label="Services from">{kes(member.from)}</Fact>
            </dl>

            <div className="mt-auto pt-5">
              <span
                className={`flex min-h-[2.75rem] w-full items-center justify-center rounded-full px-5 text-[.95rem] font-semibold transition-colors ${
                  selected ? 'bg-[#3b1f2e] text-white' : 'border border-[#3b1f2e]/20 text-[#3b1f2e]'
                }`}
              >
                {selected ? `Booking with ${first}` : `Choose ${first}`}
              </span>
            </div>
          </div>
        </div>
      </label>
    </li>
  );
}

function AnyCard({ selected, onSelect }) {
  return (
    <li className="col-span-full min-w-0">
      <label className="relative block cursor-pointer">
        <input type="radio" name="artist" value="any" checked={selected} onChange={() => onSelect('any')} className="peer sr-only" />
        <div className={`${CARD} flex-row items-center gap-4 p-5 sm:p-6`}>
          <span aria-hidden="true" className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#fde3e8] to-[#f7cdd6] text-[#a94560]">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="h-6 w-6">
              <circle cx="9" cy="8" r="3" />
              <path d="M3.5 19c.6-3 2.7-4.5 5.5-4.5s4.9 1.5 5.5 4.5" />
              <path d="M17 6v6M14 9h6" />
            </svg>
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="font-['Cormorant_Garamond',serif] text-[1.4rem] font-bold leading-tight">No preference</h3>
            <p className="text-[.92rem] leading-relaxed text-[#5a3a4b]">We match you with whoever is free at your time. This usually gives you the most slots to choose from.</p>
          </div>
          {selected && (
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#c9677e] px-3 py-1 text-[.78rem] font-semibold text-white">
              <Tick /> Selected
            </span>
          )}
        </div>
      </label>
    </li>
  );
}

export default function TeamPage() {
  const [params] = useSearchParams();
  const service = params.get('service') || '';
  const startArtist = params.get('artist');
  const startField = params.get('field');

  const [field, setField] = useState(FIELD_LABEL[startField] ? startField : 'all');
  const [team, setTeam] = useState(TEAM);
  const [selected, setSelected] = useState(startArtist === 'any' || TEAM.some((m) => m.id === startArtist) ? startArtist : '');

  useEffect(() => {
    document.title = 'Our team | Lumière Nail Spa';
    window.scrollTo(0, 0);
    const API = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/$/, '');
    fetch(`${API}/artists`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (Array.isArray(d?.artists) && d.artists.length) setTeam(d.artists); })
      .catch(() => {});
  }, []);

  const shown = useMemo(() => team.filter((m) => field === 'all' || (m.fields || []).includes(field)), [field, team]);
  const chosen = team.find((m) => m.id === selected);

  const continueTo = useMemo(() => {
    const p = new URLSearchParams();
    if (service) p.set('service', service);
    if (selected) p.set('artist', selected);
    if (field !== 'all') p.set('field', field);
    return `${BOOK_ROUTE}?${p.toString()}`;
  }, [service, selected, field]);

  return (
    <main id="main" className={`bg-white font-['Jost',sans-serif] text-[#3b1f2e] ${selected ? 'pb-28' : 'pb-12'}`}>
      <section className="bg-[#fbeff0]">
        <div className="mx-auto w-[min(1240px,100%_-_40px)] py-12 sm:py-16">
          <p className="text-[.72rem] font-medium uppercase tracking-[.3em] text-[#c9677e]">Our team</p>
          <h1 className="mt-3 max-w-2xl font-['Cormorant_Garamond',serif] text-[2.6rem] font-bold leading-[1.05] sm:text-[3.6rem]">
            Choose who you book with
          </h1>
          <p className="mt-5 max-w-xl text-[1.05rem] leading-relaxed text-[#5a3a4b]">
            Each artist focuses on one or two fields, so you get someone who does this work every day.
            {service ? ` You are booking ${prettySlug(service)}.` : ''} Pick an artist, or let us match you.
          </p>
        </div>
      </section>

      <section className="mx-auto w-[min(1240px,100%_-_40px)] py-8 sm:py-10">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by field">
          {[['all', 'All artists'], ...FIELDS].map(([id, text]) => (
            <button key={id} type="button" className={CHIP} aria-pressed={field === id} onClick={() => setField(id)}>
              {text}
            </button>
          ))}
        </div>

        <fieldset className="mt-6 min-w-0 border-0 p-0">
          <legend className="sr-only">Choose your artist</legend>
          <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <AnyCard selected={selected === 'any'} onSelect={setSelected} />
            {shown.map((m) => (
              <MemberCard key={m.id} member={m} selected={selected === m.id} onSelect={setSelected} />
            ))}
          </ul>
        </fieldset>
      </section>

      {selected && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[#3b1f2e]/10 bg-white/95 backdrop-blur">
          <div className="mx-auto flex w-[min(1240px,100%_-_40px)] items-center justify-between gap-4 py-3 pb-[max(.75rem,env(safe-area-inset-bottom,0px))]">
            <p className="min-w-0 text-[.92rem]" role="status" aria-live="polite">
              <span className="block truncate font-semibold">{chosen ? chosen.name : 'Any available artist'}</span>
              <span className="block truncate text-[#5a3a4b]">{chosen ? joinFields(chosen.fields) : 'We will match you at checkout'}</span>
            </p>
            <div className="flex shrink-0 items-center gap-2">
              <button type="button" onClick={() => setSelected('')} className={`hidden rounded-full px-4 py-2.5 text-[.92rem] font-medium text-[#5a3a4b] hover:text-[#3b1f2e] sm:block ${RING}`}>
                Clear
              </button>
              <Link
                to={continueTo}
                className={`inline-flex min-h-[2.75rem] items-center justify-center rounded-full bg-gradient-to-br from-[#c9677e] to-[#a94560] px-6 font-semibold text-white shadow-[0_6px_18px_rgba(201,103,126,.35)] transition-transform hover:-translate-y-0.5 ${RING}`}
              >
                Continue to book
              </Link>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}