import React, { useState } from 'react'
import NailArt from './NailArt'
import { kes, dur } from '../lib/format'

const OCC = [['everyday', 'Everyday'], ['work', 'Work'], ['party', 'Party'], ['bridal', 'Bridal'], ['holiday', 'Holiday']]
const SHAPES = ['almond', 'coffin', 'square', 'round']
const FINISH = ['glossy', 'chrome', 'french', 'glitter', 'matte', 'ombre', 'cateye']
const cap = (x) => x[0].toUpperCase() + x.slice(1)

function Pic({ look }) {
  if (look.kind === 'nails') return <NailArt look={look} />
  if (look.kind === 'makeup') return <div className='flex h-[90px] items-center justify-center gap-2'>{look.colors.map((c) => <i key={c} className='h-10 w-10 rounded-full ring-1 ring-black/15' style={{ background: c }} />)}</div>
  return <div className='flex h-[90px] items-center justify-center font-display text-2xl text-accent'>{look.style}</div>
}

export default function Gallery({ catalog, b }) {
  const [kind, setKind] = useState('nails')
  const [f, setF] = useState({ shape: '', finish: '', occ: '' })
  const [saved, setSaved] = useState(false)
  const [favs, setFavs] = useState(() => { try { return new Set(JSON.parse(localStorage.getItem('zuri-favs') || '[]')) } catch { return new Set() } })

  const toggleFav = (id) => {
    const n = new Set(favs); n.has(id) ? n.delete(id) : n.add(id)
    setFavs(n)
    try { localStorage.setItem('zuri-favs', JSON.stringify([...n])) } catch {}
  }
  const row = (label, key, opts) => (
    <div className='flex flex-wrap items-center gap-2'>
      <span className='eyebrow min-w-[78px]'>{label}</span>
      {[['', 'All'], ...opts].map(([v, n]) => <button key={v} className='chip' aria-pressed={f[key] === v} onClick={() => setF({ ...f, [key]: v })}>{n}</button>)}
    </div>
  )
  const shown = catalog.looks.filter((l) => l.kind === kind && (!f.shape || l.shape === f.shape) && (!f.finish || l.finish === f.finish) && (!f.occ || l.occ === f.occ) && (!saved || favs.has(l.id)))

  return (
    <section id='inspo' className='pb-2 pt-12'>
      <div className='mb-5 grid gap-2'>
        <p className='eyebrow'>Gallery</p>
        <h2 className='text-[clamp(1.7rem,3.4vw,2.3rem)] leading-tight'>Find your look</h2>
        <p className='max-w-[60ch] text-muted'>Filter by shape, finish and occasion. Save favourites, then use Book this look to add the right service and artist automatically.</p>
      </div>
      <div className='mb-4 flex flex-wrap gap-2' role='group' aria-label='Gallery type'>
        {['nails', 'lashes', 'makeup'].map((k) => <button key={k} className='chip' aria-pressed={kind === k} onClick={() => { setKind(k); setF({ shape: '', finish: '', occ: '' }) }}>{cap(k)}</button>)}
        <button className='chip' aria-pressed={saved} onClick={() => setSaved(!saved)}>Saved ({favs.size})</button>
      </div>
      <div className='mb-5 grid gap-2.5'>
        {kind === 'nails' && <>{row('Shape', 'shape', SHAPES.map((x) => [x, cap(x)]))}{row('Finish', 'finish', FINISH.map((x) => [x, x === 'cateye' ? 'Cat-eye' : cap(x)]))}</>}
        {row('Occasion', 'occ', OCC)}
      </div>
      <div className='grid grid-cols-[repeat(auto-fill,minmax(min(100%,235px),1fr))] gap-[18px]'>
        {shown.length ? shown.map((l) => {
          const sv = catalog.services.find((s) => s.id === l.svc), fav = favs.has(l.id)
          return (
            <article key={l.id} className='flex min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-surface'>
              <div className='bg-tint px-3.5 pb-2.5 pt-[18px]'><Pic look={l} /></div>
              <div className='grid flex-1 content-start gap-2.5 px-4 pb-4 pt-3.5'>
                <div><h3 className='text-[1.15rem]'>{l.name}</h3><p className='text-sm text-muted'>{sv.name} from {kes(sv.price)}, {dur(sv.min)}</p></div>
                <div className='flex flex-wrap gap-1.5'>{[l.shape, l.finish && (l.finish === 'cateye' ? 'cat-eye' : l.finish), l.style, l.occ].filter(Boolean).map((t) => <span key={t} className='tag'>{cap(t)}</span>)}</div>
                <div className='mt-auto flex items-center gap-2'>
                  <button aria-pressed={fav} aria-label={`${fav ? 'Remove' : 'Save'} ${l.name}`} onClick={() => toggleFav(l.id)} className='grid h-[42px] w-[42px] flex-none place-items-center rounded-[10px] border border-line'>
                    <svg viewBox='0 0 24 24' className='h-5 w-5' fill={fav ? 'var(--accent)' : 'none'} stroke={fav ? 'var(--accent)' : 'var(--ink)'} strokeWidth='1.8' strokeLinejoin='round'><path d='M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2Z' /></svg>
                  </button>
                  <a href='#book' className='btn flex-1' onClick={() => b.bookLook(l)}>Book this look</a>
                </div>
              </div>
            </article>
          )
        }) : <div className='col-span-full rounded-[14px] border border-dashed border-line p-7 text-center text-muted'>{saved ? 'No saved looks here yet. Tap the heart on any look to keep it.' : 'No looks match these filters. Try clearing one.'}</div>}
      </div>
    </section>
  )
}