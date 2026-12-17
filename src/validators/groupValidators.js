const { z } = require('zod')

// expectedLocationCount is left loose here on purpose. groupController's own
// parseExpectedLocationCount already accepts a string, number, null (explicitly cleared), or
// undefined (left untouched) and produces its own specific error message for anything invalid;
// duplicating that range/type check here would just risk the two disagreeing.
const expectedLocationCount = z.union([z.string(), z.number(), z.null()]).optional()

const createGroupSchema = z.object({
  clientName: z.string().trim().min(1, 'Client name is required'),
  expectedLocationCount,
})

const updateGroupSchema = z.object({
  clientName: z.string().trim().optional(),
  expectedLocationCount,
})

module.exports = { createGroupSchema, updateGroupSchema }
