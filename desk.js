// A report keeps its claim history. Only the last claim can be active.
const admin = require('express').Router()
const store = require('./report-store')
const accounts = require('./accounts')
const { randomUUID } = require('node:crypto')
const { Readable } = require('node:stream')
const { pipeline } = require('node:stream/promises')
const {record,staff,code,status,validReason} = require('./workflow')

async function claim(req,res) {
  const row = req.record
  if (!row || row.type !== 'FOUND') return res.status(400).json({error:'Choose a student-posted found item.'})
  if (req.user.role !== 'student' || row.authorId === req.user.id) {
    return res.status(403).json({error:'Only another student can claim this item.'})
  }
  if (row.review !== 'APPROVED') return res.status(409).json({error:'This report has not been approved.'})
  const proof = typeof req.body?.proof === 'string' ? req.body.proof.trim() : ''
  if (proof.length < 5 || proof.length > 400) {
    return res.status(400).json({error:'Enter a private detail of 5 to 400 characters.'})
  }
  if (status(row) !== 'OPEN') return res.status(409).json({error:'This item is being claimed or has been returned.'})
  const entry = {id:randomUUID(), student:req.user.id, title:row.title, eventDate:row.eventDate, proof, status:'PENDING', submitted:Date.now()}
  row.claims.push(entry)
  record(row,'Claim submitted',req.user,'',entry)
  req.stage = 'REPORT_WRITE'
  if (!await store.save(row)) return res.status(409).json({error:'Report changed. Refresh the list.'})
  res.status(201).json({ id:entry.id, status:entry.status })
}

async function getClaims(user) {
  const rows = await store.list()
  const claims = []
  for (const row of rows) {
    for (const c of row.claims) {
      if (!staff(user) && c.student !== user.id) continue
      const published = row.review==='APPROVED' || staff(user)
      const entry = {id:c.id, reportId:row.id, title:published ? row.title : (c.title || 'Previous report'), code:code(row),
        status:c.status, reason:c.reason || '', rev:row.rev,
        history:row.history.filter(e=>e.claimId===c.id).map(({action,at,reason})=>({action,at,reason})), submitted:c.submitted, eventDate:published ? row.eventDate : (c.eventDate || '—'), hasPhoto:published && !!row.photo}
      if (staff(user)) {
        entry.proof = c.proof
        entry.claimant = (await accounts.byId(c.student))?.email || 'Unavailable'
        entry.finder = (await accounts.byId(row.authorId))?.email || 'Unavailable'
      }
      claims.push(entry)
    }
  }
  return {claims:claims.sort((a,b)=>b.submitted-a.submitted),count:rows.length}
}

async function mine(req,res) {
  const { claims } = await getClaims(req.user)
  res.json({claims})
}

admin.use((req,res,next) => {
  if (!staff(req.user)) return res.status(403).json({error:'Staff access required.'})
  next()
})
admin.patch('/reports/:id/review',async(req,res)=>{
  const row = await store.find(req.params.id)
  if (!row) return res.status(404).json({error:'Report not found.'})
  const {decision,reason,rev} = req.body || {}
  if (!['APPROVE','REJECT'].includes(decision) || !validReason(reason))
    return res.status(400).json({error:'Choose a decision and give a reason of 3 to 300 characters.'})
  if (row.review !== 'PENDING' || rev !== row.rev) return res.status(409).json({error:'Report changed. Refresh before reviewing.'})
  row.review = decision==='APPROVE' ? 'APPROVED' : 'REJECTED'
  record(row,decision==='APPROVE' ? 'Report approved' : 'Report rejected',req.user,reason.trim())
  if (!await store.save(row)) return res.status(409).json({error:'Another change was saved. Refresh your list.'})
  res.json({review:row.review})
})
admin.get('/claims',async (req,res)=>res.json(await getClaims(req.user)))
admin.patch('/reports/:id/decision', async (req,res) => {
  const row = await store.find(req.params.id)
  if (!row) return res.status(404).json({error:'Report not found.'})
  if (row.review!=='APPROVED') return res.status(409).json({error:'Review the item report before the claim.'})
  const current = row.claims.at(-1)
  if (!current || current.id !== req.body?.claimId) {
    return res.status(409).json({error:'Refresh the dashboard before reviewing this claim.'})
  }
  if (req.body.rev !== row.rev) return res.status(409).json({error:'Claim changed. Refresh the list.'})
  if (!validReason(req.body.reason)) return res.status(400).json({error:'Give a reason of 3 to 300 characters.'})
  const decision = req.body.decision
  if (!['APPROVE','REJECT','RETURN'].includes(decision)) return res.status(400).json({error:'Unknown decision.'})
  if (decision === 'APPROVE' && current.status === 'PENDING') current.status = 'APPROVED'
  else if (decision === 'REJECT' && ['PENDING','APPROVED'].includes(current.status)) current.status = 'REJECTED'
  else if (decision === 'RETURN' && current.status === 'APPROVED') current.status = 'RETURNED'
  else return res.status(409).json({error:'Check the current claim status first.'})
  current.updated = Date.now()
  current.reason = req.body.reason.trim()
  const label = {APPROVE:'Claim approved',REJECT:'Claim rejected',RETURN:'Item returned'}
  record(row,label[decision],req.user,current.reason,current)
  req.stage = 'REPORT_WRITE'
  if (!await store.save(row)) return res.status(409).json({error:'Another decision was recorded. Refresh.'})
  res.json({status:current.status})
})

// Only fixed report fields go into the CSV. Private claim notes remain at the desk.
admin.get('/reports.csv',async (req,res) => {
  const rows = await store.list()
  function* lines() {
    yield 'id,code,type,categoryId,locationId,eventDate,review,status\r\n'
    for (const r of rows) yield [r.id,code(r),r.type,r.categoryId,r.locationId,r.eventDate,r.review,status(r)].join(',')+'\r\n'
  }
  res.attachment('FindIt-reports.csv').type('text/csv')
  await pipeline(Readable.from(lines()),res)
})
module.exports = {claim,status,mine,admin}
