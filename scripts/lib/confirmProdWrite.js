// Voicestack has exactly one MongoDB Atlas cluster, there's no separate test database to fall
// back to, so this isn't a "refuse if it's prod" guard (everything is prod). It's a "you can't
// run this by accident" guard: any ad hoc, mutating one-off script (a role migration, a bulk
// fix) should require the person running it to explicitly confirm, after being shown exactly
// which cluster it's about to write to, rather than relying on them to eyeball MONGO_URI first.
//
// Usage, at the top of a one-off script, before any write:
//   const { requireProdWriteConfirmation } = require('./lib/confirmProdWrite')
//   requireProdWriteConfirmation(process.env.MONGO_URI)
//
// Then run it with CONFIRM_PROD_WRITE=yes once you've checked the printed host is the one you mean.
function hostFromUri(uri) {
  try {
    const afterScheme = uri.split('://')[1] || ''
    const afterAuth = afterScheme.includes('@') ? afterScheme.split('@')[1] : afterScheme
    return afterAuth.split('/')[0].split('?')[0] || '(empty host)'
  } catch {
    return '(unparseable MONGO_URI)'
  }
}

function requireProdWriteConfirmation(uri) {
  if (process.env.CONFIRM_PROD_WRITE === 'yes') return

  const host = hostFromUri(uri || '')
  console.error('')
  console.error(`This script will write to: ${host}`)
  console.error('That is the live production database, there is no separate test database to fall back to.')
  console.error('Re-run with CONFIRM_PROD_WRITE=yes once you have checked that host is the one you mean:')
  console.error('')
  console.error('  CONFIRM_PROD_WRITE=yes MONGO_URI="..." node scripts/yourScript.js')
  console.error('')
  process.exit(1)
}

module.exports = { requireProdWriteConfirmation, hostFromUri }
