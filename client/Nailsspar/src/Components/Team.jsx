import React from 'react'

export default function Team({ catalog, b }) {
  return (
    <section id='team' className='pb-2 pt-12'>
      <div className='mb-5 grid gap-2'>
        <p className='eyebrow'>People</p>
        <h2 className='text-[clamp(1.7rem,3.4vw,2.3rem)] leading-tight'>Your artists</h2>
        <p className='max-w-[60ch] text-muted'>Each artist works in set categories, so the booking form only offers people who can do what you picked.</p>
      </div>
      <div className='grid grid-cols-[repeat(auto-fit,minmax(min(100%,240px),1fr))] gap-[18px]'>
        {catalog.artists.map((a) => (
          <div key={a.id} className='grid content-start gap-2.5 border-t border-ink pt-4'>
            <div className='grid h-[54px] w-[54px] place-items-center rounded-full bg-tint font-display text-2xl font-semibold text-accent'>{a.name[0]}</div>
            <div><h3 className='text-[1.15rem]'>{a.name}</h3><p className='text-muted'>{a.role}</p></div>
            <p>{a.bio}</p>
            <div className='flex flex-wrap gap-1.5'>{a.cats.map((c) => <span key={c} className='tag'>{catalog.categories.find((x) => x.id === c).name}</span>)}</div>
            <a href='#book' className='btn btn-ghost btn-sm justify-self-start' onClick={() => b.bookWith(a.id)}>Book with {a.name}</a>
          </div>
        ))}
      </div>
    </section>
  )
}