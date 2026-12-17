const mongoose = require('mongoose')
const logger = require('../utils/logger')

// Atlas occasionally bounces a handshake on first connect (seen as "bad auth" even with a correct
// password) with no retry of its own underneath, so one transient hiccup used to crash the whole
// process on boot. Retry with backoff instead of failing the deploy outright.
const MAX_ATTEMPTS = 5
const BASE_DELAY_MS = 2000

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

module.exports = async function connectDB() {
  const uri = process.env.MONGO_URI || 'mongodb://localhost:27017/voicestack'

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    try {
      await mongoose.connect(uri)
      logger.info('MongoDB connected')
      return
    } catch (err) {
      if (attempt === MAX_ATTEMPTS) throw err
      const retryInMs = BASE_DELAY_MS * 2 ** (attempt - 1)
      logger.error({ err, attempt, maxAttempts: MAX_ATTEMPTS, retryInMs }, 'MongoDB connection attempt failed, retrying')
      await delay(retryInMs)
    }
  }
}
