// This classroom dataset stays separate from student posts.
const { DatabaseSync } = require('node:sqlite')
const { readFileSync } = require('node:fs')
const path = require('node:path')
const samples = require('./reports.json')

const db = new DatabaseSync(':memory:')
db.exec(readFileSync(path.join(__dirname, 'campus.sql'), 'utf8'))

// Once you connect MongoDB, leave the campus lists in SQLite.
// This table only supplies practice reports for the search experiment.
db.exec(`
  CREATE TABLE reports (
    code TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    eventDate TEXT NOT NULL,
    categoryId INTEGER NOT NULL REFERENCES categories(id),
    locationId INTEGER NOT NULL REFERENCES locations(id)
  )
`)
const insert = db.prepare('INSERT INTO reports VALUES (?, ?, ?, ?, ?, ?)')
for (const item of samples) {
  insert.run(item.code, item.title, item.description, item.eventDate,
    item.categoryId, item.locationId)
}

function getOptions() {
  return {
    locations: db.prepare('SELECT l.id, l.name, b.name AS building FROM locations l JOIN buildings b ON l.building_id=b.id ORDER BY l.name').all(),
    categories: db.prepare('SELECT id, name FROM categories ORDER BY name').all()
  }
}

// A null filter means the student left that dropdown on "All".
// The question marks keep search values separate from the SQL text.
const query = db.prepare(`
  SELECT r.code, r.title, r.description, r.eventDate, r.categoryId, r.locationId,
         c.name AS category, l.name AS location, b.name AS building
  FROM reports r
  JOIN categories c ON r.categoryId = c.id
  JOIN locations l ON r.locationId = l.id
  JOIN buildings b ON l.building_id = b.id
  WHERE instr(lower(r.title || ' ' || r.description), lower(?)) > 0
    AND (? IS NULL OR r.locationId = ?)
    AND (? IS NULL OR r.categoryId = ?)
  ORDER BY r.eventDate DESC, r.code ASC
`)

function search(keyword, locationId, categoryId) {
  return query.all(keyword, locationId, locationId, categoryId, categoryId)
}

module.exports = { getOptions, search }
