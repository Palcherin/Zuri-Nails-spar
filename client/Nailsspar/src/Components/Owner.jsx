import React, { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { DAYS, WD, MO, clock, kes } from '../lib/format'

export default function Owner({ catalog }) {
  const [key, setKey] = useState('')
  const [date, setDate] = useState(DAYS[0].key)
  const [rows, setRows] = useState(null)
  const [err, setErr] = useState('')
  const closed = DAYS.find((d) => d.key === date).closed

  useEffect(() => {
    if (!key || closed) return setRows(null)
    api.bookings(date, key).then((r) => { setRows(r); setErr('') }).catch((e) => { setRows(null); setErr(e.message) })
  }, [key, date])

  const mins = (rows || []).reduce((a, r) => a + r.dur, 0)
  const rev = (rows || []).reduce((a, r) => a + r.total, 0)

  return (
    <section id='owner' className='pb-2 pt-12'>
      <div className='mb-5 grid gap-2'>
        <p className='eyebrow'>Behind the counter</p>
        <h2 className='text-[clamp(1.7rem,3.4vw,2.3rem)] leading-tight'>Owner view</h2>
        <p className='max-w-[60ch] text-muted'>Each artist has a column. New bookings appear here after you pick the day. Enter the owner key set on the server to load them.</p>
      </div>
      <input type='password' className='field mb-4 max-w-xs' placeholder='Owner key' aria-label='Owner key' value={key} onChange={(e) => setKey(e.target.value)} />
      {err && <p className='mb-3 font-medium text-warn' role='alert'>{err}</p>}
      <div className='flex gap-2 overflow-x-auto pb-1.5' role='group' aria-label='Day'>
        {DAYS.map((d) => (
          <button key={d.key} aria-pressed={date === d.key} onClick={() => setDate(d.key)} className='grid min-w-[62px] flex-none justify-items-center rounded-xl border border-line bg-surface px-1.5 py-2 leading-tight aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-bg'>
            <span className='text-xs uppercase tracking-wide opacity-70'>{WD[d.d.getDay()]}</span><b className='text-[1.15rem] tabular-nums'>{d.d.getDate()}</b><span className='text-xs uppercase tracking-wide opacity-70'>{MO[d.d.getMonth()]}</span>
          </button>
        ))}
      </div>
      {closed ? <div className='mt-4 rounded-[14px] border border-dashed border-line p-7 text-center text-muted'>The salon is closed on Sundays.</div> : (
        <>
          <div className='my-[18px] flex flex-wrap gap-x-10 gap-y-3'>
            {[[rows ? rows.length : '–', 'appointments'], [rows ? (mins / 60).toFixed(1) + ' h' : '–', `booked of ${catalog.artists.length * 9} h open`], [rows ? kes(rev) : '–', 'expected revenue'], [rows ? Math.round((mins / (catalog.artists.length * 540)) * 100) + '%' : '–', 'of capacity filled']].map(([v, l]) => (
              <div key={l}><b className='block font-display text-[1.9rem] tabular-nums'>{v}</b><span className='text-[.85rem] text-muted'>{l}</span></div>
            ))}
          </div>
          <div className='overflow-x-auto rounded-[14px] border border-line bg-surface'>
            <div className='grid min-w-[720px] grid-cols-[56px_repeat(4,minmax(150px,1fr))]'>
              <div className='border-b border-line' />
              {catalog.artists.map((a) => <div key={a.id} className='border-b border-l border-line p-2.5 font-semibold'>{a.name}<small className='block font-normal text-muted'>{a.role}</small></div>)}
              <div className='relative h-[540px]'>{Array.from({ length: 10 }, (_, i) => <span key={i} className='absolute right-2 -translate-y-1/2 text-xs tabular-nums text-muted' style={{ top: i * 60 }}>{clock((9 + i) * 60).replace(':00', '')}</span>)}</div>
              {catalog.artists.map((a) => (
                <div key={a.id} className='relative h-[540px] border-l border-line' style={{ backgroundImage: 'repeating-linear-gradient(to bottom,transparent 0,transparent 59px,var(--line) 59px,var(--line) 60px)' }}>
                  {(rows || []).filter((r) => r.artistId === a.id).map((r) => (
                    <div key={r.ref} className={`absolute inset-x-1 overflow-hidden rounded-lg px-2 py-1 text-[.78rem] leading-snug ${r.status === 'pending' ? 'border-2 border-dashed border-accent bg-tint text-ink' : 'bg-accent text-accent-ink'}`} style={{ top: r.start - 540, height: r.dur - 2 }}>
                      <b className='block'>{r.name}{r.status === 'pending' ? ' (pending)' : ''}</b>{r.label}<br />{clock(r.start)}{r.place === 'home' ? ' · home visit' : ''}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </section>
  )
}