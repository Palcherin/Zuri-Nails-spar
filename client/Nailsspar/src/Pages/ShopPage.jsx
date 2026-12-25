import { useEffect, useMemo, useState } from 'react'
import { kes } from '../lib/format'

const API = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/$/, '')
const ORIGIN = API.replace(/\/api$/, '')
const imgSrc = (p) => (p && String(p).startsWith('/uploads/') ? ORIGIN + p : p)

export default function ShopPage() {
  const [cats, setCats] = useState([])
  const [products, setProducts] = useState([])
  const [cat, setCat] = useState('')
  const [ready, setReady] = useState(false)

  useEffect(() => {
    document.title = 'Shop | Lumière Nail Spa'
    window.scrollTo(0, 0)
    Promise.all([
      fetch(`${API}/shop/categories`).then((r) => r.json()),
      fetch(`${API}/shop/products?limit=60`).then((r) => r.json()),
    ])
      .then(([c, p]) => {
        setCats(Array.isArray(c.items) ? c.items : [])
        setProducts(Array.isArray(p.items) ? p.items : [])
      })
      .catch(() => { setCats([]); setProducts([]) })
      .finally(() => setReady(true))
  }, [])

  const shown = useMemo(() => products.filter((p) => !cat || String(p.category?.id) === String(cat)), [products, cat])

  return (
    <main className="bg-white text-[#3b1f2e]">
      <section className="bg-[#fbeff0]">
        <div className="mx-auto w-[min(1240px,100%_-_40px)] py-12 sm:py-16">
          <p className="text-[.72rem] font-medium uppercase tracking-[.3em] text-[#c9677e]">Shop</p>
          <h1 className="mt-3 max-w-2xl font-['Cormorant_Garamond',serif] text-[2.6rem] font-bold leading-[1.05] sm:text-[3.6rem]">Take the salon home</h1>
          <p className="mt-5 max-w-xl text-[1.05rem] leading-relaxed text-[#5a3a4b]">Polishes, tools and aftercare from the same shelves we use in the studio.</p>
        </div>
      </section>

      <section className="mx-auto w-[min(1240px,100%_-_40px)] py-8 sm:py-10">
        <div className="mb-6 flex flex-wrap gap-2">
          <button type="button" onClick={() => setCat('')} className={`rounded-full border px-4 py-2 text-sm ${!cat ? 'border-[#3b1f2e] bg-[#3b1f2e] text-white' : 'border-[#3b1f2e]/15'}`}>All</button>
          {cats.map((c) => (
            <button key={c.id} type="button" onClick={() => setCat(c.id)} className={`rounded-full border px-4 py-2 text-sm ${String(cat) === String(c.id) ? 'border-[#3b1f2e] bg-[#3b1f2e] text-white' : 'border-[#3b1f2e]/15'}`}>
              {c.icon} {c.name}
            </button>
          ))}
        </div>

        {!ready ? (
          <p className="text-[#5a3a4b]">Loading the shop...</p>
        ) : shown.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-[#3b1f2e]/20 p-8 text-center text-[#5a3a4b]">No products are listed yet. Check back soon.</p>
        ) : (
          <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((p) => (
              <li key={p.id} className="overflow-hidden rounded-2xl border border-[#3b1f2e]/10 bg-white">
                <div className="aspect-[4/3] bg-[#fbeff0]">
                  {p.images?.[0] ? <img src={imgSrc(p.images[0])} alt="" className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-4xl">{p.category?.icon || '🛍️'}</div>}
                </div>
                <div className="grid gap-1 p-4">
                  <p className="text-xs uppercase tracking-wider text-[#a94560]">{p.brand || p.category?.name}</p>
                  <h2 className="font-['Cormorant_Garamond',serif] text-2xl font-bold">{p.name}</h2>
                  <p className="text-sm text-[#5a3a4b]">{p.desc}</p>
                  <p className="mt-2 font-semibold">{p.options?.length ? `from ${kes(Math.min(...p.options.map((o) => o.price)))}` : kes(p.price)}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  )
}
