const router = require('express').Router()
const store = require('./report-store')
const accounts = require('./accounts')
const {staff,code,status} = require('./workflow')

// Compare the student's own open reports with approved reports from other students.
function match(a,b) {
  if (a.authorId === b.authorId || a.type === b.type || a.categoryId !== b.categoryId) return null
  const [lost,found] = a.type === 'LOST' ? [a,b] : [b,a]
  const days = (Date.parse(found.eventDate)-Date.parse(lost.eventDate))/86400000
  if (days < 0 || days > 30) return null
  const words = title => title.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || []
  const common = words(a.title).filter(w=>words(b.title).includes(w))
  const samePlace = a.locationId === b.locationId
  if (!common.length && !samePlace) return null
  const clues = ['Same category']
  if (samePlace) clues.push('same location')
  if (common.length) clues.push('similar title')
  clues.push(days === 0 ? 'same day' : days+' day'+(days===1?'':'s')+' apart')
  return {id:b.id, forCode:code(a), forTitle:a.title, clues:clues.join(' · '),
    points: Number(samePlace)*3 + Math.min(common.length,3)*2 + Number(days<=2),
    at:Math.max(a.history.at(-1)?.at || a.createdAt,b.history.at(-1)?.at || b.createdAt)}
}

router.get('/',async(req,res)=>{
  const user = req.user
  const professor = staff(user)
  const rows = await store.list()
  const own = rows.filter(r=>r.authorId===user.id)
  const alerts = [], matches = []
  const claims = rows.flatMap(r=>r.claims).filter(c=>professor || c.student===user.id)
  for (const row of rows) {
    for (const event of row.history) {
      const isAuthor = user.id===row.authorId
      const isClaimant = user.id===event.claimant
      if (event.by===user.id || !(professor || isAuthor || isClaimant)) continue
      const reason = !event.claimId || professor || isClaimant ? event.reason : ''
      const target = event.claimId && (isClaimant || professor) ? 'claims' : professor ? 'review' : 'mine'
      const title = isClaimant && row.review!=='APPROVED' ? 'Previous report' : row.title
      alerts.push({at:event.at,title,code:code(row),message:event.action,reason,target})
    }
  }
  const open = rows.filter(r=>r.review==='APPROVED' && status(r)==='OPEN')
  for (const a of open.filter(r=>r.authorId===user.id)) {
    for (const b of open) {
      const pair = match(a,b)
      if (!pair) continue
      matches.push(pair)
      alerts.push({at:pair.at,code:code(b),title:b.title,message:'Possible match for '+code(a),target:'matches'})
    }
  }
  matches.sort((a,b)=>b.points-a.points || b.at-a.at)
  alerts.sort((a,b)=>b.at-a.at)
  const pendingClaims = claims.filter(c=>c.status==='PENDING').length
  const pending = rows.filter(r=>r.review==='PENDING').length
  const stats = professor ?
    {'Student reports':rows.length,'Awaiting review':pending,'Pending claims':pendingClaims,
      'Returned':claims.filter(c=>c.status==='RETURNED').length} :
    {'My reports':own.length,'In review':own.filter(r=>r.review==='PENDING').length,
      'Possible matches':matches.length,'My claims':claims.length}
  res.json({stats,alerts,matches,readAt:user.readAt || 0,pending:professor ? pending : undefined})
})
router.patch('/read',async(req,res)=>{
  const at = req.body?.at
  if (!Number.isSafeInteger(at) || at<0 || at>Date.now()) return res.status(400).json({error:'Invalid notification time.'})
  await accounts.markRead(req.user.id,at)
  res.sendStatus(204)
})
module.exports = router
