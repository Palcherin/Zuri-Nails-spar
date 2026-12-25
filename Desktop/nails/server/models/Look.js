import mongoose from 'mongoose'
import { jsonOptions } from '../utils/jsonOptions.js'

const schema = new mongoose.Schema(
  {
    _id: String,
    kind: { type: String, enum: ['nails', 'lashes', 'makeup'], required: true },
    name: { type: String, required: true },
    shape: String,
    finish: String,
    style: String,
    colors: [String],
    occ: String,
    svc: { type: String, required: true },
    artist: { type: String, required: true },
    order: Number,
  },
  { toJSON: jsonOptions }
)

export default mongoose.model('Look', schema)