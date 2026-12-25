import React, { useEffect, useMemo, useState } from 'react'

/* Standalone contact page. Needs only React and Tailwind: no server, no other files.
   It uses the same colours, buttons, fields and demo-mode approach as BookingFlow.jsx.
   Messages are kept in localStorage so you can see them in the demo list at the bottom.
   Use it with:  <Contact />
   To open the booking page from the "Book a visit" buttons:  <Contact onBook={() => navigate('/book')} />
   To send messages to your own server or email, pass a function that returns a promise:
   <Contact onSubmit={async (msg) => { await fetch('/api/messages', { method: 'POST', ... }) }} />
   Edit the constants below with your real details. */

// ---------- Edit these ----------
const STUDIO = 'Lumière Nail Spa'
const PHONE = '+254 700 000 000'
const PHONE_HREF = 'tel:+254700000000'
const WHATSAPP_HREF = 'https://wa.me/254700000000' // country code, no plus or spaces
const EMAIL = 'hello@lumierenailspa.co.ke'
const ADDRESS = 'Nairobi, Kenya'
const AREAS = 'Nairobi and nearby'
const MAP_EMBED_URL = '' // paste a Google Maps embed URL here to show a live map
const MAP_LINK = 'https://maps.google.com/' // link for the Get directions button
const OPEN = 540, CLOSE = 1080 // 9:00 am to 6:00 pm, the same hours as the booking flow
const CLOSED_DAYS = [0] // 0 = Sunday
const MAX_MSG = 500
// --------------------------------

const TOPICS = ['General question', 'Bridal and events', 'Home visits', 'My booking', 'Gift cards']
const REPLY_VIA = [['whatsapp', 'WhatsApp'], ['phone', 'Phone call'], ['email', 'Email']]
const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const ORDER = [1, 2, 3, 4, 5, 6, 0] // week shown Monday first

/* ---------- helpers ---------- */
const pad = (n) => String(n).padStart(2, '0')
const clock = (m) => { const h = Math.floor(m / 60); return `${((h + 11) % 12) + 1}:${pad(m % 60)} ${h >= 12 ? 'pm' : 'am'}` }
const phoneOk = (p) => /^(\+?254|0)[17]\d{8}$/.test(p.replace(/[\s-]/g, ''))
const emailOk = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim())
const sentAt = (ms) => new Date(ms).toLocaleString([], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

/* ---------- storage ---------- */
const MKEY = 'demo-messages'
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} }

/* ---------- styles (same as BookingFlow) ---------- */
const btn = 'inline-flex min-h-[44px] items-center justify-center rounded-full border-2 border-[#B8325A] bg-[#B8325A] px-5 font-bold text-white hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45'
const ghost = 'inline-flex min-h-[44px] items-center justify-center rounded-full border-2 border-[#e6d6d3] bg-transparent px-5 font-bold text-[#20181C] hover:bg-[#f5e4e1] disabled:cursor-not-allowed disabled:opacity-45'
const sm = 'min-h-[34px] px-3.5 text-sm'
const field = 'w-full rounded-lg border border-[#e6d6d3] bg-[#FBF3F0] px-3 py-2.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B8325A]'
const chip = (on) => `rounded-full border px-3.5 py-1.5 text-sm font-medium ${on ? 'border-[#20181C] bg-[#20181C] text-white' : 'border-[#e6d6d3] bg-white'}`
const notice = 'rounded-xl bg-[#f5e4e1] px-3.5 py-3 text-sm'
const card = 'rounded-2xl border border-[#e6d6d3] bg-white p-5'
const Eyebrow = ({ children }) => <p className='mb-2 text-xs font-bold uppercase tracking-[.14em] text-[#6b5a60]'>{children}</p>
const Err = ({ m }) => (m ? <span className='text-[.82rem] font-medium text-[#a85f00]' role='alert'>{m}</span> : null)

function Info({ icon, label, children }) {
  return (
    <div className='flex items-start gap-3 border-t border-[#e6d6d3] py-3 first:border-t-0 first:pt-0 last:pb-0'>
      <span aria-hidden='true' className='grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-[#f5e4e1]'>{icon}</span>
      <div className='min-w-0'>
        <b className='block text-sm'>{label}</b>
        <div className='text-sm text-[#6b5a60]'>{children}</div>
      </div>
    </div>
  )
}

export default function Contact({ onBook, onSubmit }) {
  const [now, setNow] = useState(Date.now())
  const [list, setList] = useState(() => read(MKEY, []))
  const [f, setF] = useState({ name: '', phone: '', email: '', topic: TOPICS[0], via: 'whatsapp', message: '' })
  const [errors, setErrors] = useState({})
  const [stage, setStage] = useState('form') // form | sending | sent
  const [sent, setSent] = useState(null)
  const [msg, setMsg] = useState('')

  useEffect(() => write(MKEY, list), [list])
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(id) }, [])

  const patch = (p) => setF((x) => ({ ...x, ...p }))

  // Open now? Worked out from the hours above.
  const today = new Date(now).getDay()
  const minutes = new Date(now).getHours() * 60 + new Date(now).getMinutes()
  const openNow = !CLOSED_DAYS.includes(today) && minutes >= OPEN && minutes < CLOSE
  const status = useMemo(() => {
    if (openNow) return `Open now, until ${clock(CLOSE)}`
    if (!CLOSED_DAYS.includes(today) && minutes < OPEN) return `Closed, opens today at ${clock(OPEN)}`
    for (let i = 1; i <= 7; i++) {
      const d = (today + i) % 7
      if (!CLOSED_DAYS.includes(d)) return `Closed, opens ${i === 1 ? 'tomorrow' : WD[d]} at ${clock(OPEN)}`
    }
    return 'Closed'
  }, [openNow, today, minutes])

  const validate = () => {
    const E = {}
    if (f.name.trim().length < 2) E.name = 'Enter your name.'
    if (f.via !== 'email' && !phoneOk(f.phone)) E.phone = 'Enter a Kenyan number such as 0712 345 678.'
    if (f.phone.trim() && !phoneOk(f.phone)) E.phone = 'Enter a Kenyan number such as 0712 345 678.'
    if (f.via === 'email' && !emailOk(f.email)) E.email = 'Enter an email address so we can reply.'
    if (f.email.trim() && !emailOk(f.email)) E.email = 'That email address does not look right.'
    if (f.message.trim().length < 10) E.message = 'Tell us a little more, at least a short sentence.'
    return E
  }

  const send = async () => {
    const E = validate()
    setErrors(E)
    if (Object.keys(E).length) return setMsg('Please check the highlighted fields.')
    setMsg(''); setStage('sending')
    const m = { ref: 'MSG-' + Math.random().toString(16).slice(2, 8).toUpperCase(), at: Date.now(), name: f.name.trim(), phone: f.phone.trim(), email: f.email.trim(), topic: f.topic, via: f.via, message: f.message.trim() }
    try {
      if (onSubmit) await onSubmit(m) // your own server or email, if you pass one
      setList((l) => [...l, m]); setSent(m); setStage('sent')
    } catch {
      setStage('form'); setMsg('We could not send your message. Please try again, or call us.')
    }
  }

  const again = () => { setF({ name: '', phone: '', email: '', topic: TOPICS[0], via: 'whatsapp', message: '' }); setErrors({}); setSent(null); setMsg(''); setStage('form') }
  const viaLabel = (v) => REPLY_VIA.find(([k]) => k === v)?.[1]

  return (
    <section className='mx-auto max-w-5xl px-4 py-10 text-[15px] leading-relaxed text-[#20181C]'>
      <p className='mb-1 text-xs font-bold uppercase tracking-[.14em] text-[#6b5a60]'>Contact</p>
      <h2 className='mb-2 font-serif text-3xl'>Say hello</h2>
      <p className='mb-6 max-w-[40em] text-sm text-[#6b5a60]'>
        Questions about a service, a bridal day or a home visit? Send us a message and we will reply as soon as we can. To reserve a time, the booking page is quickest.
      </p>

      <div className='grid items-start gap-6 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]'>
        {/* ---------- Message form ---------- */}
        <div className={`min-w-0 ${card}`}>
          {stage === 'sent' && sent ? (
            <div className='grid gap-4'>
              <Eyebrow>Message sent</Eyebrow>
              <div className='font-serif text-3xl font-bold tracking-wide text-[#B8325A]'>{sent.ref}</div>
              <p>Thank you, {sent.name.split(' ')[0]}. We will reply by <b>{viaLabel(sent.via)}</b>{sent.via === 'email' ? <> at <b>{sent.email}</b></> : sent.phone ? <> on <b>{sent.phone}</b></> : null}, usually within a few hours during opening times.</p>
              <div className={notice}>Topic: <b>{sent.topic}</b>. Keep your reference <b>{sent.ref}</b> if you need to follow up.</div>
              <div className='flex flex-wrap justify-between gap-2.5'>
                <button className={ghost} onClick={again}>Send another message</button>
                {onBook && <button className={btn} onClick={onBook}>Book a visit</button>}
              </div>
            </div>
          ) : (
            <div className='grid gap-5'>
              <div>
                <Eyebrow>What is it about?</Eyebrow>
                <div className='flex flex-wrap gap-2' role='group' aria-label='Topic'>
                  {TOPICS.map((t) => <button key={t} type='button' className={chip(f.topic === t)} aria-pressed={f.topic === t} onClick={() => patch({ topic: t })}>{t}</button>)}
                </div>
              </div>

              <div className='grid gap-3.5 sm:grid-cols-2'>
                <label className='grid gap-1.5 text-sm font-semibold'>Your name *<input className={field} autoComplete='name' value={f.name} onChange={(e) => patch({ name: e.target.value })} /><Err m={errors.name} /></label>
                <label className='grid gap-1.5 text-sm font-semibold'>Phone{f.via !== 'email' ? ' *' : ''}<input className={field} type='tel' autoComplete='tel' placeholder='07xx xxx xxx' value={f.phone} onChange={(e) => patch({ phone: e.target.value })} /><Err m={errors.phone} /></label>
                <label className='grid gap-1.5 text-sm font-semibold sm:col-span-2'>Email{f.via === 'email' ? ' *' : ' (optional)'}<input className={field} type='email' autoComplete='email' placeholder='you@example.com' value={f.email} onChange={(e) => patch({ email: e.target.value })} /><Err m={errors.email} /></label>
              </div>

              <div>
                <Eyebrow>How should we reply?</Eyebrow>
                <div className='flex flex-wrap gap-2' role='group' aria-label='Reply method'>
                  {REPLY_VIA.map(([v, n]) => <button key={v} type='button' className={chip(f.via === v)} aria-pressed={f.via === v} onClick={() => patch({ via: v })}>{n}</button>)}
                </div>
              </div>

              <label className='grid gap-1.5 text-sm font-semibold'>Your message *
                <textarea className={`${field} min-h-[130px] resize-y`} maxLength={MAX_MSG} value={f.message} onChange={(e) => patch({ message: e.target.value })} placeholder='Tell us what you have in mind' />
                <span className='flex justify-between gap-3'><Err m={errors.message} /><span className='ml-auto text-xs font-normal tabular-nums text-[#6b5a60]'>{f.message.length} / {MAX_MSG}</span></span>
              </label>

              {msg && <p className={notice} role='alert'>{msg}</p>}

              <div className='flex flex-wrap items-center justify-between gap-2.5 border-t border-[#e6d6d3] pt-4'>
                <span className='text-sm text-[#6b5a60]'>Demo mode: nothing leaves this browser.</span>
                <button className={btn} disabled={stage === 'sending'} onClick={send}>{stage === 'sending' ? 'Sending...' : 'Send message'}</button>
              </div>
            </div>
          )}
        </div>

        {/* ---------- Studio details ---------- */}
        <aside className='grid min-w-0 gap-4 md:sticky md:top-6'>
          <div className={card}>
            <div className='mb-4 flex flex-wrap items-center justify-between gap-2'>
              <Eyebrow>{STUDIO}</Eyebrow>
              <span className={`mb-2 rounded-full px-2.5 py-0.5 text-xs font-bold ${openNow ? 'bg-[#e3f3ea] text-[#1c7a52]' : 'bg-[#f5e4e1] text-[#a85f00]'}`}>{openNow ? 'Open' : 'Closed'}</span>
            </div>
            <p className='mb-4 text-sm font-semibold' aria-live='polite'>{status}</p>
            <Info icon='📞' label='Phone'><a href={PHONE_HREF} className='hover:text-[#B8325A] hover:underline'>{PHONE}</a></Info>
            <Info icon='💬' label='WhatsApp'><a href={WHATSAPP_HREF} target='_blank' rel='noreferrer' className='hover:text-[#B8325A] hover:underline'>Chat with us</a></Info>
            <Info icon='✉️' label='Email'><a href={`mailto:${EMAIL}`} className='hover:text-[#B8325A] hover:underline'>{EMAIL}</a></Info>
            <Info icon='📍' label='Studio'>{ADDRESS}</Info>
            <Info icon='🏠' label='Home visits'>{AREAS}. A travel fee applies.</Info>
          </div>

          <div className={card}>
            <Eyebrow>Opening hours</Eyebrow>
            <dl className='m-0 grid gap-1.5 text-sm'>
              {ORDER.map((d) => {
                const closed = CLOSED_DAYS.includes(d)
                return (
                  <div key={d} className={`flex justify-between gap-3 rounded-lg px-2 py-1 ${d === today ? 'bg-[#f5e4e1] font-semibold' : ''}`}>
                    <dt className={d === today ? '' : 'text-[#6b5a60]'}>{WD[d]}</dt>
                    <dd className='m-0 tabular-nums'>{closed ? 'Closed' : `${clock(OPEN)} to ${clock(CLOSE)}`}</dd>
                  </div>
                )
              })}
            </dl>
          </div>
        </aside>
      </div>

      {/* ---------- Map ---------- */}
      <div className='mt-6 grid gap-4 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]'>
        <div className='min-h-[240px] overflow-hidden rounded-2xl border border-[#e6d6d3] bg-[#f5e4e1]'>
          {MAP_EMBED_URL ? (
            <iframe title={`Map to ${STUDIO}`} src={MAP_EMBED_URL} loading='lazy' className='h-full min-h-[240px] w-full border-0' />
          ) : (
            <div className='grid h-full min-h-[240px] place-items-center p-5 text-center'>
              <div>
                <svg viewBox='0 0 24 24' fill='none' stroke='#B8325A' strokeWidth='2' className='mx-auto mb-2 h-9 w-9' aria-hidden='true'>
                  <path d='M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0z' /><circle cx='12' cy='10' r='3' />
                </svg>
                <p className='text-sm font-semibold text-[#B8325A]'>Add MAP_EMBED_URL to show your map</p>
              </div>
            </div>
          )}
        </div>
        <div className={`${card} grid content-center gap-3`}>
          <Eyebrow>Find us</Eyebrow>
          <p className='text-sm text-[#6b5a60]'>{ADDRESS}</p>
          <div className='flex flex-wrap gap-2.5'>
            <a className={`${ghost} ${sm}`} href={MAP_LINK} target='_blank' rel='noreferrer'>Get directions &rarr;</a>
            {onBook && <button className={`${btn} ${sm}`} onClick={onBook}>Book a visit</button>}
          </div>
        </div>
      </div>

      {/* ---------- Demo messages ---------- */}
      <details className='mt-8 rounded-2xl border border-[#e6d6d3] bg-white p-4'>
        <summary className='cursor-pointer font-semibold'>Demo messages ({list.length})</summary>
        <div className='mt-3 grid gap-2'>
          {list.length === 0 && <p className='text-sm text-[#6b5a60]'>Nothing yet. Send a message above and it appears here.</p>}
          {list.map((m) => (
            <div key={m.ref} className='grid gap-1 rounded-lg border border-[#e6d6d3] px-3 py-2 text-sm'>
              <span className='flex flex-wrap justify-between gap-2'><span><b>{m.name}</b> · {m.topic}</span><span className='text-[#6b5a60]'>{sentAt(m.at)} · reply by {viaLabel(m.via)}</span></span>
              <span className='text-[#6b5a60]'>{m.message}</span>
            </div>
          ))}
          {list.length > 0 && <button className={`${ghost} ${sm} justify-self-start`} onClick={() => { setList([]); write(MKEY, []) }}>Clear demo data</button>}
        </div>
      </details>
    </section>
  )
}