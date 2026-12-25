export const WA = '254743666719'
export const wa = (text) => `https://wa.me/${WA}?text=${encodeURIComponent(text)}`

export const SHADES = [
  { name: 'Hibiscus', hex: '#B8325A' },
  { name: 'Lagoon', hex: '#1E7F7A' },
  { name: 'Mango', hex: '#E8962E' },
  { name: 'Baobab', hex: '#6B4A3A' },
  { name: 'Sea glass', hex: '#9FD3C7' },
]

export const SERVICES = [
  { name: 'Manicure', note: 'Shaping, cuticle care and polish for your hands.', price: 'Ksh 500' },
  { name: 'Pedicure', note: 'A full foot treatment and polish for your toes.', price: 'Ksh 650' },
  { name: 'Paraffin wax', note: 'A warm, relaxing wax treatment that softens skin.', price: 'Ask for price' },
]

export const PILLARS = [
  ['Clean', 'Waterless services, hospital-grade sterilisation, single-use tools and clean air filters are our basics.'],
  ['At your door', 'We bring the full service to your home in Nairobi, so you save the trip and the time.'],
  ['Fair to our team', 'Real career paths, good pay and skills training for every nail tech who works with us.'],
]

export const ctaClass =
  'inline-flex items-center gap-2 rounded-full bg-[#20181C] px-6 py-3 font-bold text-white transition-colors hover:bg-[#3b2a33] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#20181C]'