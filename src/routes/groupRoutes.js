const router = require('express').Router()
const ctrl = require('../controllers/groupController')
const requireAuth = require('../middleware/requireAuth')
const { validateBody } = require('../middleware/validate')
const { createGroupSchema, updateGroupSchema } = require('../validators/groupValidators')

router.use(requireAuth)

router.post('/', validateBody(createGroupSchema), ctrl.create)
router.get('/', ctrl.list)
router.get('/:id', ctrl.getById)
router.patch('/:id', validateBody(updateGroupSchema), ctrl.update)
router.delete('/:id', ctrl.remove)

module.exports = router
