// One reproducible set of filters for the five searches in the case study.
const { search, getOptions } = require('./database')
const { locations, categories } = getOptions()
const tasks = [
  ['calculator', 'Library', 'Electronics'],
  ['bottle', 'Canteen', 'Bottles'],
  ['earbud', 'Library', 'Electronics'],
  ['blue', 'Kabaddi Court', 'Accessories'],
  ['black', 'Auditorium', 'Electronics']
]

let before = 0
let after = 0
const rows = []
for (const [keyword, location, category] of tasks) {
  const place = locations.find(l => l.name === location)
  const group = categories.find(c => c.name === category)
  const all = search(keyword, null, null)
  const filtered = search(keyword, place.id, group.id)
  before += all.length
  after += filtered.length
  rows.push({ keyword, location, category, before: all.length, after: filtered.length,
    codes: filtered.map(item => item.code).join(', ') })
}

console.table(rows)
console.log('Total displayed matches across five searches:', before, 'to', after)
if (before) console.log('Reduction:', ((before - after) / before * 100).toFixed(2) + '%')
console.log('This counts displayed matches. It does not measure how many items were returned.')
