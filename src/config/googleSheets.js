const { google } = require('googleapis')
const { buildGoogleAuth } = require('./googleAuth')

let cachedClient = null
// Keyed by spreadsheetId. Production and Beta are two different spreadsheets (see
// Settings.googleSheetsBetaSpreadsheetId), each needs its own cached sheetId/title/columnCount,
// a single shared cache would otherwise serve one spreadsheet's metadata for the other.
const sheetMetaCache = new Map()

// spreadsheetId is passed in rather than always reading GOOGLE_SHEETS_SPREADSHEET_ID directly.
// sheetSync.js resolves which one (production env var, or Settings' Beta id) per-call, based on
// whether the submission/group being synced is Beta-tagged.
function isConfigured(spreadsheetId) {
  return Boolean(process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL && process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY && spreadsheetId)
}

function getClient() {
  if (cachedClient) return cachedClient
  if (!process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL || !process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY) return null

  const auth = buildGoogleAuth(['https://www.googleapis.com/auth/spreadsheets'])
  cachedClient = google.sheets({ version: 'v4', auth })
  return cachedClient
}

async function getSheetMeta(sheets, spreadsheetId) {
  if (sheetMetaCache.has(spreadsheetId)) return sheetMetaCache.get(spreadsheetId)
  const meta = await sheets.spreadsheets.get({ spreadsheetId })
  const first = meta.data.sheets[0].properties
  const result = { sheetId: first.sheetId, title: first.title, columnCount: first.gridProperties?.columnCount || 26 }
  sheetMetaCache.set(spreadsheetId, result)
  return result
}

module.exports = { getClient, getSheetMeta, isConfigured }
