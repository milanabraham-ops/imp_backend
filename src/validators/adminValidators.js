const { z } = require('zod')

const ROLES = ['poc', 'specialist', 'admin']

const createUserSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(200),
  email: z.string().trim().min(1, 'Email is required').email('Invalid email address'),
  role: z.enum(ROLES).optional(),
  chatUserId: z.string().trim().optional(),
})

const updateRoleSchema = z.object({
  role: z.enum(ROLES, { message: `Role must be one of: ${ROLES.join(', ')}` }),
})

const updateChatUserIdSchema = z.object({
  chatUserId: z.string().trim().optional().default(''),
})

const updateSettingsSchema = z.object({
  gchatQaWebhookUrl: z.string().trim().optional(),
  gchatPocWebhookUrl: z.string().trim().optional(),
  googleDriveFolderId: z.string().trim().optional(),
  auditLogRetentionDays: z.coerce.number().int().min(1).max(3650).optional(),
  googleDriveBetaFolderId: z.string().trim().optional(),
  googleSheetsBetaSpreadsheetId: z.string().trim().optional(),
  gchatBetaWebhookUrl: z.string().trim().optional(),
})

module.exports = { createUserSchema, updateRoleSchema, updateChatUserIdSchema, updateSettingsSchema }
