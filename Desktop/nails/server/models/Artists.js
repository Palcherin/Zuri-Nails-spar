import mongoose from 'mongoose'
import { jsonOptions } from '../utils/jsonOptions.js'

const schema = new mongoose.Schema(
  { _id: String, name: { type: String, required: true }, role: String, cats: [String], bio: String, order: Number },
  { toJSON: jsonOptions }
)

export default mongoose.model('Artist', schema)