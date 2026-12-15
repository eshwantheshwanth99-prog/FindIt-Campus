// Registration and sign-in share the same session helper.
const express = require('express')
const passwords = require('./passwords')
const jwt = require('jsonwebtoken')
const { randomBytes } = require('node:crypto')
const accounts = require('./accounts')
const router = express.Router()

// A new key on every restart means old logins expire. Accounts remain in the selected store.
const key = randomBytes(32)
const sessionCookie = { httpOnly: true, sameSite: 'strict', path: '/api' }
const text = value => typeof value === 'string' ? value.trim() : ''
const profile = user => ({ id: user.id, name: user.name, email: user.email, role: user.role })

router.post('/register', async (req, res) => {
  const name = text(req.body?.name)
  const email = text(req.body?.email).toLowerCase()
  const password = req.body?.password
  if (email === accounts.deskEmail) return res.status(400).json({error:'Reserved staff email.'})
  if (!name || name.length > 60 || email.length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return res.status(400).json({ error: 'Enter a name and a valid email.' })
  }
  if (typeof password !== 'string' || password.trim().length < 8 || Buffer.byteLength(password) > 72) {
    return res.status(400).json({ error: 'Use at least 8 characters and at most 72 bytes for the password.' })
  }
  req.stage = 'PASSWORD_HASH'
  const passwordHash = await passwords.hash(password)
  req.stage = 'ACCOUNT_WRITE'
  const user = await accounts.register(name, email, passwordHash)
  if (!user) return res.status(409).json({ error: 'Email already registered. Sign in instead.' })
  if (req.body.browser === true) return startSession(req, res, user, 201)
  res.status(201).json({ user: profile(user) })
})

router.post('/login', async (req, res) => {
  const email = text(req.body?.email).toLowerCase()
  const password = req.body?.password
  req.stage = 'ACCOUNT_READ'
  const user = await accounts.byEmail(email)
  req.stage = 'PASSWORD_CHECK'
  if (!user || typeof password !== 'string' || Buffer.byteLength(password) > 72 ||
      !(await passwords.check(password, user.passwordHash))) {
    return res.status(401).json({ error: 'Email or password is incorrect.' })
  }
  if (req.body.portal !== undefined && req.body.portal !== user.role) {
    return res.status(403).json({error:'Select the ' + user.role + ' tab for this account.'})
  }
  startSession(req, res, user, 200)
})

function startSession(req, res, user, status) {
  req.stage = 'SESSION'
  const token = jwt.sign({ version: user.sessionVersion }, key, {
    subject: user.id, expiresIn: '1h', algorithm: 'HS256', issuer: 'findit_campus'
  })
  if (req.body.browser === true) {
    // Browsers use the cookie. The Postman exercise uses a Bearer token.
    res.cookie('findit_campus', token, { ...sessionCookie, maxAge: 3600000 })
    return res.status(status).json({ user: profile(user) })
  }
  res.status(status).json({ token, user: profile(user) })
}

async function requireLogin(req, res, next) {
  const authorization = req.get('Authorization')
  const token = authorization === undefined ? req.cookies.findit_campus :
    authorization.match(/^Bearer (\S+)$/i)?.[1]
  const deny = () => res.status(401).json({ error: 'Please sign in to continue.' })
  if (!token) return deny()
  let payload
  try {
    payload = jwt.verify(token, key, { algorithms: ['HS256'], issuer: 'findit_campus' })
  } catch {
    return deny()
  }
  req.stage = 'ACCOUNT_READ'
  const user = await accounts.byId(payload.sub)
  if (!user || payload.version !== user.sessionVersion) return deny()
  req.stage = null
  req.user = user
  next()
}

router.get('/me', requireLogin, (req, res) => res.json({ user: profile(req.user) }))

router.post('/logout', requireLogin, async (req, res) => {
  // Invalidate all earlier tokens for this demo account, including copied API tokens.
  req.stage = 'ACCOUNT_WRITE'
  await accounts.signOut(req.user.id)
  res.clearCookie('findit_campus', sessionCookie)
  res.sendStatus(204)
})

module.exports = { router, requireLogin }
