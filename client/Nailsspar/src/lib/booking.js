import { useNavigate } from 'react-router-dom'

/* One place for "start a booking".

   Every Book button (inspo list, inspo detail, services page, navbar) calls the function from
   useStartBooking(). It saves what the customer chose (a design, a service, or both) in the
   browser tab and opens the booking page. <BookingFlow /> reads it wherever it is shown, so the
   design is never lost, even after a refresh or when the form sits on the home page.

   Save as src/lib/booking.js

   Use in a component:
     const start = useStartBooking()
     start({ look })        // a design from the inspo pages: its service and artist are preselected
     start({ svc: 'gmani' }) // a service id from BookingFlow's list
     start()                 // plain "Book now": keeps whatever was already chosen
*/

// Must be the page that renders <BookingFlow />. Change it here and every button follows.
export const BOOK_ROUTE = '/booking'

const KEY = 'booking-intent'
const EVENT = 'booking-intent-change'

export const getIntent = () => {
  try { return JSON.parse(sessionStorage.getItem(KEY)) } catch { return null }
}
export const setIntent = (intent) => {
  try {
    if (intent) sessionStorage.setItem(KEY, JSON.stringify({ ...intent, at: Date.now() }))
    else sessionStorage.removeItem(KEY)
  } catch { /* storage blocked: the booking page still opens, just without the preselection */ }
  window.dispatchEvent(new Event(EVENT))
}
export const clearIntent = () => setIntent(null)
export const onIntentChange = (cb) => {
  window.addEventListener(EVENT, cb)
  return () => window.removeEventListener(EVENT, cb)
}

const lookCore = (l) => ({ id: l.id, name: l.name, svc: l.svc, artist: l.artist })

export function useStartBooking() {
  const navigate = useNavigate()
  return ({ look, svc } = {}) => {
    if (look) {
      setIntent({ look: lookCore(look), svc: look.svc, artist: look.artist })
    } else if (svc) {
      // Keep a design chosen earlier only if it is a design for this same service.
      const kept = getIntent()?.look
      const same = kept && kept.svc === svc
      setIntent({ svc, look: same ? kept : undefined, artist: same ? kept.artist : undefined })
    }
    navigate(BOOK_ROUTE)
  }
}