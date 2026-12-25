import React, { useId } from 'react'

const SHAPES = {
  square: 'M6 18Q6 8 14 8H26Q34 8 34 18V82Q34 98 20 98Q6 98 6 82Z',
  round: 'M6 34Q6 8 20 8Q34 8 34 34V82Q34 98 20 98Q6 98 6 82Z',
  almond: 'M6 52Q8 22 20 6Q32 22 34 52V82Q34 98 20 98Q6 98 6 82Z',
  coffin: 'M5 56L12 8H28L35 56V82Q35 98 20 98Q5 98 5 82Z',
}

// Simplified from the original design: chrome and cat-eye render as glossy solids.
export default function NailArt({ look }) {
  const id = useId().replace(/:/g, '')
  const { shape, finish, colors, name } = look
  return (
    <svg viewBox='0 0 220 112' role='img' aria-label={`${name}, ${shape} nails`} className='block h-auto w-full'>
      <defs>
        <clipPath id={id + 'c'}><path d={SHAPES[shape]} /></clipPath>
        {finish === 'ombre' && (
          <linearGradient id={id + 'o'} x1='0' y1='1' x2='0' y2='0'>
            <stop offset='0' stopColor={colors[0]} /><stop offset='1' stopColor={colors[1]} />
          </linearGradient>
        )}
      </defs>
      {[0.86, 0.96, 1, 0.96, 0.9].map((s, i) => (
        <g key={i} transform={`translate(${i * 44 + 2 + (40 - 40 * s) / 2},${108 - 104 * s}) scale(${s})`}>
          <g clipPath={`url(#${id}c)`}>
            <rect width='40' height='104' fill={finish === 'ombre' ? `url(#${id}o)` : colors[i % colors.length]} />
            {finish === 'french' && <path d='M0 0H40V24Q20 14 0 24Z' fill={colors[1]} />}
            {finish === 'glitter' && [...Array(14)].map((_, k) => (
              <circle key={k} cx={5 + ((k * 13 + i * 7) % 30)} cy={8 + ((k * 29 + i * 11) % 86)} r='1.2' fill='#F6DA86' />
            ))}
            {finish !== 'matte' && <rect x='9' y='14' width='5' height='68' rx='2.5' fill='#fff' opacity='.34' />}
          </g>
          <path d={SHAPES[shape]} fill='none' stroke='#000' strokeOpacity='.2' />
        </g>
      ))}
    </svg>
  )
}