import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { DAYS } from '../lib/format'

// The booking she has not finished paying for is remembered, so it is still there when she comes back.
const KEY = 'zuri-pending'
const readPending = () => { try { return JSON.parse(localStorage.getItem(KEY)) } catch { return null } }
const savePending = (ref, phone) => { try { localStorage.setItem(KEY, JSON.stringify({ ref, phone })) } catch {} }
const clearPending = () => { try { localStorage.removeItem(KEY) } catch {} }

const first = DAYS.find((d) => !d.closed)?.key ?? DAYS[0]?.key

// stage: form -> paying -> done, or pending when the deposit has not been paid yet
const init = {
  cart: [],
  place: 'studio',
  area: '',
  address: '',
  artist: 'any',
  date: first,
  time: null,
  step: 1,
  name: '',
  phone: '',
  email: '',
  notes: '',
  allergy: false,
  look: null,
  errors: {},
  error: '',
  busy: false,
  nonce: 0,
  stage: 'form',
  booking: null,
  simulated: false,
}

export function useBooking(catalog) {
  // Guard: parent must wait for catalog before calling this hook.
  // Returning null lets Booking.jsx show its loading state instead of crashing.
  if (!catalog?.settings || !catalog?.services || !catalog?.artists) {
    return null
  }

  const st = catalog.settings
  const [s, set] = useState(init)
  const [slots, setSlots] = useState([])
  const patch = (p) => set((x) => ({ ...x, ...p }))

  const home = s.place === 'home'
  const items = s.cart.map((id) => catalog.services.find((v) => v.id === id)).filter(Boolean)
  const mins = items.reduce((a, v) => a + v.min, 0) + (home ? st.travelMins : 0)
  const travelFee = home ? st.travelFee : 0
  const total = items.reduce((a, v) => a + v.price, 0) + travelFee
  const deposit = Math.max(500, Math.round((total * st.depositRate) / 50) * 50)
  const cats = [...new Set(items.map((v) => v.cat))]
  const eligible = catalog.artists.filter((a) => cats.every((c) => a.cats.includes(c)))
  const artist = eligible.some((a) => a.id === s.artist) ? s.artist : 'any'
  const time = slots.some((x) => x.start === s.time && x.artists.length) ? s.time : null
  let step = Math.min(s.step, 3)
  if (!s.cart.length || !eligible.length) step = 1
  else if (step > 2 && time == null) step = 2

  // Open times for the chosen services, place, artist and day.
  useEffect(() => {
    if (!s.cart.length || !eligible.length) return setSlots([])
    let live = true
    api
      .availability({ date: s.date, services: s.cart.join(','), artist, place: s.place })
      .then((r) => live && setSlots(r.slots))
      .catch(() => live && setSlots([]))
    return () => {
      live = false
    }
  }, [s.cart, s.date, artist, s.place, s.nonce])

  // Come back to an unpaid booking.
  useEffect(() => {
    const p = readPending()
    if (!p) return
    api
      .getBooking(p.ref, p.phone)
      .then((r) => {
        if (r.status === 'pending') {
          set((x) => ({ ...x, stage: 'pending', booking: { ...r, phone: p.phone } }))
        } else {
          if (r.status === 'confirmed') {
            set((x) => ({ ...x, stage: 'done', booking: { ...r, phone: p.phone } }))
          }
          clearPending()
        }
      })
      .catch(() => clearPending())
  }, [])

  // While waiting for the M-Pesa PIN, check every few seconds.
  useEffect(() => {
    if (s.stage !== 'paying' || !s.booking) return
    let live = true
    let tries = 0
    const id = setInterval(async () => {
      tries++
      try {
        const r = await api.getBooking(s.booking.ref, s.booking.phone)
        if (!live) return
        const bk = { ...r, phone: s.booking.phone }
        if (r.status === 'confirmed') {
          clearPending()
          set((x) => ({ ...x, stage: 'done', booking: bk, error: '' }))
        } else if (r.paymentStatus === 'paid') {
          set((x) => ({ ...x, stage: 'pending', booking: bk, error: '' }))
        } else if (r.lastPayment?.status === 'failed') {
          set((x) => ({
            ...x,
            stage: 'pending',
            booking: bk,
            error: r.lastPayment.message || 'The payment was not completed.',
          }))
        } else if (tries >= 40) {
          set((x) => ({
            ...x,
            stage: 'pending',
            booking: bk,
            error: 'We have not received the payment yet.',
          }))
        }
      } catch {}
    }, 3000)
    return () => {
      live = false
      clearInterval(id)
    }
  }, [s.stage, s.booking?.ref])

  const validate = () => {
    const E = {}
    if (s.name.trim().length < 2) E.name = 'Enter your full name.'
    if (!/^(\+?254|0)[17]\d{8}$/.test(s.phone.replace(/[\s-]/g, ''))) {
      E.phone = 'Enter a Kenyan number such as 0712 345 678.'
    }
    if (home && s.area.trim().length < 2) E.area = 'Tell us your area so we can plan the trip.'
    if (cats.includes('lashes') && !s.allergy) E.allergy = 'Tick the box to continue.'
    return E
  }

  const fail = (e, bk) => {
    if (e.code === 'SLOT_TAKEN') {
      clearPending()
      set((x) => ({
        ...x,
        stage: 'form',
        step: 2,
        time: null,
        booking: null,
        busy: false,
        error: e.message,
        nonce: x.nonce + 1,
        ...(bk ? { cart: bk.serviceIds, place: bk.place, area: bk.area || x.area } : {}),
      }))
    } else {
      set((x) => ({
        ...x,
        busy: false,
        error: e.message,
        errors: e.fields || x.errors,
        step: e.fields ? 3 : x.step,
        ...(bk ? { stage: 'pending' } : {}),
      }))
    }
  }

  // Send the M-Pesa request for the deposit.
  const pay = async (bk) => {
    patch({ busy: true, error: '' })
    try {
      const r = await api.payBooking(bk.ref, bk.phone)
      set((x) => ({
        ...x,
        stage: 'paying',
        simulated: r.simulated,
        busy: false,
        booking: { ...bk, holdExpiresAt: r.holdExpiresAt },
      }))
    } catch (e) {
      fail(e, bk)
    }
  }

  return {
    s,
    step,
    items,
    mins,
    total,
    deposit,
    travelFee,
    home,
    cats,
    eligible,
    artist,
    time,
    slots,
    patch,
    settings: st,
    toggle: (id) =>
      set((x) => ({
        ...x,
        cart: x.cart.includes(id) ? x.cart.filter((c) => c !== id) : [...x.cart, id],
        time: null,
        stage: x.stage === 'done' ? 'form' : x.stage,
      })),
    keepCat: (c) =>
      set((x) => ({
        ...x,
        cart: x.cart.filter((id) => catalog.services.find((v) => v.id === id)?.cat === c),
        time: null,
      })),
    bookLook: (l) =>
      set((x) => ({
        ...x,
        cart: x.cart.includes(l.svc) ? x.cart : [...x.cart, l.svc],
        look: { id: l.id, name: l.name },
        artist: l.artist,
        time: null,
        step: 2,
      })),
    bookWith: (id) =>
      set((x) => ({
        ...x,
        artist: id,
        time: null,
        step: x.cart.length ? 2 : 1,
      })),
    next: () => {
      if (step === 2 && home && s.area.trim().length < 2) {
        return patch({ errors: { area: 'Tell us your area so we can plan the trip.' } })
      }
      patch({ step: Math.min(3, step + 1), errors: {}, error: '' })
    },
    back: () => patch({ step: Math.max(1, step - 1), error: '' }),
    reset: () => {
      clearPending()
      set((x) => ({ ...init, name: x.name, phone: x.phone, nonce: x.nonce + 1 }))
    },
    // payNow=true: create the pending booking and ask for the deposit. false: just save it as pending.
    submit: async (payNow = true) => {
      const E = validate()
      if (Object.keys(E).length) return patch({ errors: E })
      patch({ busy: true, error: '', errors: {} })
      try {
        const created = await api.createBooking({
          serviceIds: s.cart,
          artistId: artist,
          date: s.date,
          start: time,
          place: s.place,
          area: s.area,
          address: s.address,
          name: s.name,
          phone: s.phone,
          email: s.email,
          notes: s.notes,
          allergyAck: s.allergy,
          lookId: s.look?.id,
        })
        const bk = { ...created, phone: s.phone }
        savePending(bk.ref, s.phone)
        set((x) => ({ ...x, booking: bk }))
        if (payNow) await pay(bk)
        else set((x) => ({ ...x, stage: 'pending', busy: false }))
      } catch (e) {
        fail(e)
      }
    },
    payPending: () => pay(s.booking),
    simulate: (outcome) =>
      api.simulate(s.booking.ref, s.booking.phone, outcome).catch((e) => patch({ error: e.message })),
  }
}
