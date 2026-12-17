const { Schema, model } = require('mongoose')

// A POC's request to onboard a brand-new CareStack or Voicestack account, separate from
// Submission, there's no market/environment/PMS config here, just enough detail for whoever
// picks it up to go create the account. Fields are a union of both account types' needs rather
// than two separate schemas, accountId/accountUrl are CareStack-only, domain is Voicestack-only,
// left blank for whichever type doesn't use them (see onboardingRequestValidators for which
// fields are actually required per type).
const onboardingRequestSchema = new Schema(
  {
    type: { type: String, enum: ['carestack', 'voicestack'], required: true },

    // CareStack-only
    accountId: { type: String, default: '' },
    accountUrl: { type: String, default: '' },

    // Shared
    accountName: { type: String, default: '' },

    // Voicestack-only
    domain: { type: String, default: '' },

    // Optional for both types
    locationName: { type: String, default: '' },
    timezone: { type: String, default: '' },

    // Who raised it, same owner/display-name split as Submission's owner/poc. Indexed since every
    // POC's list view filters on exactly this field (see onboardingRequestController's list).
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    poc: { type: String, default: '' },

    status: { type: String, enum: ['Not Started', 'In Progress', 'On Hold', 'Completed'], default: 'Not Started' },
    // Set when moved to On Hold, so resuming can go back to whichever stage it was actually in,
    // same pattern as Submission.statusBeforeHold.
    statusBeforeHold: { type: String, default: '' },
    // Name of whoever's onboarding this, empty until someone takes it over. Same ownership rule
    // as everywhere else in the app: only this person (or an admin) may drag/reassign/complete it.
    assignedTo: { type: String, default: '' },

    // Same flag/meaning as Submission.isTestData: set when the owner created this while in Beta
    // mode, shown only in the app's Beta section and bulk-purgeable on its own (closes the gap
    // noted in testDataController.purge, this model previously had no way to be told apart).
    isTestData: { type: Boolean, default: false, index: true },
  },
  { timestamps: true },
)

module.exports = model('OnboardingRequest', onboardingRequestSchema)
