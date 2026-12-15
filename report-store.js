// SQLite mode shares the accounts database. MongoDB mode uses a Mongoose model.
const { randomUUID } = require('node:crypto')
const {record} = require('./workflow')
let db, Report, Counter

async function open(sqlite) {
  db = sqlite
  if (db) {
    db.exec(`CREATE TABLE IF NOT EXISTS item_reports (
      id TEXT PRIMARY KEY,
      authorId TEXT NOT NULL REFERENCES users(id),
      type TEXT NOT NULL CHECK (type IN ('LOST','FOUND')),
      title TEXT NOT NULL, description TEXT NOT NULL, eventDate TEXT NOT NULL,
      locationId INTEGER NOT NULL, categoryId INTEGER NOT NULL, createdAt INTEGER NOT NULL
    )`)
    const columns = db.prepare('PRAGMA table_info(item_reports)').all().map(c => c.name)
    if (!columns.includes('photo')) db.exec('ALTER TABLE item_reports ADD COLUMN photo TEXT')
    if (!columns.includes('claims')) db.exec("ALTER TABLE item_reports ADD COLUMN claims TEXT DEFAULT '[]'")
    if (!columns.includes('rev')) db.exec('ALTER TABLE item_reports ADD COLUMN rev INTEGER DEFAULT 0')
    if (!columns.includes('review')) db.exec("ALTER TABLE item_reports ADD COLUMN review TEXT DEFAULT 'PENDING'")
    if (!columns.includes('history')) db.exec("ALTER TABLE item_reports ADD COLUMN history TEXT DEFAULT '[]'")
    if (!columns.includes('serial')) db.exec('ALTER TABLE item_reports ADD COLUMN serial INTEGER')
    db.exec(`CREATE TABLE IF NOT EXISTS counters(name TEXT PRIMARY KEY, value INTEGER);
      INSERT OR IGNORE INTO counters VALUES ('reports', 0);
      CREATE UNIQUE INDEX IF NOT EXISTS report_serial ON item_reports(serial)`)
    return
  }
  const mongoose = require('mongoose')
  Counter = mongoose.models.Counter || mongoose.model('Counter',new mongoose.Schema({_id:String, value:Number}))
  Report = mongoose.models.Report || mongoose.model('Report', new mongoose.Schema({
    _id: String, authorId: { type: String, required: true, index: true },
    type: { type: String, enum: ['LOST', 'FOUND'] },
    title: String, description: String, eventDate: String,
    locationId: Number, categoryId: Number, createdAt: Number, photo: String,
    serial: {type:Number,unique:true,sparse:true}, review:String, history:[mongoose.Schema.Types.Mixed],
    claims: [mongoose.Schema.Types.Mixed], rev: {type: Number, default: 0}
  }))
  await Report.init()
}

async function create(authorId, fields) {
  const id = randomUUID()
  const createdAt = Date.now()
  const serial = db
    ? db.prepare("UPDATE counters SET value=value+1 WHERE name='reports' RETURNING value").get().value
    : (await Counter.findByIdAndUpdate('reports',{$inc:{value:1}},{upsert:true,returnDocument:'after'})).value
  const row = {id,serial,authorId,createdAt,claims:[],history:[],review:'PENDING',rev:0,...fields}
  record(row,'Report submitted',{id:authorId})
  if (db) {
    db.prepare(`INSERT INTO item_reports
      (id,authorId,type,title,description,eventDate,locationId,categoryId,createdAt,photo,serial,history,review)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(id, authorId, fields.type, fields.title,
        fields.description, fields.eventDate, fields.locationId, fields.categoryId, createdAt,
        fields.photo || null,serial,JSON.stringify(row.history),row.review)
  } else {
    await Report.create({ _id: id, ...row })
  }
  return row
}

function unpack(row) {
  if (!row) return null
  const claims = db ? JSON.parse(row.claims) : (row.claims || [])
  const history = db ? JSON.parse(row.history) : (row.history || [])
  return { ...row, history, review: row.review || 'PENDING', id: row.id || row._id, claims, rev: row.rev || 0 }
}

async function find(id) {
  const row = db ? db.prepare('SELECT * FROM item_reports WHERE id=?').get(id)
    : await Report.findById(id).lean()
  return unpack(row)
}

async function list({authorId=null, type=null, categoryId=null, locationId=null, q=''} = {}) {
  if (db) {
    return db.prepare(`SELECT * FROM item_reports
      WHERE (? IS NULL OR authorId=?) AND (? IS NULL OR type=?)
      AND (? IS NULL OR categoryId=?) AND (? IS NULL OR locationId=?)
      AND instr(lower(title || ' ' || description), lower(?)) > 0
      ORDER BY eventDate DESC, createdAt DESC`).all(authorId, authorId, type, type,
        categoryId, categoryId, locationId, locationId, q).map(unpack)
  }
  const filter = {}
  if (authorId) filter.authorId = authorId
  if (type) filter.type = type
  if (categoryId) filter.categoryId = categoryId
  if (locationId) filter.locationId = locationId
  const rows = await Report.find(filter).sort({ eventDate: -1, createdAt: -1 }).lean()
  return rows.filter(r => (r.title + ' ' + r.description).toLowerCase().includes(q.toLowerCase()))
    .map(unpack)
}

// Match the version read by the request to prevent two simultaneous claims.
function match(row) {
  return { _id: row.id, authorId: row.authorId, rev: row.rev || { $in: [0, null] } }
}

async function save(row) {
  const {type,title,description,eventDate,locationId,categoryId,photo,review,history,claims} = row
  if (db) return db.prepare(`UPDATE item_reports SET type=?,title=?,description=?,eventDate=?,
    locationId=?,categoryId=?,photo=?,review=?,history=?,claims=?,rev=rev+1 WHERE id=? AND authorId=? AND rev=?`)
    .run(type,title,description,eventDate,locationId,categoryId,photo || null,review,
      JSON.stringify(history),JSON.stringify(claims),row.id,row.authorId,row.rev).changes
  const fields = {type,title,description,eventDate,locationId,categoryId,photo,review,history,claims}
  return (await Report.updateOne(match(row), { $set:fields, $inc:{rev:1} })).matchedCount
}

async function remove(row) {
  if (db) return db.prepare('DELETE FROM item_reports WHERE id=? AND authorId=? AND rev=?')
    .run(row.id,row.authorId,row.rev).changes
  return (await Report.deleteOne(match(row))).deletedCount
}
module.exports = { open, create, list, find, save, remove }
