import React from 'react'
import { wa } from '../data'

export const Offer = () => {
  return (
    <section className='bg-[#B8325A] py-14 text-white'>
      <div className='mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6 px-5'>
        <div>
          <h2 className='font-display text-2xl md:text-3xl'>Give a gift card</h2>
          <p className='mt-2 text-white/90'>A nail treatment for someone you love. Our gift card changes every week.</p>
        </div>
        <a
          href={wa("Hi Della, I'd like to buy a gift card.")}
          className='rounded-full bg-white px-6 py-3 font-bold text-[#8f1f42] hover:bg-[#FBE7E4] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'
        >
          Buy a gift card
        </a>
      </div>
    </section>
  )
}

