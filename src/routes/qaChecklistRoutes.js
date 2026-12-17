const router = require('express').Router()
const ctrl = require('../controllers/qaChecklistController')
const requireAuth = require('../middleware/requireAuth')
const requireRole = require('../middleware/requireRole')
const { validateBody } = require('../middleware/validate')
const { itemSchema } = require('../validators/qaChecklistValidators')

router.get('/', requireAuth, ctrl.get)
router.post('/', requireAuth, requireRole('specialist', 'admin'), validateBody(itemSchema), ctrl.addItem)
router.delete('/', requireAuth, requireRole('specialist', 'admin'), validateBody(itemSchema), ctrl.removeItem)
router.post('/base-items', requireAuth, requireRole('admin'), validateBody(itemSchema), ctrl.addBaseItem)
router.delete('/base-items', requireAuth, requireRole('admin'), validateBody(itemSchema), ctrl.removeBaseItem)

module.exports = router
