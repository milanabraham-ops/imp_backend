const { z } = require('zod')

// url is deliberately optional here too, see pmsDocController.upsert, a PMS can be registered by
// name alone before its guide doc is written.
const upsertPmsDocSchema = z.object({
  name: z.string().trim().min(1, 'PMS name is required'),
  url: z.string().trim().optional().default(''),
})

const removePmsDocSchema = z.object({
  name: z.string().trim().min(1, 'PMS name is required'),
})

module.exports = { upsertPmsDocSchema, removePmsDocSchema }
