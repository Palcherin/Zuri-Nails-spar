import { useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { LOOKS } from '../../Components/data/catalog'
import BookingFlow from '../../Components/booking/BookingFlow' // adjust to where you put the file

// Every look from the catalog, whatever the kind (nails, lashes, makeup).
const ALL_LOOKS = Object.values(LOOKS).flat()

/**
 * Route: /book  or  /book?look=<lookId>
 * The look lives in the URL, so a refresh, the back button and a shared link all keep it.
 */
export default function BookPage() {
  const [params, setParams] = useSearchParams()
  const look = ALL_LOOKS.find((l) => l.id === params.get('look')) || null

  useEffect(() => { window.scrollTo(0, 0) }, [])

  return <BookingFlow look={look} onClearLook={() => setParams({}, { replace: true })} />
}