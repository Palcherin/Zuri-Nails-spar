import React from 'react'

const Footer = () => {
  return (
    <footer className='bg-[#0F3B3A] py-10 text-white/85'>
      <div className='mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5'>
        <span className='font-display text-lg text-white'>Della Nails Art</span>
        <nav className='flex gap-6'>
          <a href='#services'>Services</a>
          <a href='#at-home'>At home</a>
          <a href='#book'>Book</a>
          <a href='#contact'>Contact</a>
        </nav>
        <small>© 2026 Della Nails Art. All rights reserved.</small>
      </div>
    </footer>
  )
}

export default Footer