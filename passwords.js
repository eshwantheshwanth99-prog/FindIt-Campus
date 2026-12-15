// Use Node's own asynchronous password hashing for new registrations.
// Previously created MongoDB accounts still use their original bcrypt hashes.
const { randomBytes, scrypt, timingSafeEqual } = require('node:crypto')
const derive = require('node:util').promisify(scrypt)
const settings = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }

async function hash(password) {
  const salt = randomBytes(16).toString('hex')
  const key = await derive(password, salt, 64, settings)
  return ['scrypt1', salt, key.toString('hex')].join('$')
}

async function check(password, encoded) {
  if (!encoded || typeof encoded !== 'string') return false
  if (encoded.startsWith('$2')) return require('bcryptjs').compare(password, encoded)
  const [type, salt, value] = encoded.split('$')
  if (type !== 'scrypt1' || !salt || !value) return false
  const saved = Buffer.from(value, 'hex')
  const key = await derive(password, salt, 64, settings)
  return saved.length === key.length && timingSafeEqual(saved, key)
}
module.exports = { hash, check }
