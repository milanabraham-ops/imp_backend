const { Schema, model } = require('mongoose')

// Singleton document, exactly one row, holding the Google Chat webhook config that used to
// live in .env. Admin-managed via /api/admin/settings so swapping a webhook never needs a code
// deploy or server restart.
const settingsSchema = new Schema(
  {
    gchatQaWebhookUrl: { type: String, default: '' },
    gchatPocWebhookUrl: { type: String, default: '' },
    // One shared space for every Beta-tagged notification, regardless of whether it'd normally be
    // specialist- or POC-facing, Beta is for testing the app works, not for testing which of two
    // real teams' spaces a message lands in, so there's no separate beta-specialist/beta-poc split.
    gchatBetaWebhookUrl: { type: String, default: '' },
    // The Google Drive folder (Shared Drive id) audio/avatar uploads go into. Used to live in
    // GOOGLE_DRIVE_FOLDER_ID, moved here since an admin swapping drives shouldn't need a deploy.
    // Blank by default (Drive uploads are simply skipped, falling back to GridFS, until an admin
    // sets a real one via Settings), a real folder id belongs in this deployment's own Settings
    // document, not as a literal baked into the schema and checked into source control.
    googleDriveFolderId: { type: String, default: '' },

    // Beta's own Drive folder and Sheet, kept entirely separate from the two above so beta-tagged
    // data (see Submission.isTestData) never lands in the real client Drive folder or the real
    // backup Sheet. Unlike the production Sheet id (still GOOGLE_SHEETS_SPREADSHEET_ID, an env
    // var), the Beta one lives here instead. Beta is meant to be reconfigurable without a
    // redeploy, same reasoning that moved the production Drive folder id here originally.
    googleDriveBetaFolderId: { type: String, default: '' },
    googleSheetsBetaSpreadsheetId: { type: String, default: '' },

    // How many days an audit-log entry (see models/AuditLog.js) is kept before it's pruned.
    // Admin-adjustable since teams differ on how much detailed history they want to keep around,
    // the key facts (who submitted/reviewed it, its status, who last touched it) live permanently
    // on the Submission itself regardless, so shortening this only trims the detailed trail, never
    // that summary.
    auditLogRetentionDays: { type: Number, default: 30 },

    // The downloadable Devices/Agents/Call Flow workbook offered on the wizard's first page (see
    // PhoneSheetUploadButton). Admin-replaceable here so the template can evolve without a
    // frontend redeploy; stored in GridFS (see phoneSheetTemplateController), this field just
    // points at it. Blank/null means no custom template has been uploaded yet, the frontend falls
    // back to its own bundled default file in that case.
    phoneSheetTemplateFileId: { type: Schema.Types.ObjectId, default: null },
    phoneSheetTemplateFilename: { type: String, default: '' },
  },
  { timestamps: true },
)

// Atomic upsert rather than findOne-then-create: two requests racing to initialize this on a
// fresh deploy (both seeing no doc yet) would otherwise each create their own singleton, leaving
// two Settings documents with later reads/writes landing on whichever one findOne() happens to
// return first.
async function getSettings() {
  return this.findOneAndUpdate({}, { $setOnInsert: {} }, { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true })
}

settingsSchema.statics.getSettings = getSettings

module.exports = model('Settings', settingsSchema)
