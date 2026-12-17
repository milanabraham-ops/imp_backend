const router = require('express').Router()
const ctrl = require('../controllers/onboardingRequestController')
const requireAuth = require('../middleware/requireAuth')
const requireRole = require('../middleware/requireRole')
const { validateBody } = require('../middleware/validate')
const { createOnboardingRequestSchema, updateOnboardingRequestSchema } = require('../validators/onboardingRequestValidators')

router.get('/', requireAuth, ctrl.list)
router.post('/', requireAuth, requireRole('poc', 'admin'), validateBody(createOnboardingRequestSchema), ctrl.create)
router.patch('/:id', requireAuth, requireRole('specialist', 'admin'), validateBody(updateOnboardingRequestSchema), ctrl.update)

module.exports = router
