// Keep the review and the event that explains it in the same versioned write.
function record(row, action, actor, reason = '', claim = null) {
  row.history.push({at:Date.now(), action, by:actor.id, reason,
    claimant:claim?.student, claimId:claim?.id})
}
function staff(user) { return user.role === 'professor' }
function visible(row,user) {
  return staff(user) || row.authorId === user.id || row.review === 'APPROVED'
}
function code(row) {
  return row.serial ? 'FI-' + String(row.serial).padStart(5,'0') : 'R-' + row.id.toUpperCase()
}
function status(row) {
  if (row.history.at(-1)?.action==='Item recovered') return 'RECOVERED'
  const state = row.claims.at(-1)?.status
  return !state || state === 'REJECTED' ? 'OPEN' : state
}
function validReason(value) {
  return typeof value === 'string' && value.trim().length >= 3 && value.trim().length <= 300
}
module.exports = {record,staff,visible,code,status,validReason}
