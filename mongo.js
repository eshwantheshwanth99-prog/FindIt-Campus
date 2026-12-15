// This launcher starts a real MongoDB process for this classroom project.
// The app keeps its accounts in .findit-data. Tests use a different temporary DB.
const mongoose = require('mongoose')
const { MongoMemoryServer } = require('mongodb-memory-server-core')
const { mkdir } = require('node:fs/promises')
const path = require('node:path')

let local
async function connect({ test = false } = {}) {
  const folder = path.join(__dirname, '.findit-data')
  let uri = test ? null : process.env.FINDIT_MONGO_URI
  if (!uri) {
    if (!test) await mkdir(folder, { recursive: true, mode: 0o700 })
    console.log('Starting local MongoDB. The first download may take a few minutes.')
    local = await MongoMemoryServer.create({
      binary: { version: '7.0.28' },
      instance: {
        ip: '127.0.0.1', storageEngine: 'wiredTiger',
        dbPath: test ? undefined : folder,
        args: process.platform === 'win32' ? [] : ['--nounixsocket']
      }
    })
    uri = local.getUri(test ? 'findit_test' : 'findit_day2')
  }
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 })
}

async function disconnect() {
  await mongoose.disconnect()
  if (local) await local.stop()
  local = undefined
}

module.exports = { connect, disconnect }
