async function req(url, { headers, ...opt } = {}) {
  const res = await fetch('/api' + url, { headers: { 'Content-Type': 'application/json', ...headers }, ...opt })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw Object.assign(new Error(data.error || 'Something went wrong.'), { status: res.status, fields: data.fields, code: data.code })
  return data
}

const post = (url, body) => req(url, { method: 'POST', body: JSON.stringify(body) })

export const api = {
  catalog: () => req('/catalog'),
  availability: (q) => req('/availability?' + new URLSearchParams(q)),
  createBooking: (body) => post('/bookings', body),
  getBooking: (ref, phone) => req(`/bookings/${encodeURIComponent(ref)}?phone=${encodeURIComponent(phone)}`),
  payBooking: (ref, phone) => post(`/bookings/${encodeURIComponent(ref)}/pay`, { phone }),
  simulate: (ref, phone, outcome) => post('/payments/simulate', { ref, phone, outcome }),
  bookings: (date, key) => req('/bookings?date=' + date, { headers: { 'x-admin-key': key } }),
}