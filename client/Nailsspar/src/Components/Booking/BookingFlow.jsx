import React, { useEffect, useMemo, useRef, useState } from 'react'
import { getIntent, clearIntent, onIntentChange } from '../../lib/booking'
import DesignPicker from './DesignPicker'
/* Booking flow connected to the backend. Needs only React and Tailwind.
   - Open times come from the server, so two clients can never take the same time.
   - When the client books, the booking is saved to the database (as pending, with the time held).
   - When the deposit is paid the booking is confirmed in the database.
   - The server emails the admin at both moments: see backend/services/mailer.js.
   - The M-Pesa deposit is still SIMULATED. It only works while the server has PAYMENT_MODE=demo.
   Use it with:  <BookingFlow />
   To open it for a chosen inspo look:  <BookingFlow look={{ id, name, svc, artist }} onClearLook={fn} />
   (svc and artist are ids from the lists below; unknown ids are ignored.)
   API address: set VITE_API_URL (for example https://api.yoursite.com/api). Without it, '/api' on the same site is used.
   With Create React App, replace import.meta.env.VITE_API_URL with process.env.REACT_APP_API_URL.
   The services, artists and constants below must match backend/config/catalog.js. The server works out
   the real price, duration and deposit itself. */

const API = import.meta.env.VITE_API_URL || '/api'

const HOLD_MIN = 15      // an unpaid booking keeps its time this long
const TRAVEL_FEE = 500   // KES added to home visits
const TRAVEL_MINS = 30   // travel time blocked for home visits
const RATE = 0.3         // deposit share of the total
const OPEN = 540, CLOSE = 1080 // 9:00 am to 6:00 pm

const CATS = [['nails', 'Nails'], ['lashes', 'Lashes'], ['makeup', 'Makeup'], ['brows', 'Brows']]
const SERVICES = [
  { id: 'gmani', cat: 'nails', name: 'Gel manicure', min: 45, price: 1500 },
  { id: 'gpedi', cat: 'nails', name: 'Gel pedicure', min: 60, price: 2500 },
  { id: 'build', cat: 'nails', name: 'Builder gel extensions', min: 90, price: 3000 },
  { id: 'acryl', cat: 'nails', name: 'Acrylic full set', min: 105, price: 3500 },
  { id: 'art', cat: 'nails', name: 'Nail art, per set', min: 30, price: 800 },
  { id: 'lclass', cat: 'lashes', name: 'Classic lash set', min: 90, price: 3500 },
  { id: 'lhyb', cat: 'lashes', name: 'Hybrid lash set', min: 105, price: 4500 },
  { id: 'llift', cat: 'lashes', name: 'Lash lift and tint', min: 60, price: 3000 },
  { id: 'msoft', cat: 'makeup', name: 'Soft glam makeup', min: 60, price: 3500 },
  { id: 'mbride', cat: 'makeup', name: 'Bridal day makeup', min: 120, price: 12000 },
  { id: 'bshape', cat: 'brows', name: 'Brow shape and tint', min: 30, price: 1500 },
]
const ARTISTS = [
  { id: 'amani', name: 'Amani', role: 'Senior nail artist', cats: ['nails'] },
  { id: 'njeri', name: 'Njeri', role: 'Nail and brow artist', cats: ['nails', 'brows'] },
  { id: 'wanjiru', name: 'Wanjiru', role: 'Lash and brow artist', cats: ['lashes', 'brows'] },
  { id: 'faith', name: 'Faith', role: 'Makeup and lash artist', cats: ['makeup', 'lashes'] },
]
const GROUPS = [['Morning', 0, 720], ['Afternoon', 720, 960], ['Evening', 960, 1440]]
const STEPS = ['Services', 'Where and when', 'Details and deposit']

/* ---------- helpers ---------- */
const pad = (n) => String(n).padStart(2, '0')
const kes = (n) => 'KES ' + Math.round(n).toLocaleString('en-US')
const dur = (m) => (m >= 60 ? Math.floor(m / 60) + ' h' : '') + (m >= 60 && m % 60 ? ' ' : '') + (m % 60 ? (m % 60) + ' min' : '')
const clock = (m) => { const h = Math.floor(m / 60); return `${((h + 11) % 12) + 1}:${pad(m % 60)} ${h >= 12 ? 'pm' : 'am'}` }
const at = (ms) => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const DAYS = Array.from({ length: 12 }, (_, i) => {
  const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + i)
  return { key: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, d, closed: d.getDay() === 0 }
})
const dayLabel = (k) => { const d = new Date(k + 'T00:00'); return `${WD[d.getDay()]} ${d.getDate()} ${MO[d.getMonth()]}` }
const depositFor = (total) => Math.max(500, Math.round((total * RATE) / 50) * 50)
const phoneOk = (p) => /^(\+?254|0)[17]\d{8}$/.test(p.replace(/[\s-]/g, ''))

// `busy` is the list of taken times from the server: [{ aid, date, start, mins }]
function isFree(busy, aid, date, start, mins, now) {
  if (date === DAYS[0].key) { const n = new Date(now); if (start < n.getHours() * 60 + n.getMinutes() + 60) return false }
  return !busy.some((b) => b.aid === aid && b.date === date && start < b.start + b.mins && b.start < start + mins)
}

/* ---------- server ---------- */
async function api(path, opts = {}) {
  const res = await fetch(API + path, {
    ...opts,
    headers: { 'Content-Type': 'application/json' },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  })
  let data = null
  try { data = await res.json() } catch {}
  if (!res.ok) {
    const e = new Error(data?.message || 'Request failed')
    e.status = res.status; e.data = data
    throw e
  }
  return data
}
// Turns the server's booking into the shape this component uses.
const fromApi = (b) => ({ ...b, an: b.artistName, aid: b.artistId, ids: b.serviceIds, holdUntil: b.holdUntil ? new Date(b.holdUntil).getTime() : null })

// Only the reference of an unpaid booking is kept in the browser, so it survives a refresh.
const RKEY = 'booking-current-ref'
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} }

/* ---------- styles ---------- */
const btn = 'inline-flex min-h-[44px] items-center justify-center rounded-full border-2 border-[#B8325A] bg-[#B8325A] px-5 font-bold text-white hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45'
const ghost = 'inline-flex min-h-[44px] items-center justify-center rounded-full border-2 border-[#e6d6d3] bg-transparent px-5 font-bold text-[#20181C] hover:bg-[#f5e4e1] disabled:cursor-not-allowed disabled:opacity-45'
const sm = 'min-h-[34px] px-3.5 text-sm'
const field = 'w-full rounded-lg border border-[#e6d6d3] bg-[#FBF3F0] px-3 py-2.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B8325A]'
const opt = (on) => `grid rounded-xl border px-3.5 py-3 text-left ${on ? 'border-[#B8325A] bg-[#f5e4e1]' : 'border-[#e6d6d3] bg-white'}`
const chip = (on) => `rounded-full border px-3.5 py-1.5 text-sm font-medium ${on ? 'border-[#20181C] bg-[#20181C] text-white' : 'border-[#e6d6d3] bg-white'}`
const slotCls = (on) => `rounded-[10px] border px-1 py-2 font-medium tabular-nums disabled:cursor-not-allowed disabled:line-through disabled:opacity-40 ${on ? 'border-[#B8325A] bg-[#B8325A] text-white' : 'border-[#e6d6d3] bg-white hover:border-[#B8325A]'}`
const notice = 'rounded-xl bg-[#f5e4e1] px-3.5 py-3 text-sm'
const Eyebrow = ({ children }) => <p className='mb-2 text-xs font-bold uppercase tracking-[.14em] text-[#6b5a60]'>{children}</p>
const Row = ({ k, v }) => <div className='flex justify-between gap-3'><dt className='text-[#6b5a60]'>{k}</dt><dd className='m-0 text-right font-semibold tabular-nums'>{v}</dd></div>
const Err = ({ m }) => (m ? <span className='text-[.82rem] font-medium text-[#a85f00]' role='alert'>{m}</span> : null)

export default function BookingFlow({ look = null, onClearLook }) {
  /* ---------- what asked us to start ----------
     These hooks must live INSIDE the component (they were at the top of the file before,
     which caused "Invalid hook call"). */
  const [intent, setIntentState] = useState(getIntent)   // saved by a Book button elsewhere
  const [lookSel, setLookSel] = useState(null)           // the design chosen for this booking
  const rootRef = useRef(null)
  useEffect(() => onIntentChange(() => setIntentState(getIntent())), [])
  // A look passed as a prop (old way) or the saved choice (new way).
  const ext = look ? { look, svc: look.svc, artist: look.artist, at: look.id } : intent
  const extKey = ext ? `${ext.look?.id || ''}|${ext.svc || ''}|${ext.at || ''}` : ''

  const [busy, setBusy] = useState([])      // taken times, from the server
  const [loaded, setLoaded] = useState(false)
  const [loadErr, setLoadErr] = useState(false)
  const [bk, setBk] = useState(null)        // the client's current booking, from the server
  const [now, setNow] = useState(Date.now())
  const [s, set] = useState(() => ({ cart: [], place: 'studio', area: '', landmark: '', artist: 'any', date: DAYS.find((d) => !d.closed).key, time: null, step: 1, name: '', phone: '', errors: {}, stage: 'form', ref: null, tab: 'nails', msg: '', saving: false }))
  const patch = (p) => set((x) => ({ ...x, ...p }))

  // Open times from the server, refreshed every 15 seconds so other clients' bookings appear.
  const loadBusy = () => api(`/bookings/availability?from=${DAYS[0].key}&to=${DAYS[DAYS.length - 1].key}`)
    .then((r) => { setBusy(r.busy); setLoaded(true); setLoadErr(false) })
    .catch(() => setLoadErr(true))
  useEffect(() => {
    loadBusy()
    const id = setInterval(() => { setNow(Date.now()); loadBusy() }, 15000)
    return () => clearInterval(id)
  }, [])

  // Came back after a refresh: pick up an unpaid booking, unless a design or service was just chosen.
  useEffect(() => {
    const ref = read(RKEY, null)
    if (!ref || ext) return
    api(`/bookings/${ref}`).then((b) => {
      if (b.status !== 'pending') return write(RKEY, null)
      setBk(fromApi(b))
      set((x) => ({ ...x, ref, stage: 'pending', name: b.name, phone: b.phone }))
    }).catch((e) => { if (e.status === 404) write(RKEY, null) })
  }, [])

  // A design or service was chosen elsewhere: start a fresh booking with it already selected.
  useEffect(() => {
    if (!ext) return
    write(RKEY, null); setBk(null)
    const svc = SERVICES.find((v) => v.id === ext.svc)
    const art = ARTISTS.find((a) => a.id === ext.artist)
    if (ext.svc && !svc) console.warn('Unknown service id in the booking choice:', ext.svc)
    setLookSel(ext.look || null)
    set((x) => ({ ...x, stage: 'form', ref: null, cart: svc ? [svc.id] : [], tab: svc ? svc.cat : x.tab,
      artist: art && svc && art.cats.includes(svc.cat) ? art.id : 'any', time: null, step: svc ? 2 : 1, errors: {}, msg: '' }))
    rootRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [extKey])

  const home = s.place === 'home'
  const items = s.cart.map((id) => SERVICES.find((v) => v.id === id))
  const mins = items.reduce((a, v) => a + v.min, 0) + (home ? TRAVEL_MINS : 0)
  const total = items.reduce((a, v) => a + v.price, 0) + (home ? TRAVEL_FEE : 0)
  const deposit = depositFor(total)
  const cats = [...new Set(items.map((v) => v.cat))]
  const eligible = ARTISTS.filter((a) => cats.every((c) => a.cats.includes(c)))
  const artist = eligible.some((a) => a.id === s.artist) ? s.artist : 'any'
  const slots = useMemo(() => {
    if (!loaded || !items.length || !eligible.length) return []
    const pool = eligible.filter((a) => artist === 'any' || a.id === artist)
    const out = []
    for (let t = OPEN; t + mins <= CLOSE; t += 30) out.push({ t, who: pool.find((a) => isFree(busy, a.id, s.date, t, mins, now)) })
    return out
  }, [busy, loaded, s.cart, s.place, artist, s.date, now])
  const time = slots.some((x) => x.t === s.time && x.who) ? s.time : null
  let step = s.step
  if (!s.cart.length || !eligible.length) step = 1
  else if (step > 2 && time == null) step = 2

  const open = slots.filter((x) => x.who).length
  const who = ARTISTS.find((a) => a.id === (artist === 'any' ? slots.find((x) => x.t === time)?.who?.id : artist))
  const where = (b) => (b.place === 'home' ? `at your home in ${b.area}` : 'at the studio')

  // Previous / Next navigation
  const areaOk = !home || s.area.trim().length >= 2
  const canNext = step === 1 ? items.length > 0 && eligible.length > 0 : step === 2 ? time != null && areaOk : false
  const hint = step === 1 ? (!items.length ? 'Add a service to continue.' : !eligible.length ? 'Remove a service so one artist can do the visit.' : '')
    : step === 2 ? (time == null ? (open > 0 ? 'Choose a time to continue.' : '') : !areaOk ? 'Enter your area to continue.' : '') : ''
  const goPrev = () => patch({ step: Math.max(1, step - 1), msg: '' })
  const goNext = () => { if (canNext) patch({ step: Math.min(STEPS.length, step + 1), msg: '' }) }

  const toggle = (id) => {
    const next = s.cart.includes(id) ? s.cart.filter((c) => c !== id) : [...s.cart, id]
    if (lookSel && !next.includes(lookSel.svc)) setLookSel(null)
    patch({ cart: next, time: null })
  }
  const validate = () => {
    const E = {}
    if (s.name.trim().length < 2) E.name = 'Enter your full name.'
    if (!phoneOk(s.phone)) E.phone = 'Enter a Kenyan number such as 0712 345 678.'
    if (home && s.area.trim().length < 2) E.area = 'Tell us your area so we can plan the trip.'
    return E
  }
  const pickLook = (l) => {
    setLookSel(l)
    if (l && eligible.some((a) => a.id === l.artist)) patch({ artist: l.artist, time: null })
  }
  // The time can no longer be had: forget the booking and send the client back to pick a new time.
  const startAgain = (msg, keep) => {
    write(RKEY, null); setBk(null); loadBusy()
    set((x) => ({ ...x, saving: false, stage: 'form', step: 2, time: null, ref: null, msg, ...(keep || {}) }))
  }

  // Saves the booking to the database as PENDING and holds its time. With payNow it goes straight to the M-Pesa step.
  const submit = async (payNow) => {
    const E = validate()
    if (Object.keys(E).length) return patch({ errors: E, step: E.area ? 2 : 3 })
    patch({ saving: true, msg: '' })
    try {
      const b = fromApi(await api('/bookings', {
        method: 'POST',
        body: { services: s.cart, place: s.place, area: s.area.trim(), landmark: s.landmark.trim(), date: s.date, start: time, artist, name: s.name.trim(), phone: s.phone.trim(), look: lookSel ? lookSel.name : '' },
      }))
      setBk(b); write(RKEY, b.ref); loadBusy(); clearIntent()
      patch({ saving: false, ref: b.ref, stage: payNow ? 'paying' : 'pending', errors: {}, msg: '' })
    } catch (e) {
      if (e.status === 409) return startAgain(e.message)
      if (e.status === 400 && e.data?.errors) return patch({ saving: false, errors: e.data.errors, step: e.data.errors.area ? 2 : 3, msg: e.data.message || '' })
      patch({ saving: false, msg: e.status === 400 ? e.message : 'We could not save your booking. Check your connection and try again.' })
    }
  }

  // Pay for a booking that is still pending. The server checks the time is still free and restarts the hold.
  const payPending = async () => {
    patch({ saving: true, msg: '' })
    try {
      setBk(fromApi(await api(`/bookings/${bk.ref}/pay`, { method: 'POST' })))
      patch({ saving: false, stage: 'paying' })
    } catch (e) {
      if (e.status === 409) return startAgain(e.message, { cart: bk.ids, place: bk.place, area: bk.area })
      patch({ saving: false, msg: 'We could not reach the server. Please try again.' })
    }
  }

  // The client has paid: the server reserves the time and emails the admin.
  const approve = async () => {
    if (!bk || bk.status === 'confirmed' || s.saving) return
    patch({ saving: true, msg: '' })
    try {
      setBk(fromApi(await api(`/bookings/${bk.ref}/confirm`, { method: 'POST' })))
      write(RKEY, null); loadBusy()
      patch({ saving: false, stage: 'done' })
    } catch (e) {
      if (e.status === 409) return startAgain(e.message, { cart: bk.ids, place: bk.place, area: bk.area })
      patch({ saving: false, stage: 'pending', msg: e.status === 403 ? e.message : 'We could not confirm the payment. Your booking stays pending, please try again.' })
    }
  }
  const cancelPay = () => patch({ stage: 'pending', msg: 'The payment was cancelled. Your booking stays pending until the deposit is paid.' })
  const reset = () => { write(RKEY, null); setBk(null); setLookSel(null); set((x) => ({ ...x, cart: [], time: null, step: 1, stage: 'form', ref: null, errors: {}, msg: '', saving: false })) }
  const held = bk && bk.holdUntil > now

  let panel
  if (s.stage === 'done' && bk) {
    panel = (
      <div className='grid gap-4'>
        <Eyebrow>Reserved</Eyebrow>
        <div className='font-serif text-3xl font-bold tracking-wide text-[#B8325A]'>{bk.ref}</div>
        <p>{bk.name.split(' ')[0]}, your time is reserved with <b>{bk.an}</b> on <b>{dayLabel(bk.date)}</b> at <b>{clock(bk.start)}</b>, {where(bk)}.</p>
        {bk.look && <p className='text-sm text-[#6b5a60]'>Look to bring: <b>{bk.look}</b></p>}
        <p className='text-sm text-[#6b5a60]'>Deposit of {kes(bk.deposit)} received (receipt {bk.receipt}). The balance of {kes(bk.total - bk.deposit)} is paid at the visit.</p>
        <button className={`${btn} justify-self-end`} onClick={reset}>Book another visit</button>
      </div>
    )
  } else if (s.stage === 'paying' && bk) {
    panel = (
      <div className='grid gap-4 text-center'>
        <Eyebrow>Waiting for M-Pesa</Eyebrow>
        <h3 className='font-serif text-2xl'>Check your phone</h3>
        <p>A request for <b>{kes(bk.deposit)}</b> was sent to <b>{bk.phone}</b>. Enter your M-Pesa PIN to reserve <b>{dayLabel(bk.date)}, {clock(bk.start)}</b>.</p>
        <div className={`${notice} grid gap-2.5`}>
          <span>Demo mode: no real money moves. Choose what the customer does on their phone.</span>
          <div className='flex flex-wrap justify-center gap-2'>
            <button className={`${btn} ${sm}`} disabled={s.saving} onClick={approve}>{s.saving ? 'Confirming...' : 'Enter PIN and pay'}</button>
            <button className={`${ghost} ${sm}`} disabled={s.saving} onClick={cancelPay}>Cancel on phone</button>
          </div>
        </div>
        <button className={`${ghost} justify-self-center`} disabled={s.saving} onClick={() => patch({ stage: 'pending' })}>I will pay later</button>
      </div>
    )
  } else if (s.stage === 'pending' && bk) {
    panel = (
      <div className='grid gap-4'>
        <Eyebrow>Pending, not reserved yet</Eyebrow>
        <div className='font-serif text-3xl font-bold tracking-wide text-[#B8325A]'>{bk.ref}</div>
        <p><b>{bk.label}</b> with <b>{bk.an}</b> on <b>{dayLabel(bk.date)}</b> at <b>{clock(bk.start)}</b>, {where(bk)}.</p>
        {bk.look && <p className='text-sm text-[#6b5a60]'>Look to bring: <b>{bk.look}</b></p>}
        <div className={notice}>Your booking is saved. Your time is only reserved once the <b>{kes(bk.deposit)}</b> deposit is paid. {held ? `We are holding it for you until ${at(bk.holdUntil)}.` : 'The hold has ended. If the time is still free, paying now will reserve it.'}</div>
        {s.msg && <Err m={s.msg} />}
        <div className='flex flex-wrap justify-between gap-2.5'>
          <button className={ghost} disabled={s.saving} onClick={reset}>Start over</button>
          <button className={btn} disabled={s.saving} onClick={payPending}>{s.saving ? 'Checking...' : `Pay ${kes(bk.deposit)} deposit by M-Pesa`}</button>
        </div>
      </div>
    )
  } else {
    panel = (
      <>
        <ol className='mb-5 flex list-none gap-1.5 p-0'>
          {STEPS.map((l, i) => (
            <li key={l} className='min-w-0 flex-1'>
              <button disabled={i + 1 > step} onClick={() => patch({ step: i + 1, msg: '' })} className={`w-full border-t-[3px] pt-2 text-left text-[.84rem] font-semibold disabled:cursor-default ${i + 1 < step ? 'border-[#20181C]' : i + 1 === step ? 'border-[#B8325A] text-[#B8325A]' : 'border-[#e6d6d3] text-[#6b5a60]'}`}>{i + 1}. {l}</button>
            </li>
          ))}
        </ol>
        {lookSel && (
          <div className={`${notice} mb-4 flex items-center justify-between gap-2.5`}>
            <span>Booking the look <b>{lookSel.name}</b>. Your artist will have it ready.</span>
            <button className={`${ghost} ${sm}`} onClick={() => { setLookSel(null); onClearLook?.() }}>Remove</button>
          </div>
        )}
        {s.msg && <p className={`${notice} mb-4`} role='alert'>{s.msg}</p>}

        {step === 1 && (
          <div className='grid gap-4'>
            <div className='flex flex-wrap gap-2' role='group' aria-label='Category'>
              {CATS.map(([v, n]) => <button key={v} className={chip(s.tab === v)} aria-pressed={s.tab === v} onClick={() => patch({ tab: v })}>{n}</button>)}
            </div>
            <div className='overflow-hidden rounded-xl border border-[#e6d6d3]'>
              {SERVICES.filter((v) => v.cat === s.tab).map((v) => {
                const on = s.cart.includes(v.id)
                return (
                  <div key={v.id} className={`flex flex-wrap items-center justify-between gap-3 border-t border-[#e6d6d3] px-4 py-3 first:border-t-0 ${on ? 'bg-[#f5e4e1]' : 'bg-white'}`}>
                    <div><b>{v.name}</b><div className='text-sm text-[#6b5a60]'>{dur(v.min)}</div></div>
                    <div className='flex items-center gap-3'><span className='tabular-nums'>{kes(v.price)}</span><button className={`${on ? ghost : btn} ${sm}`} onClick={() => toggle(v.id)}>{on ? 'Remove' : 'Add'}</button></div>
                  </div>
                )
              })}
            </div>
            {items.length > 0 && !eligible.length && (
              <div className={notice}>No single artist does all of these. Remove some so one artist can do the visit, and book the rest separately.</div>
            )}
            {items.length > 0 && eligible.length > 0 && <DesignPicker cart={s.cart} selected={lookSel} onPick={pickLook} />}
          </div>
        )}

        {step === 2 && (
          <div className='grid gap-5'>
            <div>
              <Eyebrow>Where would you like your service?</Eyebrow>
              <div className='grid grid-cols-[repeat(auto-fit,minmax(min(100%,210px),1fr))] gap-2.5'>
                <button className={opt(!home)} aria-pressed={!home} onClick={() => patch({ place: 'studio', time: null })}><b>At the studio</b><small className='text-[#6b5a60]'>Come to us in Nairobi</small></button>
                <button className={opt(home)} aria-pressed={home} onClick={() => patch({ place: 'home', time: null })}><b>At my home</b><small className='text-[#6b5a60]'>+ {kes(TRAVEL_FEE)} travel, {TRAVEL_MINS} min added</small></button>
              </div>
              {home && (
                <div className='mt-3 grid gap-3 sm:grid-cols-2'>
                  <label className='grid gap-1.5 text-sm font-semibold'>Your area or estate *<input className={field} value={s.area} placeholder='e.g. Westlands' onChange={(e) => patch({ area: e.target.value })} /><Err m={s.errors.area} /></label>
                  <label className='grid gap-1.5 text-sm font-semibold'>Landmark or directions<input className={field} value={s.landmark} placeholder='Near the petrol station' onChange={(e) => patch({ landmark: e.target.value })} /></label>
                </div>
              )}
            </div>
            <div>
              <Eyebrow>Artist</Eyebrow>
              <div className='grid grid-cols-[repeat(auto-fit,minmax(min(100%,190px),1fr))] gap-2.5'>
                <button className={opt(artist === 'any')} aria-pressed={artist === 'any'} onClick={() => patch({ artist: 'any', time: null })}><b>Any available</b><small className='text-[#6b5a60]'>Most open times</small></button>
                {eligible.map((a) => <button key={a.id} className={opt(artist === a.id)} aria-pressed={artist === a.id} onClick={() => patch({ artist: a.id, time: null })}><b>{a.name}</b><small className='text-[#6b5a60]'>{a.role}</small></button>)}
              </div>
            </div>
            <div>
              <Eyebrow>Day</Eyebrow>
              <div className='flex gap-2 overflow-x-auto pb-1.5'>
                {DAYS.map((d) => (
                  <button key={d.key} disabled={d.closed} aria-pressed={s.date === d.key} onClick={() => patch({ date: d.key, time: null })} className={`grid min-w-[62px] flex-none justify-items-center rounded-xl border px-1.5 py-2 leading-tight disabled:cursor-not-allowed disabled:opacity-40 ${s.date === d.key ? 'border-[#20181C] bg-[#20181C] text-white' : 'border-[#e6d6d3] bg-white'}`}>
                    <span className='text-xs uppercase opacity-70'>{WD[d.d.getDay()]}</span><b className='text-lg tabular-nums'>{d.d.getDate()}</b><span className='text-xs uppercase opacity-70'>{MO[d.d.getMonth()]}</span>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <Eyebrow>Available times on {dayLabel(s.date)} ({dur(mins)}{home ? ' including travel' : ''})</Eyebrow>
              {!loaded ? (
                loadErr
                  ? <div className={notice} role='alert'>We could not load open times. Check your connection, we will keep trying.</div>
                  : <div className='rounded-xl border border-dashed border-[#e6d6d3] p-6 text-center text-[#6b5a60]'>Loading open times...</div>
              ) : open === 0 ? (
                <div className='rounded-xl border border-dashed border-[#e6d6d3] p-6 text-center text-[#6b5a60]'>No times left on this day. Try another day or artist.</div>
              ) : GROUPS.map(([label, from, to]) => {
                const group = slots.filter((x) => x.t >= from && x.t < to)
                if (!group.some((x) => x.who)) return null
                return (
                  <div key={label} className='mb-3'>
                    <p className='mb-1.5 text-sm font-semibold text-[#6b5a60]'>{label}</p>
                    <div className='grid grid-cols-[repeat(auto-fill,minmax(88px,1fr))] gap-2'>
                      {group.map((x) => <button key={x.t} disabled={!x.who} aria-pressed={time === x.t} className={slotCls(time === x.t)} onClick={() => patch({ time: x.t, msg: '' })}>{clock(x.t)}</button>)}
                    </div>
                  </div>
                )
              })}
              {loaded && open > 0 && <p className='text-sm text-[#6b5a60]'>{open} open {open === 1 ? 'time' : 'times'}. Crossed-out times are taken.</p>}
              {loaded && loadErr && <p className='mt-2 text-sm text-[#a85f00]'>We could not refresh the times just now. These may be slightly out of date.</p>}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className='grid gap-4'>
            <div className={notice}><b>{dayLabel(s.date)}, {clock(time)}</b> with <b>{who?.name}</b>, {home ? `at your home in ${s.area}` : 'at the studio'}.</div>
            <div className='grid gap-3.5 sm:grid-cols-2'>
              <label className='grid gap-1.5 text-sm font-semibold'>Full name *<input className={field} autoComplete='name' value={s.name} onChange={(e) => patch({ name: e.target.value })} /><Err m={s.errors.name} /></label>
              <label className='grid gap-1.5 text-sm font-semibold'>Phone (M-Pesa number) *<input className={field} type='tel' autoComplete='tel' placeholder='07xx xxx xxx' value={s.phone} onChange={(e) => patch({ phone: e.target.value })} /><Err m={s.errors.phone} /></label>
            </div>
            <div className='rounded-xl border border-[#e6d6d3] bg-[#FBF3F0] p-4'>
              <dl className='m-0 grid gap-1.5'>
                <Row k='Total' v={kes(total)} /><Row k='Deposit to reserve your time' v={kes(deposit)} /><Row k='Balance at the visit' v={kes(total - deposit)} />
              </dl>
              <p className='mt-2.5 text-sm text-[#6b5a60]'>Your time is reserved once the deposit is paid by M-Pesa. If you do not pay, the booking stays pending and we only hold the time for {HOLD_MIN} minutes.</p>
            </div>
          </div>
        )}

        {/* Previous / Next bar, shown on every step */}
        <div className='mt-6 flex flex-wrap items-center justify-between gap-2.5 border-t border-[#e6d6d3] pt-4'>
          <button className={ghost} disabled={step === 1 || s.saving} onClick={goPrev}>&larr; Previous</button>
          <span className='text-sm text-[#6b5a60]' aria-live='polite'>{hint || `Step ${step} of ${STEPS.length}`}</span>
          {step < STEPS.length ? (
            <button className={btn} disabled={!canNext} onClick={goNext}>Next &rarr;</button>
          ) : (
            <div className='flex flex-wrap gap-2.5'>
              <button className={ghost} disabled={s.saving} onClick={() => submit(false)}>{s.saving ? 'Saving...' : 'Save as pending'}</button>
              <button className={btn} disabled={s.saving} onClick={() => submit(true)}>{s.saving ? 'Saving...' : `Pay ${kes(deposit)} deposit`}</button>
            </div>
          )}
        </div>
      </>
    )
  }

  return (
    <section ref={rootRef} className='mx-auto max-w-5xl px-4 py-10 text-[15px] leading-relaxed text-[#20181C]'>
      <p className='mb-1 text-xs font-bold uppercase tracking-[.14em] text-[#6b5a60]'>Reserve</p>
      <h2 className='mb-2 font-serif text-3xl'>Book a visit</h2>
      <p className='mb-6 text-sm text-[#6b5a60]'>Your booking is saved with us and the studio is notified. The M-Pesa deposit is simulated in this demo.</p>
      <div className='grid items-start gap-6 md:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]'>
        <div className='min-w-0 rounded-2xl border border-[#e6d6d3] bg-white p-5'>{panel}</div>
        <aside className='grid min-w-0 gap-3 rounded-2xl border border-[#e6d6d3] bg-white p-5 md:sticky md:top-6' aria-live='polite'>
          {s.stage !== 'form' && bk ? (
            <><Eyebrow>{s.stage === 'done' ? 'Reserved' : 'Pending'}</Eyebrow><p className={`font-semibold ${s.stage === 'done' ? 'text-[#1c7a52]' : 'text-[#a85f00]'}`}>Reference {bk.ref}</p><p className='text-[#6b5a60]'>Total {kes(bk.total)}, deposit {kes(bk.deposit)}</p></>
          ) : !items.length ? (
            <><Eyebrow>Your visit</Eyebrow><p className='text-[#6b5a60]'>Add a service to see the total, duration and deposit.</p></>
          ) : (
            <>
              <Eyebrow>Your visit</Eyebrow>
              <div className='font-serif text-3xl font-semibold tabular-nums'>{kes(total)}</div>
              <dl className='m-0 grid gap-2'>
                <Row k='Services' v={items.length} /><Row k='Duration' v={dur(mins)} />
                {lookSel && <Row k='Look' v={lookSel.name} />}
                <Row k='Where' v={home ? 'At my home' : 'At the studio'} />
                {home && <Row k='Travel fee' v={kes(TRAVEL_FEE)} />}
                <Row k='Deposit (due now)' v={kes(deposit)} />
                <Row k='Artist' v={artist === 'any' ? 'Any available' : who?.name} />
                <Row k='When' v={time != null ? `${dayLabel(s.date)}, ${clock(time)}` : 'Not chosen'} />
              </dl>
            </>
          )}
        </aside>
      </div>
    </section>
  )
}