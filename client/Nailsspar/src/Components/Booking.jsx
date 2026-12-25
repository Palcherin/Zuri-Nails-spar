import React from 'react'
import { kes, dur, clock, DAYS, WD, MO, dayLabel } from '../lib/format'

const LABELS = ['Services', 'Where and when', 'Details and deposit']
const GROUPS = [['Morning', 0, 720], ['Afternoon', 720, 960], ['Evening', 960, 1440]]
const Eyebrow = ({ children }) => <p className='eyebrow mb-2'>{children}</p>
const Row = ({ k, v }) => <div className='flex justify-between gap-3'><dt className='text-muted'>{k}</dt><dd className='m-0 text-right font-semibold tabular-nums'>{v}</dd></div>
const Err = ({ m }) => (m ? <span className='text-[.82rem] font-medium text-warn' role='alert'>{m}</span> : null)
const at = (iso) => new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

export default function Booking({ catalog, b }) {
  // Guard against missing props so the page does not white-screen
  if (!b || !catalog) {
    return (
      <section id='book' className='pb-2 pt-12'>
        <div className='mb-5 grid gap-2'>
          <p className='eyebrow'>Reserve</p>
          <h2 className='text-[clamp(1.7rem,3.4vw,2.3rem)] leading-tight'>Book a visit</h2>
        </div>
        <div className='panel'>
          <p className='text-muted'>Booking is loading…</p>
        </div>
      </section>
    )
  }

  const { s, step, items, mins, total, deposit, travelFee, home, cats, eligible, artist, time, slots, patch, settings } = b
  const bk = s.booking
  const who = catalog.artists.find((a) => a.id === (artist === 'any' ? slots.find((x) => x.start === time)?.artists[0] : artist))
  const open = slots.filter((x) => x.artists.length).length
  const held = bk?.holdExpiresAt && new Date(bk.holdExpiresAt) > new Date()
  const where = (x) => (x.place === 'home' ? `at your home in ${x.area}` : 'at the studio')

  let panel
  if (s.stage === 'done') {
    panel = (
      <div className='grid gap-4'>
        <p className='eyebrow'>Reserved</p>
        <div className='font-display text-3xl font-bold tracking-wide text-accent'>{bk.ref}</div>
        <p>{bk.name}, your time is reserved with <b>{bk.artist}</b> on <b>{dayLabel(bk.date)}</b> at <b>{clock(bk.start)}</b>, {where(bk)}.</p>
        <p className='text-sm text-muted'>Deposit of {kes(bk.deposit)} received. The balance of {kes(bk.total - bk.deposit)} is paid at the visit. Free changes up to 12 hours before.</p>
        <div className='flex justify-between gap-2.5'>
          <button className='btn btn-ghost' onClick={() => navigator.clipboard?.writeText(bk.ref)}>Copy reference</button>
          <button className='btn' onClick={b.reset}>Book another visit</button>
        </div>
      </div>
    )
  } else if (s.stage === 'paying') {
    panel = (
      <div className='grid gap-4 text-center'>
        <p className='eyebrow'>Waiting for M-Pesa</p>
        <h3 className='text-2xl'>Check your phone</h3>
        <p>We sent a request for <b>{kes(bk.deposit)}</b> to <b>{bk.phone}</b>. Enter your M-Pesa PIN to reserve <b>{dayLabel(bk.date)}, {clock(bk.start)}</b>.</p>
        <p className='text-sm text-muted' aria-live='polite'>This page updates by itself when the payment arrives.</p>
        {s.simulated && (
          <div className='notice grid gap-2.5'>
            <span>Test mode: no real money moves. Choose what the customer does on their phone.</span>
            <div className='flex flex-wrap justify-center gap-2'>
              <button className='btn btn-sm' onClick={() => b.simulate('success')}>Enter PIN and pay</button>
              <button className='btn btn-ghost btn-sm' onClick={() => b.simulate('cancel')}>Cancel on phone</button>
            </div>
          </div>
        )}
        {s.error && <Err m={s.error} />}
        <button className='btn btn-ghost justify-self-center' onClick={() => patch({ stage: 'pending' })}>I will pay later</button>
      </div>
    )
  } else if (s.stage === 'pending') {
    const paidButTaken = bk.paymentStatus === 'paid'
    panel = (
      <div className='grid gap-4'>
        <p className='eyebrow'>Pending, not reserved yet</p>
        <div className='font-display text-3xl font-bold tracking-wide text-accent'>{bk.ref}</div>
        <p><b>{bk.label}</b> with <b>{bk.artist}</b> on <b>{dayLabel(bk.date)}</b> at <b>{clock(bk.start)}</b>, {where(bk)}.</p>
        {paidButTaken ? (
          <div className='notice shadow-[inset_0_0_0_1px_var(--warn)]'>We received your deposit, but this time was taken just before it arrived. We will contact you on {bk.phone} to move your booking or refund you.</div>
        ) : (
          <>
            <div className='notice'>Your time is only reserved once the <b>{kes(bk.deposit)}</b> deposit is paid. {held ? `We are holding it for you until ${at(bk.holdExpiresAt)}.` : 'The hold has ended. If the time is still free, paying now will reserve it.'}</div>
            {s.error && <Err m={s.error} />}
            <div className='flex flex-wrap justify-between gap-2.5'>
              <button className='btn btn-ghost' onClick={b.reset}>Start over</button>
              <button className='btn' disabled={s.busy} onClick={b.payPending}>{s.busy ? 'Sending…' : `Pay ${kes(bk.deposit)} deposit by M-Pesa`}</button>
            </div>
          </>
        )}
      </div>
    )
  } else {
    panel = (
      <>
        <ol className='mb-5 flex list-none flex-wrap gap-1.5 p-0'>
          {LABELS.map((l, i) => (
            <li key={l} className='min-w-[110px] flex-1'>
              <button
                disabled={i + 1 > step}
                onClick={() => patch({ step: i + 1 })}
                className={`w-full border-t-[3px] pt-2 text-left text-[.84rem] font-semibold disabled:cursor-default ${
                  i + 1 < step ? 'border-ink text-ink' : i + 1 === step ? 'border-accent text-accent' : 'border-line text-muted'
                }`}
              >
                {i + 1}. {l}
              </button>
            </li>
          ))}
        </ol>
        {s.error && <p className='notice mb-4 shadow-[inset_0_0_0_1px_var(--warn)]' role='alert'>{s.error}</p>}

        {step === 1 && (
          <div className='grid gap-4'>
            {!items.length ? (
              <>
                <div className='rounded-[14px] border border-dashed border-line p-7 text-center text-muted'>Nothing selected yet. Pick from the services menu, or start with a popular choice.</div>
                <div className='flex flex-wrap gap-2'>{['gmani', 'lclass', 'bshape', 'msoft'].map((id) => <button key={id} className='chip' onClick={() => b.toggle(id)}>+ {catalog.services.find((x) => x.id === id).name}</button>)}</div>
              </>
            ) : items.map((it) => (
              <div key={it.id} className='flex items-center justify-between gap-3 border-b border-line py-2.5'>
                <div><b>{it.name}</b><div className='text-sm text-muted'>{dur(it.min)}</div></div>
                <div className='flex items-center gap-3'><span>{kes(it.price)}</span><button className='btn btn-ghost btn-sm' onClick={() => b.toggle(it.id)}>Remove</button></div>
              </div>
            ))}
            {items.length > 0 && !eligible.length && (
              <div className='notice shadow-[inset_0_0_0_1px_var(--warn)]'>
                <p>No single artist does all of these. Choose which to keep for this visit and book the rest separately.</p>
                <div className='mt-2.5 flex flex-wrap gap-2'>{cats.map((c) => <button key={c} className='chip' onClick={() => b.keepCat(c)}>Keep only {c}</button>)}</div>
              </div>
            )}
            <a href='#services' className='btn btn-ghost justify-self-start'>{items.length ? 'Add more services' : 'Browse all services'}</a>
            <div className='mt-2 flex justify-end'><button className='btn' disabled={!items.length || !eligible.length} onClick={b.next}>Choose where and when</button></div>
          </div>
        )}

        {step === 2 && (
          <div className='grid gap-5'>
            <div>
              <Eyebrow>Where would you like your service?</Eyebrow>
              <div className='grid grid-cols-[repeat(auto-fit,minmax(min(100%,210px),1fr))] gap-2.5'>
                <button className='opt' aria-pressed={!home} onClick={() => patch({ place: 'studio', time: null })}><b>At the studio</b><small className='text-muted'>Come to us in Nairobi</small></button>
                <button className='opt' aria-pressed={home} onClick={() => patch({ place: 'home', time: null })}><b>At my home</b><small className='text-muted'>+ {kes(settings.travelFee)} travel, {settings.travelMins} min added</small></button>
              </div>
              {home && (
                <div className='mt-3 grid gap-3 sm:grid-cols-2'>
                  <label className='grid gap-1.5 text-sm font-semibold'>Your area or estate *<input className='field' value={s.area} placeholder='e.g. Westlands' onChange={(e) => patch({ area: e.target.value })} /><Err m={s.errors.area} /></label>
                  <label className='grid gap-1.5 text-sm font-semibold'>Landmark or directions<input className='field' value={s.address} placeholder='Near the petrol station' onChange={(e) => patch({ address: e.target.value })} /></label>
                </div>
              )}
            </div>
            <div>
              <Eyebrow>Artist</Eyebrow>
              <div className='grid grid-cols-[repeat(auto-fit,minmax(min(100%,190px),1fr))] gap-2.5'>
                <button className='opt' aria-pressed={artist === 'any'} onClick={() => patch({ artist: 'any', time: null })}><b>Any available</b><small className='text-muted'>Most open times</small></button>
                {eligible.map((a) => <button key={a.id} className='opt' aria-pressed={artist === a.id} onClick={() => patch({ artist: a.id, time: null })}><b>{a.name}</b><small className='text-muted'>{a.role}</small></button>)}
              </div>
            </div>
            <div>
              <Eyebrow>Day</Eyebrow>
              <div className='flex gap-2 overflow-x-auto pb-1.5'>
                {DAYS.map((d) => (
                  <button key={d.key} disabled={d.closed} aria-pressed={s.date === d.key} onClick={() => patch({ date: d.key, time: null })} className='grid min-w-[62px] flex-none justify-items-center rounded-xl border border-line bg-surface px-1.5 py-2 leading-tight aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-bg disabled:cursor-not-allowed disabled:opacity-40'>
                    <span className='text-xs uppercase tracking-wide opacity-70'>{WD[d.d.getDay()]}</span><b className='text-[1.15rem] tabular-nums'>{d.d.getDate()}</b><span className='text-xs uppercase tracking-wide opacity-70'>{MO[d.d.getMonth()]}</span>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <Eyebrow>Available times on {dayLabel(s.date)} ({dur(mins)}{home ? ' including travel' : ''})</Eyebrow>
              {open === 0 ? (
                <div className='rounded-[14px] border border-dashed border-line p-6 text-center text-muted'>No times left on this day. Try another day or artist.</div>
              ) : GROUPS.map(([label, from, to]) => {
                const group = slots.filter((x) => x.start >= from && x.start < to)
                if (!group.some((x) => x.artists.length)) return null
                return (
                  <div key={label} className='mb-3'>
                    <p className='mb-1.5 text-sm font-semibold text-muted'>{label}</p>
                    <div className='grid grid-cols-[repeat(auto-fill,minmax(88px,1fr))] gap-2'>
                      {group.map((x) => (
                        <button key={x.start} disabled={!x.artists.length} aria-pressed={time === x.start} onClick={() => patch({ time: x.start })} className='rounded-[10px] border border-line bg-surface px-1 py-2 font-medium tabular-nums hover:enabled:border-accent aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-accent-ink disabled:cursor-not-allowed disabled:line-through disabled:opacity-40'>{clock(x.start)}</button>
                      ))}
                    </div>
                  </div>
                )
              })}
              {open > 0 && <p className='text-sm text-muted'>{open} open {open === 1 ? 'time' : 'times'}. Crossed-out times are taken.</p>}
            </div>
            <div className='flex justify-between'><button className='btn btn-ghost' onClick={b.back}>Back</button><button className='btn' disabled={time == null} onClick={b.next}>Your details</button></div>
          </div>
        )}

        {step === 3 && (
          <div className='grid gap-4'>
            <div className='notice'><b>{dayLabel(s.date)}, {clock(time)}</b> with <b>{who?.name}</b>, {home ? `at your home in ${s.area}` : 'at the studio'}.</div>
            <div className='grid gap-3.5 sm:grid-cols-2'>
              <label className='grid gap-1.5 text-sm font-semibold'>Full name *<input className='field' autoComplete='name' value={s.name} onChange={(e) => patch({ name: e.target.value })} /><Err m={s.errors.name} /></label>
              <label className='grid gap-1.5 text-sm font-semibold'>Phone (M-Pesa number) *<input className='field' type='tel' autoComplete='tel' placeholder='07xx xxx xxx' value={s.phone} onChange={(e) => patch({ phone: e.target.value })} /><Err m={s.errors.phone} /></label>
            </div>
            <label className='grid gap-1.5 text-sm font-semibold'>Email (optional)<input className='field' type='email' autoComplete='email' value={s.email} onChange={(e) => patch({ email: e.target.value })} /></label>
            {s.look && <div className='notice flex items-center justify-between gap-2.5'><span>Look to bring: <b>{s.look.name}</b></span><button className='btn btn-ghost btn-sm' onClick={() => patch({ look: null })}>Remove</button></div>}
            <label className='grid gap-1.5 text-sm font-semibold'>Notes for your artist<textarea className='field min-h-[72px] resize-y' placeholder='Length, shape, colours, or the name of a saved look' value={s.notes} onChange={(e) => patch({ notes: e.target.value })} /></label>
            {cats.includes('lashes') && (
              <div>
                <div className='notice shadow-[inset_0_0_0_1px_var(--warn)]'>Lash adhesive can cause reactions. Tell us about any allergy to adhesives, latex or eye products.</div>
                <label className='mt-2.5 flex items-start gap-2.5 font-medium'><input type='checkbox' className='mt-1 accent-[var(--accent)]' checked={s.allergy} onChange={(e) => patch({ allergy: e.target.checked })} /><span>I have read the allergy notice and will tell my artist about any reaction history.</span></label>
                <Err m={s.errors.allergy} />
              </div>
            )}
            <div className='rounded-xl border border-line bg-bg p-4'>
              <dl className='m-0 grid gap-1.5'>
                <Row k='Total' v={kes(total)} /><Row k='Deposit to reserve your time' v={kes(deposit)} /><Row k='Balance at the visit' v={kes(total - deposit)} />
              </dl>
              <p className='mt-2.5 text-sm text-muted'>Your time is reserved once the deposit is paid by M-Pesa. If you do not pay, the booking stays pending and we only hold the time for {settings.holdMinutes} minutes.</p>
            </div>
            <div className='flex flex-wrap justify-between gap-2.5'>
              <button className='btn btn-ghost' onClick={b.back}>Back</button>
              <div className='flex flex-wrap gap-2.5'>
                <button className='btn btn-ghost' disabled={s.busy} onClick={() => b.submit(false)}>Save as pending</button>
                <button className='btn' disabled={s.busy} onClick={() => b.submit(true)}>{s.busy ? 'Please wait…' : `Pay ${kes(deposit)} deposit`}</button>
              </div>
            </div>
          </div>
        )}
      </>
    )
  }

  return (
    <section id='book' className='pb-2 pt-12'>
      <div className='mb-5 grid gap-2'><p className='eyebrow'>Reserve</p><h2 className='text-[clamp(1.7rem,3.4vw,2.3rem)] leading-tight'>Book a visit</h2></div>
      <div className='grid items-start gap-6 md:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]'>
        <div className='panel'>{panel}</div>
        <aside className='panel grid gap-3 md:sticky md:top-24' aria-live='polite'>
          {s.stage !== 'form' && bk ? (
            <>
              <p className='eyebrow'>{s.stage === 'done' ? 'Reserved' : 'Pending'}</p>
              <p className={`font-semibold ${s.stage === 'done' ? 'text-ok' : 'text-warn'}`}>Reference {bk.ref}</p>
              <p className='text-muted'>Total {kes(bk.total)}, deposit {kes(bk.deposit)}</p>
            </>
          ) : !items.length ? (
            <><p className='eyebrow'>Your visit</p><p className='text-muted'>Add a service to see the total, duration and deposit here.</p></>
          ) : (
            <>
              <p className='eyebrow'>Your visit</p>
              <div className='font-display text-[1.7rem] font-semibold tabular-nums'>{kes(total)}</div>
              <dl className='m-0 grid gap-2'>
                <Row k='Services' v={items.length} /><Row k='Duration' v={dur(mins)} />
                <Row k='Where' v={home ? 'At my home' : 'At the studio'} />
                {home && <Row k='Travel fee' v={kes(travelFee)} />}
                <Row k='Deposit (due now)' v={kes(deposit)} />
                <Row k='Artist' v={artist === 'any' ? 'Any available' : who?.name} /><Row k='When' v={time != null ? `${dayLabel(s.date)}, ${clock(time)}` : 'Not chosen'} />
              </dl>
              {s.look && <p className='tag justify-self-start'>Look: {s.look.name}</p>}
            </>
          )}
        </aside>
      </div>
    </section>
  )
}
