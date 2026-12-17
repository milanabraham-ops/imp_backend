const Settings = require('../models/Settings')
const { clearFolderCache } = require('../services/driveUpload')

// The backup Sheet's id lives in an env var (GOOGLE_SHEETS_SPREADSHEET_ID, same one sheetSync.js
// already reads), not the Settings doc. It's a deployment-level value, not something an admin
// edits through this page, just surfaced read-only so Settings can link straight to it.
function googleSheetsUrl() {
  const id = (process.env.GOOGLE_SHEETS_SPREADSHEET_ID || '').trim()
  return id ? `https://docs.google.com/spreadsheets/d/${id}/edit` : ''
}

// Unlike the production Sheet id above, the Beta one IS admin-editable here (no env var/redeploy
// needed). Beta is a per-deployment convenience, not something that needs the same ceremony.
function googleSheetsBetaUrl(doc) {
  const id = (doc.googleSheetsBetaSpreadsheetId || '').trim()
  return id ? `https://docs.google.com/spreadsheets/d/${id}/edit` : ''
}

function toPublicSettings(doc) {
  return {
    gchatQaWebhookUrl: doc.gchatQaWebhookUrl || '',
    gchatPocWebhookUrl: doc.gchatPocWebhookUrl || '',
    gchatBetaWebhookUrl: doc.gchatBetaWebhookUrl || '',
    googleDriveFolderId: doc.googleDriveFolderId || '',
    auditLogRetentionDays: doc.auditLogRetentionDays ?? 30,
    googleSheetsUrl: googleSheetsUrl(),
    googleDriveBetaFolderId: doc.googleDriveBetaFolderId || '',
    googleSheetsBetaSpreadsheetId: doc.googleSheetsBetaSpreadsheetId || '',
    googleSheetsBetaUrl: googleSheetsBetaUrl(doc),
    phoneSheetTemplateFilename: doc.phoneSheetTemplateFilename || '',
    hasCustomPhoneSheetTemplate: Boolean(doc.phoneSheetTemplateFileId),
  }
}

exports.get = async (req, res, next) => {
  try {
    const doc = await Settings.getSettings()
    res.json(toPublicSettings(doc))
  } catch (err) {
    next(err)
  }
}

exports.update = async (req, res, next) => {
  try {
    const doc = await Settings.getSettings()
    const {
      gchatQaWebhookUrl,
      gchatPocWebhookUrl,
      gchatBetaWebhookUrl,
      googleDriveFolderId,
      auditLogRetentionDays,
      googleDriveBetaFolderId,
      googleSheetsBetaSpreadsheetId,
    } = req.body

    if (gchatQaWebhookUrl !== undefined) doc.gchatQaWebhookUrl = gchatQaWebhookUrl.trim()
    if (gchatPocWebhookUrl !== undefined) doc.gchatPocWebhookUrl = gchatPocWebhookUrl.trim()
    if (gchatBetaWebhookUrl !== undefined) doc.gchatBetaWebhookUrl = gchatBetaWebhookUrl.trim()
    if (googleDriveFolderId !== undefined) doc.googleDriveFolderId = googleDriveFolderId.trim()
    if (googleDriveBetaFolderId !== undefined) doc.googleDriveBetaFolderId = googleDriveBetaFolderId.trim()
    if (googleSheetsBetaSpreadsheetId !== undefined) doc.googleSheetsBetaSpreadsheetId = googleSheetsBetaSpreadsheetId.trim()

    if (auditLogRetentionDays !== undefined) {
      const days = Number(auditLogRetentionDays)
      if (!Number.isInteger(days) || days < 1 || days > 3650) {
        return res.status(400).json({ error: 'Retention must be a whole number of days between 1 and 3650' })
      }
      doc.auditLogRetentionDays = days
    }

    await doc.save()

    // The client/location -> Drive folder id cache is only valid for whichever root drive it
    // was resolved against. If the id just changed, every cached mapping now points at folders
    // that may not even exist under the new drive. Clearing it forces fresh lookups (and
    // fresh folder creation if needed) under the new root from the next upload on.
    if (googleDriveFolderId !== undefined || googleDriveBetaFolderId !== undefined) clearFolderCache()

    res.json(toPublicSettings(doc))
  } catch (err) {
    if (err.name === 'ValidationError') return res.status(400).json({ error: err.message })
    next(err)
  }
}
