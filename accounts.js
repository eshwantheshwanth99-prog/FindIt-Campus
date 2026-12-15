// Two explicit stores. A failed sign-in never creates an account or changes stores.
const { DatabaseSync } = require('node:sqlite')
const { randomUUID } = require('node:crypto')
const path = require('node:path')
const { mkdirSync } = require('node:fs')
const local = process.argv.includes('--local') || process.env.FINDIT_STORE === 'sqlite'
const mode = local ? 'SQLite' : 'MongoDB'
let db, User, mongo
const deskEmail = 'professor@findit.test'

// Only the local server operator can provision staff. There is no public staff registration.
async function provision(email = deskEmail, reset = false) {
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 254) throw Error('Use a valid professor email.')
  const existing = await byEmail(email)
  if (existing && existing.role !== 'professor') throw Error('This address belongs to a student. Use another email.')
  if (existing && !reset) return {email}
  if (!existing && reset) throw Error('No professor account found with that email.')
  const password = require('node:crypto').randomBytes(15).toString('base64url')
  const passwordHash = await require('./passwords').hash(password)
  if (!existing) {
    if (!await register('Professor',email,passwordHash,'professor')) throw Error('Email already in use.')
  } else if (local) {
    db.prepare("UPDATE users SET passwordHash=?,sessionVersion=sessionVersion+1 WHERE email=? AND role='professor'").run(passwordHash,email)
  } else {
    await User.updateOne({email,role:'professor'},{$set:{passwordHash},$inc:{sessionVersion:1}})
  }
  return {email,password}
}

async function markRead(id, time) {
  if (local) db.prepare('UPDATE users SET readAt=max(readAt,?) WHERE id=?').run(time,id)
  else await User.updateOne({_id:id},{$max:{readAt:time}})
}

async function open(test = false) {
  await require('./photos').open(test,mode)
  if (!local) {
    mongo = require('./mongo')
    User = require('./user')
    await mongo.connect({ test })
    await User.init()
    await require('./report-store').open()
    return
  }
  const dir = path.join(__dirname, '.findit-local')
  if (!test) mkdirSync(dir, { recursive: true, mode: 0o700 })
  db = new DatabaseSync(test ? ':memory:' : path.join(dir, 'accounts.sqlite'))
  db.exec(`
    PRAGMA busy_timeout = 4000;
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
      passwordHash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'student',
      sessionVersion INTEGER NOT NULL DEFAULT 0
    );
  `)
  if (!db.prepare('PRAGMA table_info(users)').all().some(c=>c.name==='readAt'))
    db.exec('ALTER TABLE users ADD COLUMN readAt INTEGER DEFAULT 0')
  await require('./report-store').open(db)
}

async function close() {
  await require('./photos').close()
  if (db) { db.close(); db = undefined }
  if (mongo) await mongo.disconnect()
}

async function ready() {
  if (local) return db.prepare('SELECT 1 FROM users LIMIT 1').all()
  if (User.db.readyState !== 1) throw new Error('Disconnected')
  return User.db.db.command({ ping: 1 })
}

async function register(name, email, passwordHash, role = 'student') {
  if (local) {
    const id = randomUUID()
    const result = db.prepare(`INSERT INTO users(id,name,email,passwordHash,role)
      VALUES(?,?,?,?,?) ON CONFLICT(email) DO NOTHING`).run(id, name, email, passwordHash, role)
    if (!result.changes) return null
    return { id, name, email, role, sessionVersion: 0 }
  }
  try {
    // One atomic write. Only the server assigns the role.
    return await User.create({ name, email, passwordHash, role })
  } catch (err) {
    if (err.code === 11000) return null
    throw err
  }
}

async function byEmail(email) {
  if (local) return db.prepare('SELECT * FROM users WHERE email=?').get(email)
  return User.findOne({ email }).select('+passwordHash')
}

async function byId(id) {
  if (local) return db.prepare('SELECT id,name,email,role,sessionVersion,readAt FROM users WHERE id=?').get(id)
  return User.findById(id)
}

async function signOut(id) {
  if (local) return db.prepare('UPDATE users SET sessionVersion=sessionVersion+1 WHERE id=?').run(id)
  return User.updateOne({ _id: id }, { $inc: { sessionVersion: 1 } })
}
module.exports = { provision, markRead, deskEmail, mode, open, close, ready, register, byEmail, byId, signOut }
