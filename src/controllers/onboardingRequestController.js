const OnboardingRequest = require('../models/OnboardingRequest')
const { logAction } = require('../utils/auditLog')
const { postToPocGroup } = require('../services/chatService')

function isMineName(fieldValue, name) {
  return (fieldValue || '').trim().toLowerCase() === (name || '').trim().toLowerCase()
}

function buildUpdateSummary(before, after) {
  const parts = []
  if (before.assignedTo !== after.assignedTo) {
    parts.push(after.assignedTo ? `Assigned to ${after.assignedTo}` : 'Released (unassigned)')
  }
  if (before.status !== after.status) {
    parts.push(`Status changed to ${after.status}`)
  }
  return parts.join('; ') || 'Updated'
}

// A POC raising a request for a brand-new account to be onboarded, picked up and worked by
// specialist/admin via the Onboarding Pipeline board (see onboardingRequestRoutes for who can
// hit which endpoint).
exports.create = async (req, res, next) => {
  try {
    const { message, ...fields } = req.body
    const request = await OnboardingRequest.create({
      ...fields,
      owner: req.user._id,
      poc: req.user.name,
      isTestData: Boolean(req.user.isTestAccount || req.user.betaMode),
    })
    res.status(201).json(request)

    logAction({
      actor: req.user,
      action: 'onboarding_request.create',
      targetType: 'OnboardingRequest',
      targetId: request._id,
      targetLabel: request.accountName || 'Untitled account',
      summary: `Raised a ${request.type === 'carestack' ? 'CareStack' : 'Voicestack'} onboarding request for ${request.accountName || 'Untitled account'}`,
    })

    // Same POC-space webhook every other POC-facing Chat message uses (see chatService.js), a
    // question, not an announcement, since staff there need to actually say yes before this gets
    // worked, and the POC already edited this to say whatever they want.
    if (message) {
      postToPocGroup(message, request.isTestData, request._id).catch((err) =>
        req.log.error({ err, requestId: request._id }, 'Failed to post onboarding request to Chat'),
      )
    }
  } catch (err) {
    if (err.name === 'ValidationError') return res.status(400).json({ error: err.message })
    next(err)
  }
}

// A POC only ever sees their own requests here, same scoping as /submissions; specialist/admin
// see every request, they're the ones working the board.
// ?scope=beta shows only Beta-tagged requests (the app's Beta section); anything else (including
// no scope at all) shows only real ones, the two are never mixed in the same list.
exports.list = async (req, res, next) => {
  try {
    const scopeFilter = req.query.scope === 'beta' ? { isTestData: true } : { isTestData: { $ne: true } }
    const filter = req.user.role === 'poc' ? { owner: req.user._id, ...scopeFilter } : scopeFilter
    const requests = await OnboardingRequest.find(filter).sort({ createdAt: -1 })
    res.json(requests)
  } catch (err) {
    next(err)
  }
}

// Take-over, release, reassign, and the drag-drop stage change all come through here as partial
// updates, same shape as submissionController's generic PATCH, just a much smaller field set.
// Only ever reachable by specialist/admin (see onboardingRequestRoutes); a POC never calls this.
exports.update = async (req, res, next) => {
  try {
    const request = await OnboardingRequest.findById(req.params.id)
    if (!request) return res.status(404).json({ error: 'Onboarding request not found' })

    const updates = { ...req.body }
    const isCurrentOwner = isMineName(request.assignedTo, req.user.name)

    if (req.user.role !== 'admin') {
      // Taking over an unassigned task is always allowed. Anything else, changing status,
      // reassigning to someone else, or releasing it, requires already being the one it's
      // currently assigned to.
      const isTakeOver = !request.assignedTo && updates.assignedTo === req.user.name && Object.keys(updates).length === 1
      if (!isTakeOver && !isCurrentOwner) {
        return res.status(403).json({ error: 'Only the person currently onboarding this (or an admin) can make this change' })
      }
    }

    // Same resume-to-whatever-it-was-before rule as Submission.statusBeforeHold.
    if (updates.status === 'On Hold' && request.status !== 'On Hold') {
      updates.statusBeforeHold = request.status
    }

    const before = { status: request.status, assignedTo: request.assignedTo }
    Object.assign(request, updates)
    await request.save()
    res.json(request)

    logAction({
      actor: req.user,
      action: 'onboarding_request.update',
      targetType: 'OnboardingRequest',
      targetId: request._id,
      targetLabel: request.accountName || 'Untitled account',
      summary: buildUpdateSummary(before, request),
    })

    // System-generated, same thread as the POC's own original request message (see exports.create,
    // threadKey = request._id), so the whole lifecycle of one request reads as a single
    // conversation. Only fires on the actual transition into Completed, not a re-save that happens
    // to already be Completed (e.g. an unrelated field edit).
    if (before.status !== 'Completed' && request.status === 'Completed') {
      request
        .populate('owner', 'chatUserId')
        .then((populated) => {
          const chatUserId = populated.owner?.chatUserId
          const mention = chatUserId ? `<users/${chatUserId}>` : '<users/all>'
          const label = request.accountName || 'Untitled account'
          return postToPocGroup(`${mention} *${label}* onboarding is complete.`, request.isTestData, request._id)
        })
        .catch((err) => req.log.error({ err, requestId: request._id }, 'Failed to post onboarding completion to Chat'))
    }
  } catch (err) {
    if (err.name === 'CastError') return res.status(400).json({ error: 'Invalid request id' })
    next(err)
  }
}
