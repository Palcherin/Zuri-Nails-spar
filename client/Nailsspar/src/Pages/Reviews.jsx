import React, { useEffect, useMemo, useState } from 'react'

/* Customer reviews: posted reviews are shown first. The form appears only after Add a review.
   Photos can be attached (JPG, PNG or WebP, up to 4). */

const API = (import.meta.env?.VITE_API_URL || 'http://localhost:5000/api').replace(/\/$/, '')
const ORIGIN = API.replace(/\/api$/, '')
const PAGE = 6
const MIN_COMMENT = 10, MAX_COMMENT = 500
const MAX_PHOTOS = 4
const MAX_BYTES = 5 * 1024 * 1024

const SERVICE_OPTIONS = ['Gel manicure', 'Gel pedicure', 'Builder gel extensions', 'Acrylic full set', 'Nail art', 'Classic lash set', 'Hybrid lash set', 'Lash lift and tint', 'Soft glam makeup', 'Bridal day makeup', 'Brow shape and tint']

const imgSrc = (p) => (p && String(p).startsWith('/uploads/') ? ORIGIN + p : p)

const ago = (iso) => {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 60) return 'Just now'
  const units = [['year', 31536000], ['month', 2592000], ['week', 604800], ['day', 86400], ['hour', 3600], ['minute', 60]]
  for (const [name, secs] of units) {
    if (s >= secs) { const n = Math.floor(s / secs); return `${n} ${name}${n > 1 ? 's' : ''} ago` }
  }
  return 'Just now'
}

const initials = (name) => name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() || '').join('')

const btn = 'inline-flex min-h-[44px] items-center justify-center rounded-full border-2 border-[#B8325A] bg-[#B8325A] px-5 font-bold text-white hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45'
const ghost = 'inline-flex min-h-[44px] items-center justify-center rounded-full border-2 border-[#e6d6d3] bg-transparent px-5 font-bold text-[#20181C] hover:bg-[#f5e4e1] disabled:cursor-not-allowed disabled:opacity-45'
const field = 'w-full rounded-lg border border-[#e6d6d3] bg-[#FBF3F0] px-3 py-2.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B8325A]'
const notice = 'rounded-xl bg-[#f5e4e1] px-3.5 py-3 text-sm'
const Eyebrow = ({ children }) => <p className='mb-2 text-xs font-bold uppercase tracking-[.14em] text-[#6b5a60]'>{children}</p>
const Err = ({ m }) => (m ? <span className='text-[.82rem] font-medium text-[#a85f00]' role='alert'>{m}</span> : null)

function Star({ filled, size = 18 }) {
  return (
    <svg width={size} height={size} viewBox='0 0 24 24' aria-hidden='true' className={filled ? 'text-[#B8325A]' : 'text-[#e6d6d3]'} fill='currentColor'>
      <path d='M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3 6.1 20.6l1.3-6.6L2.5 9.4l6.6-.8L12 2.5z' />
    </svg>
  )
}

const Stars = ({ value, size }) => (
  <span className='inline-flex' role='img' aria-label={`${value} out of 5 stars`}>
    {[1, 2, 3, 4, 5].map((n) => <Star key={n} filled={n <= Math.round(value)} size={size} />)}
  </span>
)

function StarInput({ value, onChange }) {
  const [hover, setHover] = useState(0)
  const shown = hover || value
  const LABELS = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent']
  return (
    <div>
      <div className='flex items-center gap-1' role='radiogroup' aria-label='Your rating' onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type='button'
            role='radio'
            aria-checked={value === n}
            aria-label={`${n} star${n > 1 ? 's' : ''}, ${LABELS[n]}`}
            onMouseEnter={() => setHover(n)}
            onClick={() => onChange(n)}
            className='grid min-h-[44px] min-w-[40px] place-items-center rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B8325A]'
          >
            <Star filled={n <= shown} size={30} />
          </button>
        ))}
        <span className='ml-2 text-sm font-semibold text-[#6b5a60]' aria-live='polite'>{LABELS[shown]}</span>
      </div>
    </div>
  )
}

export default function Review() {
  const [reviews, setReviews] = useState([])
  const [status, setStatus] = useState('loading')
  const [sort, setSort] = useState('newest')
  const [visible, setVisible] = useState(PAGE)
  const [writing, setWriting] = useState(false)
  const [form, setForm] = useState({ name: '', service: '', rating: 0, comment: '', website: '' })
  const [photos, setPhotos] = useState([])
  const [errors, setErrors] = useState({})
  const [sending, setSending] = useState(false)
  const [msg, setMsg] = useState({ type: '', text: '' })

  const patch = (p) => setForm((f) => ({ ...f, ...p }))

  useEffect(() => {
    let ignore = false
    fetch(`${API}/reviews`)
      .then((r) => { if (!r.ok) throw new Error('bad status'); return r.json() })
      .then((d) => { if (!ignore) { setReviews(Array.isArray(d.reviews) ? d.reviews : []); setStatus('ready') } })
      .catch(() => { if (!ignore) { setReviews([]); setStatus('ready') } })
    return () => { ignore = true }
  }, [])

  const stats = useMemo(() => {
    const counts = [0, 0, 0, 0, 0]
    reviews.forEach((r) => { counts[Math.min(5, Math.max(1, Number(r.rating) || 1)) - 1]++ })
    const total = reviews.length
    const avg = total ? counts.reduce((a, c, i) => a + c * (i + 1), 0) / total : 0
    return { counts, total, avg }
  }, [reviews])

  const sorted = useMemo(() => {
    const list = [...reviews]
    list.sort((a, b) => (sort === 'highest' ? b.rating - a.rating || new Date(b.created_at) - new Date(a.created_at) : new Date(b.created_at) - new Date(a.created_at)))
    return list
  }, [reviews, sort])

  const addPhotos = (files) => {
    const next = [...photos]
    for (const file of files) {
      if (next.length >= MAX_PHOTOS) break
      if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > MAX_BYTES) {
        setErrors((e) => ({ ...e, photos: 'Use JPG, PNG or WebP photos, up to 5 MB each.' }))
        continue
      }
      next.push(file)
    }
    setPhotos(next.slice(0, MAX_PHOTOS))
  }

  const validate = () => {
    const E = {}
    if (form.name.trim().length < 2) E.name = 'Enter your name.'
    if (!form.rating) E.rating = 'Choose a star rating.'
    const len = form.comment.trim().length
    if (len < MIN_COMMENT) E.comment = `Write at least ${MIN_COMMENT} characters.`
    else if (len > MAX_COMMENT) E.comment = `Keep it under ${MAX_COMMENT} characters.`
    return E
  }

  const submit = async (e) => {
    e.preventDefault()
    setMsg({ type: '', text: '' })
    const E = validate()
    setErrors(E)
    if (Object.keys(E).length) return
    if (form.website) return
    setSending(true)

    const body = new FormData()
    body.set('name', form.name.trim())
    body.set('rating', String(form.rating))
    body.set('comment', form.comment.trim())
    body.set('service', form.service)
    photos.forEach((file) => body.append('images', file))

    try {
      const res = await fetch(`${API}/reviews`, { method: 'POST', body })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { setMsg({ type: 'error', text: data.message || 'Your review could not be posted. Please try again.' }); setSending(false); return }
      setReviews((r) => [data.review, ...r.filter((x) => x.id !== data.review.id)])
      setForm({ name: '', service: '', rating: 0, comment: '', website: '' })
      setPhotos([])
      setSort('newest')
      setWriting(false)
      setMsg({ type: 'ok', text: 'Thank you! Your review has been posted.' })
    } catch {
      setMsg({ type: 'error', text: 'Your review could not be posted. Please try again.' })
    }
    setSending(false)
  }

  const shown = sorted.slice(0, visible)

  return (
    <section id='reviews' className='mx-auto max-w-5xl px-4 py-10 text-[15px] leading-relaxed text-[#20181C]'>
      <div className='mb-6 flex flex-wrap items-end justify-between gap-3'>
        <div>
          <p className='mb-1 text-xs font-bold uppercase tracking-[.14em] text-[#6b5a60]'>Reviews</p>
          <h2 className='mb-2 font-serif text-3xl'>What our clients say</h2>
          <p className='text-sm text-[#6b5a60]'>Been to see us? Tell others how it went.</p>
        </div>
        {!writing && (
          <button type='button' className={btn} onClick={() => { setWriting(true); setMsg({ type: '', text: '' }) }}>Add a review</button>
        )}
      </div>

      {msg.text && !writing && <p className={`${notice} mb-5`} role={msg.type === 'error' ? 'alert' : 'status'}>{msg.text}</p>}

      {writing && (
        <form onSubmit={submit} noValidate className='mb-8 grid min-w-0 gap-4 rounded-2xl border border-[#e6d6d3] bg-white p-5'>
          <div className='flex items-center justify-between gap-3'>
            <Eyebrow>Write a review</Eyebrow>
            <button type='button' className={ghost} onClick={() => setWriting(false)}>Cancel</button>
          </div>

          <div className='grid gap-1.5'>
            <span className='text-sm font-semibold' id='rating-label'>Your rating *</span>
            <StarInput value={form.rating} onChange={(rating) => patch({ rating })} />
            <Err m={errors.rating} />
          </div>

          <label className='grid gap-1.5 text-sm font-semibold'>
            Your name *
            <input className={field} autoComplete='given-name' placeholder='First name is fine' maxLength={60} value={form.name} onChange={(e) => patch({ name: e.target.value })} />
            <Err m={errors.name} />
          </label>

          <label className='grid gap-1.5 text-sm font-semibold'>
            Service you had
            <select className={field} value={form.service} onChange={(e) => patch({ service: e.target.value })}>
              <option value=''>Choose a service (optional)</option>
              {SERVICE_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>

          <label className='grid gap-1.5 text-sm font-semibold'>
            Your review *
            <textarea className={`${field} min-h-[120px] resize-y`} maxLength={MAX_COMMENT + 50} placeholder='What did you like? Would you come back?' value={form.comment} onChange={(e) => patch({ comment: e.target.value })} />
            <span className='flex justify-between gap-3'>
              <Err m={errors.comment} />
              <span className={`ml-auto text-xs font-medium tabular-nums ${form.comment.length > MAX_COMMENT ? 'text-[#a85f00]' : 'text-[#6b5a60]'}`}>{form.comment.length}/{MAX_COMMENT}</span>
            </span>
          </label>

          <label className='grid gap-1.5 text-sm font-semibold'>
            Photos
            <input className={field} type='file' accept='image/jpeg,image/png,image/webp' multiple onChange={(e) => { addPhotos([...e.target.files]); e.target.value = '' }} />
            <span className='text-xs font-medium text-[#6b5a60]'>Up to {MAX_PHOTOS} photos. JPG, PNG or WebP.</span>
            <Err m={errors.photos} />
          </label>
          {photos.length > 0 && (
            <ul className='m-0 flex list-none flex-wrap gap-2 p-0'>
              {photos.map((file, i) => (
                <li key={`${file.name}-${i}`} className='relative'>
                  <img src={URL.createObjectURL(file)} alt='' className='h-20 w-20 rounded-lg object-cover' />
                  <button type='button' className='absolute -right-1 -top-1 grid h-6 w-6 place-items-center rounded-full bg-white text-sm shadow' onClick={() => setPhotos((list) => list.filter((_, j) => j !== i))} aria-label={`Remove ${file.name}`}>×</button>
                </li>
              ))}
            </ul>
          )}

          <div aria-hidden='true' className='absolute -left-[9999px] h-0 w-0 overflow-hidden'>
            <label>Website<input tabIndex={-1} autoComplete='off' value={form.website} onChange={(e) => patch({ website: e.target.value })} /></label>
          </div>

          {msg.text && <p className={notice} role={msg.type === 'error' ? 'alert' : 'status'}>{msg.text}</p>}

          <button type='submit' className={`${btn} justify-self-start`} disabled={sending}>{sending ? 'Posting...' : 'Post review'}</button>
        </form>
      )}

      <div className='grid min-w-0 gap-4'>
        {status === 'loading' ? (
          <p className='rounded-2xl border border-[#e6d6d3] bg-white p-6 text-center text-[#6b5a60]'>Loading reviews...</p>
        ) : stats.total === 0 ? (
          <div className='rounded-2xl border border-dashed border-[#e6d6d3] bg-white p-8 text-center'>
            <p className='font-serif text-xl'>No reviews yet</p>
            <p className='mt-1 text-sm text-[#6b5a60]'>Be the first to share how your visit went.</p>
          </div>
        ) : (
          <>
            <div className='grid gap-4 rounded-2xl border border-[#e6d6d3] bg-white p-5 sm:grid-cols-[auto_1fr] sm:items-center sm:gap-6'>
              <div className='text-center sm:text-left'>
                <div className='font-serif text-5xl font-semibold tabular-nums'>{stats.avg.toFixed(1)}</div>
                <Stars value={stats.avg} size={20} />
                <p className='mt-1 text-sm text-[#6b5a60]'>{stats.total} {stats.total === 1 ? 'review' : 'reviews'}</p>
              </div>
              <div className='grid gap-1.5' aria-label='Rating breakdown'>
                {[5, 4, 3, 2, 1].map((n) => (
                  <div key={n} className='flex items-center gap-2 text-sm'>
                    <span className='w-3 tabular-nums text-[#6b5a60]'>{n}</span>
                    <div className='h-2 flex-1 overflow-hidden rounded-full bg-[#f5e4e1]'>
                      <div className='h-full rounded-full bg-[#B8325A]' style={{ width: `${(stats.counts[n - 1] / stats.total) * 100}%` }} />
                    </div>
                    <span className='w-6 text-right tabular-nums text-[#6b5a60]'>{stats.counts[n - 1]}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className='flex items-center justify-between gap-3'>
              <Eyebrow>All reviews</Eyebrow>
              <label className='flex items-center gap-2 text-sm font-semibold'>
                Sort
                <select className='rounded-lg border border-[#e6d6d3] bg-white px-2 py-1.5 text-sm font-medium' value={sort} onChange={(e) => { setSort(e.target.value); setVisible(PAGE) }}>
                  <option value='newest'>Newest</option>
                  <option value='highest'>Highest rated</option>
                </select>
              </label>
            </div>

            <ul className='m-0 grid list-none gap-3 p-0'>
              {shown.map((r) => (
                <li key={r.id} className='rounded-2xl border border-[#e6d6d3] bg-white p-4'>
                  <div className='flex items-start gap-3'>
                    <span className='grid size-10 flex-none place-items-center rounded-full bg-[#f5e4e1] text-sm font-bold text-[#B8325A]' aria-hidden='true'>{initials(r.name) || '?'}</span>
                    <div className='min-w-0 flex-1'>
                      <div className='flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5'>
                        <b className='break-words'>{r.name}</b>
                        <time className='text-xs text-[#6b5a60]' dateTime={r.created_at}>{ago(r.created_at)}</time>
                      </div>
                      <div className='mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5'>
                        <Stars value={r.rating} size={16} />
                        {r.service && <span className='text-xs font-semibold text-[#6b5a60]'>{r.service}</span>}
                      </div>
                      <p className='mt-2 whitespace-pre-line break-words'>{r.comment}</p>
                      {Array.isArray(r.images) && r.images.length > 0 && (
                        <ul className='mt-3 flex list-none flex-wrap gap-2 p-0'>
                          {r.images.map((src) => (
                            <li key={src}><img src={imgSrc(src)} alt='' className='h-20 w-20 rounded-lg object-cover' /></li>
                          ))}
                        </ul>
                      )}
                      {r.reply?.text && <p className='mt-3 rounded-xl bg-[#f5e4e1] px-3 py-2 text-sm'><b>Salon reply: </b>{r.reply.text}</p>}
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            {sorted.length > visible && (
              <button className={`${ghost} justify-self-center`} onClick={() => setVisible((v) => v + PAGE)}>Show more reviews</button>
            )}
          </>
        )}
      </div>
    </section>
  )
}
