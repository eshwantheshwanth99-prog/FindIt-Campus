const router = require('express').Router()
const photos = require('./photos')
const desk = require('./desk')
const {record,visible,staff,code} = require('./workflow')
const store = require('./report-store')
const { getOptions, search } = require('./database')
const { locations, categories } = getOptions()
const allowed = ['type', 'title', 'description', 'locationId', 'categoryId', 'eventDate']

function choice(id, options) {
  return options.find(item => String(item.id) === String(id) && ['number','string'].includes(typeof id))
}

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(value + 'T00:00:00Z')
  return !isNaN(date) && date.toISOString().slice(0, 10) === value &&
    value <= new Date().toLocaleDateString('sv-SE')
}

// Only these six fields can be supplied by a student.
function validate(input, current = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input) || !Object.keys(input).length ||
      Object.keys(input).some(k => !allowed.includes(k))) {
    return { error: 'Provide only the editable report fields.' }
  }
  const data = { ...current, ...input }
  const title = typeof data.title === 'string' ? data.title.trim() : ''
  const description = typeof data.description === 'string' ? data.description.trim() : ''
  if (!['LOST','FOUND'].includes(data.type)) return { error: 'Choose Lost or Found.' }
  if (!title || title.length > 80) return { error: 'Enter an item name of up to 80 characters.' }
  if (!description || description.length > 400) return { error: 'Enter a description of up to 400 characters.' }
  const category = choice(data.categoryId, categories)
  const location = choice(data.locationId, locations)
  if (!location || !category) return { error: 'Choose a campus location and a category.' }
  if (!validDate(data.eventDate)) return { error: 'Choose a valid date no later than today.' }
  return { fields: { title, description, type: data.type, eventDate: data.eventDate,
    categoryId: category.id, locationId: location.id } }
}

// Keep private IDs and account information out of public listings.
function view(row, user) {
  const location = choice(row.locationId, locations)
  return {
    id: row.id, code: code(row), type: row.type, status: desk.status(row), hasPhoto: !!row.photo,
    title: row.title, description: row.description, eventDate: row.eventDate,
    categoryId: row.categoryId, category: choice(row.categoryId, categories).name,
    locationId: row.locationId, location: location.name, building: location.building,
    mine: row.authorId === user.id, sample: false, review:row.review, rev:row.rev,
    ...(staff(user) || row.authorId === user.id ? {
      history:row.history.map(e=>({action:e.action,at:e.at,reason:!e.claimId || staff(user) ? e.reason : ''})),
      canDelete:row.claims.length===0, reason:row.history.filter(e=>!e.claimId).at(-1)?.reason || ''
    } : {})
  }
}

function sampleView(row) {
  return { ...row, id: row.code, type: 'FOUND', status: 'OPEN', mine: false, sample: true }
}

router.get('/', async (req, res) => {
  const { q = '', type = '', mine = 'false', locationId, categoryId } = req.query
  if (typeof q !== 'string' || q.length > 80 || !['', 'LOST','FOUND'].includes(type) ||
      !['true','false'].includes(mine) ||
      (locationId && !choice(locationId, locations)) || (categoryId && !choice(categoryId, categories))) {
    return res.status(400).json({ error: 'Check your search text and filters.' })
  }
  const filters = { q: q.trim(), type: type || null, authorId: mine === 'true' ? req.user.id : null,
    locationId: locationId ? Number(locationId) : null, categoryId: categoryId ? Number(categoryId) : null }
  req.stage = 'REPORT_READ'
  const items = await store.list(filters)
  const reports = items.filter(row=>visible(row,req.user)).map(row => view(row,req.user))
  if (!filters.authorId && type !== 'LOST' && req.query.samples !== 'false') {
    reports.push(...search(filters.q, filters.locationId, filters.categoryId).map(sampleView))
  }
  res.json({ count: reports.length, reports })
})

async function saveReport(req, res) {
  if (req.user.role !== 'student') return res.status(403).json({error:'Post with a student account.'})
  const { removePhoto, ...body } = req.body || {}
  const { fields, error } = validate(body, req.report)
  if (error) return res.status(400).json({ error })
  req.stage = 'REPORT_WRITE'
  const old = req.record?.photo
  const uploaded = req.file ? await photos.save(req.file) : null
  fields.photo = uploaded || (removePhoto === 'yes' ? null : old || null)
  let saved = false
  try {
    if (!req.record) {
      const report = await store.create(req.user.id, fields)
      saved = true
      return res.status(201).json(view(report, req.user))
    }
    Object.assign(req.record,fields,{review:'PENDING'})
    record(req.record,'Report edited and resubmitted',req.user)
    saved = await store.save(req.record)
    if (!saved) return res.status(409).json({error:'Report changed. Refresh the list.'})
    if (old && old !== fields.photo) await photos.remove(old)
    res.json(view({ ...req.record, rev:req.record.rev+1 }, req.user))
  } finally {
    if (!saved && uploaded) await photos.remove(uploaded)
  }
}
router.post('/', photos.upload, saveReport)

const missing = res => res.status(404).json({ error: 'Report not found. Refresh your list.' })
router.param('id', async (req, res, next, id) => {
  req.stage = 'REPORT_READ'
  if (/^F\d\d$/.test(id)) {
    const sample = search('', null, null).find(r => r.code === id)
    if (!sample) return missing(res)
    req.report = sampleView(sample)
  } else {
    const item = await store.find(id)
    if (!item || !visible(item,req.user)) return missing(res)
    req.record = item
    req.report = view(item, req.user)
  }
  next()
})

router.get('/:id', (req, res) => res.json(req.report))

function owner(req, res, next) {
  if (!req.report.mine) return res.status(403).json({ error: 'You can change only your own reports.' })
  if (req.record.claims.length && req.method === 'DELETE') return res.status(409).json({error:'Reports with a claim history must be retained.'})
  if (req.report.status !== 'OPEN') return res.status(409).json({error:'This report is locked during a claim or after return.'})
  next()
}

router.get('/:id/photo', photos.send)
router.post('/:id/claim', desk.claim)
router.patch('/:id/recover',owner,async(req,res)=>{
  const row=req.record
  if (row.type!=='LOST' || row.review!=='APPROVED' || req.body?.rev!==row.rev)
    return res.status(409).json({error:'Refresh and choose an approved lost report.'})
  record(row,'Item recovered',req.user)
  if (!await store.save(row)) return res.status(409).json({error:'Report changed. Refresh the list.'})
  res.json({status:'RECOVERED'})
})
router.patch('/:id', owner, photos.upload, saveReport)
router.delete('/:id', owner, async (req, res) => {
  req.stage = 'REPORT_WRITE'
  if (!await store.remove(req.record)) return res.status(409).json({error:'Report changed. Refresh your list.'})
  await photos.remove(req.record.photo)
  res.sendStatus(204)
})
module.exports = router
