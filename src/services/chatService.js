// Google Chat incoming webhooks, simplest integration for a one-way notification (no OAuth,
// no published/installed Chat app, just a POST to a per-space URL). Two spaces total: the
// QA/specialist team's internal space, and the implementation POC's space. URLs are
// admin-managed (Settings), not env vars, so swapping a space needs no deploy/restart.
//
// Every message except the initial "new request" bot ping is user-composed (the specialist/QA/
// POC edits it before it sends), so this file is mostly two generic "post this text" senders
// rather than one function per event.
const Settings = require('../models/Settings')
const { withRetry } = require('../utils/retry')

function submissionLabel(submission) {
  return `${submission.clientName || 'Untitled'} (${submission.locationName || 'Untitled location'})`
}

// Retried (3 attempts, exponential backoff) rather than single-shot. A momentary network blip or
// a transient 5xx from Chat used to just silently drop the notification. No persisted "last sync
// failed" state here (unlike Sheets, see sheetSync.js), these are one-off notification pings, not
// the system of record the implementation team relies on, so there's nothing meaningful to show a
// "retry" button for after the fact; the underlying event (handoff, handover, etc.) already
// happened and is reflected elsewhere regardless of whether the Chat ping made it.
// threadKey (any stable string, we use the submission/request's own _id) groups every message
// sharing it into one Chat thread instead of each landing as its own top-level message, Chat
// creates the thread on the first message and replies into it on every later one with the same
// key, no need to track Google's own message/thread ids ourselves. Omit it for a standalone
// message (unchanged behavior).
async function postToWebhook(webhookUrl, text, threadKey) {
  if (!webhookUrl) return
  const url = threadKey ? `${webhookUrl}&messageReplyOption=REPLY_MESSAGE_FALLBACK_TO_NEW_THREAD` : webhookUrl
  const body = threadKey ? { text, thread: { threadKey: String(threadKey) } } : { text }
  await withRetry(
    async () => {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=UTF-8' },
        body: JSON.stringify(body),
      })
      if (!res.ok) throw new Error(`Google Chat webhook responded ${res.status}`)
    },
    { label: 'Google Chat webhook post' },
  )
}

// New request just came in, the one fixed, system-generated message (everything else in this
// file is user-composed). @all-pinged since nobody's picked it up yet and any specialist could
// be the one to take it.
async function notifyNewRequest(submission) {
  const settings = await Settings.getSettings()
  const label = submissionLabel(submission)
  const webhook = submission.isTestData ? settings.gchatBetaWebhookUrl : settings.gchatQaWebhookUrl
  await postToWebhook(
    webhook,
    `<users/all> New implementation request submitted by *${submission.poc || 'a POC'}* for *${label}*.`,
    submission._id,
  )
}

// Every QA/specialist-team message from here on (handoff notes, QA result, recheck-fixed) is
// composed by whoever triggers it, this just posts it as-is. isTestData routes it to the one
// shared Beta space instead (see Settings.gchatBetaWebhookUrl's comment) so a Beta-tagged
// submission/request never pings the real team spaces. threadKey (optional) groups it with
// every other message about the same submission/request, see postToWebhook.
async function postToQaGroup(message, isTestData = false, threadKey) {
  const settings = await Settings.getSettings()
  await postToWebhook(isTestData ? settings.gchatBetaWebhookUrl : settings.gchatQaWebhookUrl, message, threadKey)
}

// Every POC-facing message (the new-request confirmation, the final handover) is composed by
// the POC/specialist/QA member sending it, this just posts it as-is. Same isTestData routing and
// optional threadKey as postToQaGroup above.
async function postToPocGroup(message, isTestData = false, threadKey) {
  const settings = await Settings.getSettings()
  await postToWebhook(isTestData ? settings.gchatBetaWebhookUrl : settings.gchatPocWebhookUrl, message, threadKey)
}

module.exports = { notifyNewRequest, postToQaGroup, postToPocGroup }
