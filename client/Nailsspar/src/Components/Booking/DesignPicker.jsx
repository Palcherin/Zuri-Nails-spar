import { Link } from 'react-router-dom'
import Art from '../inspo/Art'
import { LOOKS } from '../data/catalog'
import { ART_VARS } from '../inspo/ui'

/* "Have a design in mind?" strip for BookingFlow, step 1.
   Shows designs for the services already in the cart, so a customer who started from a service can
   pick a design and keep going. Save next to BookingFlow.jsx and fix the three import paths above
   if your folders differ.

   Props:
     cart      the chosen service ids (BookingFlow's s.cart)
     selected  the chosen design { id, name, svc, artist } or null
     onPick    called with a design, or null to clear it */

const ALL = Object.entries(LOOKS).flatMap(([kind, list]) => list.map((l) => ({ ...l, kind })))

const DesignPicker = ({ cart, selected, onPick }) => {
  const matches = ALL.filter((l) => cart.includes(l.svc))
  if (!matches.length) return null

  // The chosen design always shows first, even when there are more than six to choose from.
  const list = [...matches.filter((l) => l.id === selected?.id), ...matches.filter((l) => l.id !== selected?.id)].slice(0, 6)

  return (
    <div style={ART_VARS} className='grid gap-3 rounded-xl border border-[#e6d6d3] p-4'>
      <div className='flex flex-wrap items-baseline justify-between gap-x-3'>
        <p className='text-sm font-bold'>Have a design in mind? <span className='font-normal text-[#6b5a60]'>(optional)</span></p>
        <Link to='/inspo' className='text-sm font-semibold text-[#B8325A] hover:underline'>Browse all designs</Link>
      </div>
      <ul className='grid grid-cols-2 gap-2.5 sm:grid-cols-3'>
        {list.map((l) => {
          const on = selected?.id === l.id
          return (
            <li key={l.id} className='min-w-0'>
              <button
                type='button'
                aria-pressed={on}
                aria-label={`${on ? 'Remove' : 'Choose'} the design ${l.name}`}
                onClick={() => onPick(on ? null : { id: l.id, name: l.name, svc: l.svc, artist: l.artist })}
                className={`block w-full overflow-hidden rounded-xl border text-left ${on ? 'border-[#B8325A] ring-2 ring-[#B8325A]/30' : 'border-[#e6d6d3] hover:border-[#B8325A]'}`}
              >
                <span className='block bg-[#fbeff0] px-2 pt-3'><Art kind={l.kind} look={l} /></span>
                <span className='block truncate px-2.5 py-2 text-sm font-medium'>{on ? '✓ ' : ''}{l.name}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export default DesignPicker