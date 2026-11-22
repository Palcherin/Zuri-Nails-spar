export const isDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || '')

// Returns 2547XXXXXXXX / 2541XXXXXXXX or null.
export function normalisePhone(p) {
  const d = String(p || '').replace(/[\s-]/g, '')
  return /^(\+?254|0)[17]\d{8}$/.test(d) ? '254' + d.replace(/^(\+?254|0)/, '') : null
}