import React from 'react'
import NailArt from './NailArt'

export default function Heropic({ looks }) {
  const hero = looks.find((l) => l.id === 'n9')
  const shades = ['n5', 'n6', 'n1', 'n8', 'n11', 'n2'].map((id) => looks.find((l) => l.id === id))
  return (
    <>
      <div className='grid items-center gap-8 pb-6 pt-11 md:grid-cols-2'>
        <div>
          <p className='eyebrow'>Nails · Lashes · Makeup · Brows</p>
          <h1 className='mt-3 text-[clamp(2.5rem,6.4vw,4.6rem)] leading-[1.02]'>
            Nails, lashes and makeup, <em className='font-medium text-accent'>booked in a minute.</em>
          </h1>
          <p className='mt-4 max-w-[46ch] text-[1.08rem] text-muted'>Pick your services, choose an artist, see real open times, and bring a saved look from the gallery along with you.</p>
          <div className='mt-6 flex flex-wrap gap-2.5'>
            <a className='btn' href='#book'>Book a visit</a>
            <a className='btn btn-ghost' href='#inspo'>Browse looks</a>
          </div>
        </div>
        <div className='grid gap-4 rounded-[20px] bg-tint px-5 pb-4 pt-6'>
          {hero && <NailArt look={hero} />}
          <div className='flex flex-wrap justify-center gap-x-3.5 gap-y-1.5 text-xs text-muted'>
            {shades.filter(Boolean).map((n) => (
              <span key={n.id} className='inline-flex items-center gap-1.5'>
                <i className='inline-block h-3 w-3 rounded-full ring-1 ring-black/15' style={{ background: n.colors[0] }} />{n.name}
              </span>
            ))}
          </div>
        </div>
      </div>
      <div className='mt-5 grid gap-x-8 gap-y-3 border-y border-line py-5 md:grid-cols-3'>
        <p><b className='eyebrow block'>Hours</b>Monday to Saturday, 9:00 am to 6:00 pm. Closed Sundays.</p>
        <p><b className='eyebrow block'>Deposit</b>30% holds your slot. Pay the rest at the salon.</p>
        <p><b className='eyebrow block'>Lash patch test</b>First-time lash clients are asked to book a patch test 24 hours before.</p>
      </div>
    </>
  )
}