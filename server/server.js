import 'dotenv/config'
import app from './app.js'
import { connectDB } from './config/db.js'

const PORT = process.env.PORT || 4000

connectDB()
  .then(() => app.listen(PORT, () => console.log(`Lumière API on http://localhost:${PORT}`)))
  .catch((err) => { console.error(err.message); process.exit(1) })