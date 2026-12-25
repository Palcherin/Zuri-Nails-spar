export const notFound = (req, res) => res.status(404).json({ error: `Not found: ${req.method} ${req.originalUrl}` })

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  if (err.status) {
    return res.status(err.status).json({ error: err.message, ...(err.fields && { fields: err.fields }), ...(err.code && { code: err.code }) })
  }
  console.error(err)
  res.status(500).json({ error: 'Something went wrong on the server.' })
}