import React from 'react'
import { PILLARS } from '../data'

const AboutUs = () => {
  return (
    <section id='about' className='bg-[#FBF3F0] py-20'>
      <div className='mx-auto max-w-6xl px-5'>
        <h2 className='font-display text-3xl text-[#20181C] md:text-4xl'>More than a mani</h2>
        <p className='mt-5 max-w-2xl text-lg text-[#4a3d44]'>
          For almost a year we have been giving Nairobi high-quality nail and waxing services. We keep things clean,
          celebrate your self-expression and look after the people who do the work.
        </p>
        <div className='mt-12 grid gap-10 md:grid-cols-3'>
          {PILLARS.map(([t, d]) => (
            <div key={t} className='border-t-4 border-[#B8325A] pt-5'>
              <h3 className='text-xl font-bold text-[#20181C]'>{t}</h3>
              <p className='mt-2 text-[#4a3d44]'>{d}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

export default AboutUs