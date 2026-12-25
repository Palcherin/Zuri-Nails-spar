import React from 'react'
import { SERVICES, wa } from '../data'

export const Pricing = () => {
  return (
    <section id='services' className='bg-white py-20'>
      <div className='mx-auto max-w-3xl px-5'>
        <h2 className='font-display text-3xl text-[#20181C] md:text-4xl'>Services and prices</h2>
        <ul className='mt-10 divide-y divide-black/10'>
          {SERVICES.map((s) => (
            <li key={s.name} className='flex flex-wrap items-center justify-between gap-4 py-6'>
              <div className='max-w-sm'>
                <h3 className='text-xl font-bold text-[#20181C]'>{s.name}</h3>
                <p className='mt-1 text-[#4a3d44]'>{s.note}</p>
              </div>
              <div className='flex items-center gap-5'>
                <span className='text-xl font-bold text-[#B8325A]'>{s.price}</span>
                <a
                  href={wa(`Hi Della, I'd like to book a ${s.name.toLowerCase()}.`)}
                  className='rounded-full border-2 border-[#20181C] px-5 py-2 font-bold text-[#20181C] hover:bg-[#20181C] hover:text-white'
                >
                  Book {s.name.toLowerCase()}
                </a>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

