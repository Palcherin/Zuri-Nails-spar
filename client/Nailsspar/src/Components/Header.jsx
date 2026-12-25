import React from 'react'

const links = [['Services', '#services'], ['Inspo', '#inspo'], ['Team', '#team'], ['Book', '#book'], ['Owner view', '#owner']]

export default function Header() {
  return (
    <header className='sticky top-0 z-20 flex flex-wrap items-center justify-between gap-x-5 border-b border-line bg-bg py-2.5'>
      <a href='#top' className='font-display text-[1.35rem] font-bold'>Lumière <i className='text-accent'>Nail Spa</i></a>
      <nav aria-label='Sections' className='flex max-w-full gap-0.5 overflow-x-auto'>
        {links.map(([n, h]) => (
          <a key={n} href={h} className='whitespace-nowrap rounded-full px-3 py-1.5 font-medium text-muted hover:bg-tint hover:text-ink'>{n}</a>
        ))}
      </nav>
    </header>
  )
}*