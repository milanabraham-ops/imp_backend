const { z } = require('zod')

// Required fields differ by account type (see OnboardingRequestForm.jsx, which marks exactly
// these with *), enforced here too rather than trusting the frontend's own required-field check.
// `message` is the POC-edited "Can we Onboard a ___ account?" Chat message (see
// onboardingRequestController.create), optional here since it's only ever missing if something
// calls this endpoint directly rather than through the form's compose step.
const createOnboardingRequestSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('carestack'),
    accountId: z.string().trim().min(1, 'Account ID is required'),
    accountName: z.string().trim().min(1, 'Account name is required'),
    accountUrl: z.string().trim().min(1, 'Account URL is required'),
    locationName: z.string().trim().optional().default(''),
    timezone: z.string().trim().optional().default(''),
    message: z.string().trim().optional().default(''),
  }),
  z.object({
    type: z.literal('voicestack'),
    accountName: z.string().trim().min(1, 'Account name is required'),
    domain: z.string().trim().min(1, 'Domain is required'),
    locationName: z.string().trim().optional().default(''),
    timezone: z.string().trim().optional().default(''),
    message: z.string().trim().optional().default(''),
  }),
])

const updateOnboardingRequestSchema = z
  .object({
    status: z.enum(['Not Started', 'In Progress', 'On Hold', 'Completed']).optional(),
    statusBeforeHold: z.string().trim().optional(),
    assignedTo: z.string().trim().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, { message: 'No changes provided' })

module.exports = { createOnboardingRequestSchema, updateOnboardingRequestSchema }
