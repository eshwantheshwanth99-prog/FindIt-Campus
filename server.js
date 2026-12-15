// FindIt • Start here. Each app.get() handles a URL that the browser can open.
const express = require('express')
const path = require('node:path')
const { getOptions } = require('./database')
const cookieParser = require('cookie-parser')
const accounts = require('./accounts')
const { router, requireLogin } = require('./auth')
const app = express()

app.disable('x-powered-by')
app.use((req, res, next) => {
  res.set('Cache-Control', 'no-store')
  res.set('Content-Security-Policy', "default-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
  next()
})
app.use(express.static(path.join(__dirname, 'public')))
app.use(express.json({ limit: '8kb' }))
app.use(cookieParser())
app.use('/api/auth', router)

app.get('/api/health', async (req, res) => {
  req.stage = 'ACCOUNT_READ'
  await accounts.ready()
  res.json({ status: 'ok', project: 'FindIt', accounts: accounts.mode })
})

app.get('/api/options', requireLogin, (req, res) => {
  res.json(getOptions())
})

app.get('/api/locations', requireLogin, (req, res) => {
  res.json(getOptions().locations)
})

app.use('/api/dashboard', requireLogin, require('./dashboard'))
app.use('/api/reports', requireLogin, require('./reports'))
app.use('/api/admin', requireLogin, require('./desk').admin)
app.get('/api/claims', requireLogin, require('./desk').mine)

app.use((req, res) => {
  res.status(404).json({ error: 'Route not found.' })
})
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error)
  if (error.photoMessage) return res.status(415).json({error:error.photoMessage})
  if (error.status === 400) return res.status(400).json({ error: 'Invalid JSON.' })
  if (error.status === 413) return res.status(413).json({ error: 'Request too large.' })
  const code = req.stage || 'SERVER'
  const advice = accounts.mode === 'MongoDB'
    ? 'Check MongoDB or restart with npm run local for a separate SQLite demo.'
    : 'Extract the whole project to a writable folder in Documents, then restart.'
  const messages = {
    PASSWORD_HASH: 'Cannot prepare the password. Check Node.js 24 and restart the server.',
    PASSWORD_CHECK: 'Cannot verify the saved password. Check the account store.',
    REPORT_READ: 'Could not load reports. Check the database connection.',
    REPORT_WRITE: 'Could not save this report. Check the database connection.',
    ACCOUNT_READ: 'Cannot read accounts. ' + advice,
    ACCOUNT_WRITE: 'Cannot save the account change. ' + advice,
    SESSION: 'Could not start a session. Try signing in again.',
    SERVER: 'Unexpected server error. Check the terminal for the error code.'
  }
  // Print diagnostic codes only. Never log account details, passwords or cookies.
  console.error('[FindIt]', code, accounts.mode, error.name, error.code || error.errcode || '')
  res.status(code.startsWith('ACCOUNT_') ? 503 : 500).json({
    error: messages[code] + ' (' + code + ')', code
  })
})

async function start() {
  const port = Number(process.env.PORT || 3110)
  await accounts.open()
  await accounts.ready()
  const desk = await accounts.provision()
  const server = app.listen(port, '127.0.0.1', async error => {
    if (error) {
      console.error('Cannot open port ' + port + '. Close another copy of FindIt first.')
      await accounts.close()
      process.exitCode = 1
      return
    }
    console.log('Professor email:', desk.email)
    if (desk.password) {
      console.log('Professor password:', desk.password)
      console.log('Save this password privately. It is displayed only once.')
    } else {
      console.log('Use your saved professor password. For a local reset, stop the server and run npm run professor -- reset')
    }
    const url = 'http://127.0.0.1:' + port + '/'
    if (process.env.FINDIT_LAUNCH === '1' && process.platform === 'darwin') {
      require('node:child_process').execFile('/usr/bin/open',[url], () => {})
    }
    console.log('FindIt (' + accounts.mode + ') is ready at ' + url)
  })
  function stop() {
    server.close(() => accounts.close())
  }
  process.once('SIGINT', stop)
  process.once('SIGTERM', stop)
}

if (require.main === module) {
  start().catch(async error => {
    console.error('Startup failed', accounts.mode, error.name, error.code || '')
    console.error(accounts.mode === 'MongoDB' ? 'Try npm run local for a separate SQLite demo.' :
      'Extract the project to a writable folder and check that node -v shows version 24.')
    await accounts.close()
    process.exitCode = 1
  })
}
module.exports = app
