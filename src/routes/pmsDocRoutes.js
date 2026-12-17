const router = require('express').Router()
const ctrl = require('../controllers/pmsDocController')
const requireAuth = require('../middleware/requireAuth')
const requireRole = require('../middleware/requireRole')
const { validateBody } = require('../middleware/validate')
const { upsertPmsDocSchema, removePmsDocSchema } = require('../validators/pmsDocValidators')

router.get('/', requireAuth, ctrl.get)
router.post('/', requireAuth, requireRole('admin'), validateBody(upsertPmsDocSchema), ctrl.upsert)
router.delete('/', requireAuth, requireRole('admin'), validateBody(removePmsDocSchema), ctrl.remove)

module.exports = router
