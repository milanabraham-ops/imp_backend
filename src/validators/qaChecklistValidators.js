const { z } = require('zod')

// Same shape for personal items and base items alike (add and remove both key off this one
// string), see qaChecklistController, which does its own trim/presence check regardless.
const itemSchema = z.object({
  item: z.string().trim().min(1, 'Item name is required'),
})

module.exports = { itemSchema }
