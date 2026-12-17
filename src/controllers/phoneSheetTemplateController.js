const path = require('path')
const fs = require('fs')
const Settings = require('../models/Settings')
const { getBucket } = require('../config/gridfs')
const { sanitizeFilename } = require('../utils/safeFilename')

const DEFAULT_TEMPLATE_PATH = path.join(__dirname, '..', 'assets', 'phone-sheet-template-default.xlsx')
const DEFAULT_TEMPLATE_FILENAME = 'phone-info-sheet-template.xlsx'
const XLSX_CONTENT_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

function sendDefaultTemplate(res, next) {
  res.set('Content-Type', XLSX_CONTENT_TYPE)
  res.set('Content-Disposition', `attachment; filename="${DEFAULT_TEMPLATE_FILENAME}"`)
  fs.createReadStream(DEFAULT_TEMPLATE_PATH)
    .on('error', next)
    .pipe(res)
}

// Any authenticated user (not just admin) can download this, same as the static file it replaces,
// the wizard's first page offers it to whoever's filling out the form. Falls back to the bundled
// default (shipped alongside the backend, see DEFAULT_TEMPLATE_PATH) whenever no admin-uploaded
// template exists yet, or the one on record has gone missing, so this route always has something
// to hand back and the frontend never needs its own copy or its own "does a custom one exist" check.
exports.download = async (req, res, next) => {
  try {
    const settings = await Settings.getSettings()
    if (!settings.phoneSheetTemplateFileId) return sendDefaultTemplate(res, next)

    const bucket = getBucket()
    const _id = settings.phoneSheetTemplateFileId
    const files = await bucket.find({ _id }).toArray()
    if (!files.length) return sendDefaultTemplate(res, next)

    const file = files[0]
    const filename = sanitizeFilename(settings.phoneSheetTemplateFilename || file.filename)
    res.set('Content-Type', file.contentType || XLSX_CONTENT_TYPE)
    res.set('Content-Disposition', `attachment; filename="${filename}"`)
    res.set('Content-Length', file.length)

    bucket.openDownloadStream(_id).on('error', next).pipe(res)
  } catch (err) {
    next(err)
  }
}

// Replaces whatever template was previously uploaded (if any), old file is removed from GridFS
// first so a repeated swap never leaves orphaned blobs behind.
exports.upload = async (req, res, next) => {
  if (!req.file) return res.status(400).json({ error: 'No file provided' })

  try {
    const settings = await Settings.getSettings()
    const bucket = getBucket()

    if (settings.phoneSheetTemplateFileId) {
      await bucket.delete(settings.phoneSheetTemplateFileId).catch(() => {})
    }

    const filename = sanitizeFilename(req.file.originalname)
    const uploadStream = bucket.openUploadStream(filename, { contentType: req.file.mimetype })

    uploadStream.on('error', next)
    uploadStream.on('finish', async () => {
      settings.phoneSheetTemplateFileId = uploadStream.id
      settings.phoneSheetTemplateFilename = filename
      await settings.save()
      res.status(201).json({ filename })
    })

    uploadStream.end(req.file.buffer)
  } catch (err) {
    next(err)
  }
}

// Reverts to the frontend's bundled default template.
exports.remove = async (req, res, next) => {
  try {
    const settings = await Settings.getSettings()
    if (settings.phoneSheetTemplateFileId) {
      await getBucket().delete(settings.phoneSheetTemplateFileId).catch(() => {})
      settings.phoneSheetTemplateFileId = null
      settings.phoneSheetTemplateFilename = ''
      await settings.save()
    }
    res.status(204).end()
  } catch (err) {
    next(err)
  }
}
