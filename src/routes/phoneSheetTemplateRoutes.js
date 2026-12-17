const router = require('express').Router()
const multer = require('multer')
const ctrl = require('../controllers/phoneSheetTemplateController')
const requireAuth = require('../middleware/requireAuth')
const requireAuthStreaming = require('../middleware/requireAuthStreaming')
const requireRole = require('../middleware/requireRole')

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!/\.(csv|xlsx?)$/i.test(file.originalname)) {
      const err = new Error('Only .csv or .xlsx/.xls files are supported.')
      err.status = 400
      return cb(err)
    }
    cb(null, true)
  },
})

// requireAuthStreaming (not requireAuth) since this is linked as a plain <a href download>, which
// can't attach an Authorization header, same reasoning as avatar/audio routes.
router.get('/', requireAuthStreaming, ctrl.download)
router.post('/', requireAuth, requireRole('admin'), upload.single('file'), ctrl.upload)
router.delete('/', requireAuth, requireRole('admin'), ctrl.remove)

module.exports = router
