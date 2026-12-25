import { useEffect, useState } from 'react'

const API = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/$/, '')
export const API_ORIGIN = API.replace(/\/api$/, '')
export const imgSrc = (p) => (p && String(p).startsWith('/uploads/') ? API_ORIGIN + p : p)

export function usePublishedInspo() {
  const [photos, setPhotos] = useState([])
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let live = true
    fetch(`${API}/inspo/published`)
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((d) => { if (live) setPhotos(Array.isArray(d.items) ? d.items : []) })
      .catch(() => { if (live) setPhotos([]) })
      .finally(() => { if (live) setReady(true) })
    return () => { live = false }
  }, [])

  return { photos, ready }
}
