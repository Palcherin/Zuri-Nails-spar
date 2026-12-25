// Shared toJSON options: expose _id as id and hide internal fields.
export const jsonOptions = {
  transform: (_doc, ret) => {
    ret.id = ret._id
    delete ret._id
    delete ret.__v
    delete ret.order
    return ret
  },
}