const { test, before, after } = require('node:test')
const assert = require('node:assert/strict')
const { once } = require('node:events')
const app = require('./server')

const accounts = require('./accounts')
console.log('Testing account storage:', accounts.mode)
const passwords = require('./passwords')
const { randomBytes } = require('node:crypto')
const password = randomBytes(15).toString('hex')
const sample = { name: 'Test student', email: 'student@example.test', password }
let server, base, token
before(async () => {
  await accounts.open(true)
  server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  base = 'http://127.0.0.1:' + server.address().port
})
after(async () => {
  if (server) await new Promise(done => server.close(done))
  await accounts.close()
})

function post(path, data, bearer) {
  const headers = { 'Content-Type': 'application/json' }
  if (bearer) headers.Authorization = 'Bearer ' + bearer
  return fetch(base + '/api/auth/' + path, { method: 'POST', headers, body: JSON.stringify(data) })
}

test('Search requires a login', async () => {
  assert.equal((await fetch(base + '/api/reports')).status, 401)
  assert.equal((await fetch(base + '/api/options')).status, 401)
})
test('Reject incomplete registration', async () => {
  assert.equal((await post('register', { name: 'Test' })).status, 400)
})
test('Registration saves a student even if a role was supplied', async () => {
  const response = await post('register', { ...sample, role: 'admin' })
  assert.equal(response.status, 201)
  const data = await response.json()
  assert.equal(data.user.role, 'student')
  assert.equal(data.user.passwordHash, undefined)
  const stored = await accounts.byEmail(sample.email)
  assert.notEqual(stored.passwordHash, password)
  assert.ok(await passwords.check(password, stored.passwordHash))
})
test('Email uniqueness ignores uppercase and surrounding spaces', async () => {
  const response = await post('register', { ...sample, email: ' STUDENT@example.test ' })
  assert.equal(response.status, 409)
})
test('An incorrect password does not start a session', async () => {
  assert.equal((await post('login', { ...sample, password: 'incorrect' })).status, 401)
})
test('Login returns an API token and a safe profile', async () => {
  const response = await post('login', sample)
  assert.equal(response.status, 200)
  const data = await response.json()
  token = data.token
  assert.equal(typeof token, 'string')
  assert.equal(data.user.passwordHash, undefined)
})
test('The signed-in user can see their own profile', async () => {
  const { user } = await get('auth/me')
  assert.equal(user.email, sample.email)
  assert.equal(user.passwordHash, undefined)
})
test('A browser login uses an HttpOnly cookie', async () => {
  const response = await post('login', { ...sample, browser: true })
  const cookie = response.headers.get('set-cookie')
  assert.match(cookie, /HttpOnly/i)
  assert.match(cookie, /SameSite=Strict/i)
  assert.equal((await response.json()).token, undefined)
  const result = await fetch(base + '/api/reports', { headers: { cookie: cookie.split(';')[0] } })
  assert.equal(result.status, 200)
})

async function get(path, expected = 200) {
  const response = await fetch(base + '/api/' + path, { headers: { Authorization: 'Bearer ' + token } })
  assert.equal(response.status, expected)
  return response.json()
}

test('Server answers the health check', async () => {
  assert.equal((await get('health')).status, 'ok')
})
test('SQLite supplies all seven campus locations and five categories', async () => {
  const options = await get('options')
  assert.equal(options.locations.length, 7)
  assert.equal(options.categories.length, 5)
})
test('The sample contains 20 distinct reports', async () => {
  const { reports } = await get('reports')
  assert.equal(reports.length, 20)
  assert.equal(new Set(reports.map(r => r.code)).size, 20)
})
test('Calculator by keyword returns five reports', async () => {
  assert.equal((await get('reports?q=calculator')).count, 5)
})
test('Calculator with both filters finds F14, ignoring case', async () => {
  const { reports } = await get('reports?q=CaLcULaToR&locationId=1&categoryId=1')
  assert.deepEqual(reports.map(r => r.code), ['F14'])
  assert.equal(reports[0].location, 'Library')
})
test('Bottle at the canteen finds F17', async () => {
  const { reports } = await get('reports?q=bottle&locationId=4&categoryId=2')
  assert.deepEqual(reports.map(r => r.code), ['F17'])
})
test('The description is searchable', async () => {
  assert.equal((await get('reports?q=braided')).reports[0].code, 'F12')
})
test('An empty result returns an empty list', async () => {
  assert.deepEqual((await get('reports?q=bottle&categoryId=1')).reports, [])
})
test('An unknown location returns 400', async () => {
  await get('reports?locationId=999', 400)
})
test('An unknown URL returns 404', async () => {
  await get('unknown', 404)
})
test('Logout invalidates previously issued tokens', async () => {
  const response = await post('logout', {}, token)
  assert.equal(response.status, 204)
  await get('reports', 401)
  await get('auth/me', 401)
})

test('Browser signup signs in immediately and allows filtered search', async () => {
  const response = await post('register', { ...sample, browser: true, email: 'eshwanth@example.test', name: 'Eshwanth' })
  assert.equal(response.status, 201)
  const cookie = response.headers.get('set-cookie').split(';')[0]
  const result = await fetch(base + '/api/reports?q=calculator&locationId=1&categoryId=1', { headers: {cookie} })
  assert.equal(result.status, 200)
  assert.equal((await result.json()).reports[0].code, 'F14')
})
test('A failed save returns a useful error without leaking sensitive information', async t => {
  const log = t.mock.method(console, 'error', () => {})
  t.mock.method(accounts, 'register', async () => { throw new Error(password) })
  const response = await post('register', { ...sample, email:'unavailable@example.test' })
  assert.equal(response.status, 503)
  const result = await response.json()
  assert.equal(result.code, 'ACCOUNT_WRITE')
  assert.ok(!JSON.stringify(result).includes(password))
  assert.ok(log.mock.calls.some(call => call.arguments.includes('ACCOUNT_WRITE')))
  assert.ok(log.mock.calls.every(call => !JSON.stringify(call.arguments).includes(password)))
})
test('Legacy bcrypt hashes are still recognized', async () => {
  const legacy = await require('bcryptjs').hash(password, 5)
  assert.ok(await passwords.check(password, legacy))
})

const item = {
  type: 'LOST', title: 'Green backpack', description: 'Small front pocket',
  eventDate: '2025-01-02', categoryId: 4, locationId: 1
}
let reportId, alice, bob
async function report(method, path, login, body) {
  const headers = { 'Content-Type': 'application/json' }
  if (login) headers.Authorization = 'Bearer ' + login
  return fetch(base + '/api/reports' + path, {
    method, headers, body: body ? JSON.stringify(body) : undefined
  })
}
test('Require login before posting a report', async () => {
  assert.equal((await report('POST', '', null, item)).status, 401)
})
test('Two independent students can sign in', async () => {
  alice = (await (await post('login', sample)).json()).token
  bob = (await (await post('login', { ...sample, email: 'eshwanth@example.test' })).json()).token
  assert.ok(alice && bob && alice !== bob)
})
test('Check type, title, dates, location and category before saving', async () => {
  for (const change of [{type:'OTHER'}, {title:' '}, {eventDate:'2025-02-29'},
      {eventDate:'2999-12-31'}, {locationId:777}, {categoryId:0}, {description:''}]) {
    assert.equal((await report('POST','',alice,{...item,...change})).status,400)
  }
})
test('Reject unexpected fields, including a supplied owner', async () => {
  assert.equal((await report('POST','',alice,{...item,authorId:'bob'})).status,400)
})
test('Save a report with an automatically assigned ID', async () => {
  const response = await report('POST','',alice,item)
  assert.equal(response.status,201)
  const body = await response.json()
  reportId = body.id
  assert.ok(reportId && body.mine && !body.sample)
  assert.equal(body.location,'Library')
  assert.equal(body.building,'Academic Block')
})
test('Show only reports written by the signed-in student', async () => {
  const mine = await (await report('GET','?mine=true',alice)).json()
  const other = await (await report('GET','?mine=true',bob)).json()
  assert.equal(mine.count,1)
  assert.equal(other.count,0)
})
test('Only the server operator can provision a permanent professor', async () => {
  const credentials = await accounts.provision()
  assert.equal((await post('register',{...sample, email:credentials.email})).status,400)
  const login = await (await post('login',credentials)).json()
  assert.equal(login.user.role,'professor')
  staff = login.token
  assert.equal((await accounts.provision()).password,undefined)
  assert.equal((await post('login',{...credentials,portal:'student'})).status,403)
  assert.equal((await post('login',{...sample,portal:'professor'})).status,403)
  await assert.rejects(accounts.provision(sample.email))
  assert.equal((await report('POST','',staff,item)).status,403)
})

const review = async(id,decision='APPROVE',reason='Checked details',who=staff,version)=>{
  const row=await (await report('GET','/'+id,staff)).json()
  return send('admin/reports/'+id+'/review',who,{decision,reason,rev:version??row.rev})
}
test('Pending reports are private and require staff review with a reason',async()=>{
  assert.equal((await report('GET','/'+reportId,bob)).status,404)
  assert.equal((await (await report('GET','?q=green&type=LOST',bob)).json()).count,0)
  assert.equal((await review(reportId,'APPROVE','Verified',alice)).status,403)
  assert.equal((await review(reportId,'APPROVE','')).status,400)
  assert.equal((await review(reportId,'REJECT','Describe the item')).status,200)
  assert.equal((await review(reportId)).status,409)
  const row=await (await report('GET','/'+reportId,alice)).json()
  assert.equal(row.reason,'Describe the item')
  assert.equal(row.review,'REJECTED')
  assert.equal((await report('GET','/'+reportId,bob)).status,404)
  assert.equal((await report('PATCH','/'+reportId,alice,{title:item.title})).status,200)
  assert.equal((await review(reportId,'APPROVE','Good',staff,row.rev)).status,409)
  assert.equal((await review(reportId)).status,200)
})
test('A second student can find the report without getting account details', async () => {
  const result = await (await report('GET','?q=Green&locationId=1&categoryId=4&type=LOST',bob)).json()
  assert.equal(result.count,1)
  const record = result.reports[0]
  assert.equal(record.id,reportId)
  assert.ok(!record.mine && !record.email && !record.authorId)
})
test('Block edits and deletes from another user', async () => {
  assert.equal((await report('PATCH','/'+reportId,bob,{title:'Other'})).status,403)
  assert.equal((await report('DELETE','/'+reportId,bob)).status,403)
})
test('Sample records are read-only', async () => {
  assert.equal((await report('DELETE','/F14',alice)).status,403)
  assert.equal((await report('PATCH','/F14',bob,{type:'LOST'})).status,403)
})
test('Validate changes and allow the owner to update their report', async () => {
  assert.equal((await report('PATCH','/'+reportId,alice,{title:' '})).status,400)
  assert.equal((await report('PATCH','/'+reportId,alice,{locationId:4,type:'FOUND'})).status,200)
  assert.equal((await report('GET','/'+reportId,bob)).status,404)
  assert.equal((await review(reportId)).status,200)
  const saved = await (await report('GET','/'+reportId,bob)).json()
  assert.equal(saved.title,item.title)
  assert.equal(saved.type,'FOUND')
  assert.equal(saved.location,'Canteen')
})
test('Owner can delete a report. A later lookup returns 404', async () => {
  assert.equal((await report('DELETE','/'+reportId,alice)).status,204)
  assert.equal((await report('GET','/'+reportId,alice)).status,404)
  assert.equal((await (await report('GET','',alice)).json()).count,20)
})

let staff, found, claimId, validPhoto
const proof = 'Purple label stitched under the flap'
async function send(path, bearer, body) {
  return fetch(base + '/api/' + path, {
    method: body ? 'PATCH' : 'GET', headers: {Authorization:'Bearer ' + bearer, 'Content-Type':'application/json'},
    body: body ? JSON.stringify(body) : undefined
  })
}
async function uploadPhoto(data, route = '', who = alice) {
  const form = new FormData()
  for (const [key, value] of Object.entries({ ...item,type:'FOUND' })) form.set(key,value)
  form.set('photo',new Blob([data],{type:'image/png'}),'item.png')
  return fetch(base + '/api/reports' + route, { method: route ? 'PATCH' : 'POST',
    headers: { Authorization:'Bearer ' + who }, body:form })
}
test('Reject false image data and oversized photos', async () => {
  assert.equal((await uploadPhoto('not a picture')).status,415)
  assert.equal((await uploadPhoto(Buffer.alloc(5*1024*1024+100))).status,413)
})
test('Post a found item with a PNG and retrieve its normalized photo', async () => {
  validPhoto = require('node:fs').readFileSync(require('node:path').join(__dirname,'Calculator.png'))
  const response = await uploadPhoto(validPhoto)
  assert.equal(response.status,201)
  const row = await response.json()
  found = '/' + row.id
  assert.equal(row.hasPhoto,true)
  assert.equal((await report('GET',found+'/photo')).status,401)
  assert.equal((await report('GET',found+'/photo',bob)).status,404)
  assert.equal((await review(row.id)).status,200)
  const photo = await report('GET',found+'/photo',bob)
  assert.equal(photo.headers.get('content-type'),'image/jpeg')
  assert.ok((await photo.arrayBuffer()).byteLength > 30)
})
test('Owner can remove and replace a photo, other students cannot', async () => {
  assert.equal((await uploadPhoto(validPhoto,found,bob)).status,403)
  assert.equal((await report('PATCH',found,alice,{title:item.title,removePhoto:'yes'})).status,200)
  assert.equal((await report('GET',found+'/photo',bob)).status,404)
  assert.equal((await uploadPhoto(validPhoto,found)).status,200)
  assert.equal((await review(found.slice(1))).status,200)
})
test('Only a different student can claim a real found item', async () => {
  assert.equal((await report('POST',found+'/claim',alice,{proof})).status,403)
  assert.equal((await report('POST','/F14/claim',bob,{proof})).status,400)
  assert.equal((await report('POST',found+'/claim',bob,{proof:''})).status,400)
})
test('Concurrent claims give one success and one conflict', async () => {
  const results = await Promise.all([1,2].map(() => report('POST',found+'/claim',bob,{proof})))
  assert.deepEqual(results.map(r=>r.status).sort(),[201,409])
  claimId = (await results.find(r=>r.status===201).json()).id
  assert.equal((await report('DELETE',found,alice)).status,409)
  assert.equal((await report('PATCH',found,alice,{title:'No'})).status,409)
})
async function decide(decision,token=staff,id=claimId,reason='Professor decision note') {
  const {rev} = await (await report('GET',found,staff)).json()
  return send('admin/reports'+found+'/decision',token,{decision,claimId:id,reason,rev})
}
test('Private proof is limited to staff, student approval forbidden',async () => {
  assert.ok(!(await (await report('GET',found,alice)).text()).includes(proof))
  assert.equal((await (await send('claims',alice)).json()).claims.length,0)
  assert.equal((await (await send('claims',bob)).json()).claims[0].status,'PENDING')
  assert.equal((await send('admin/claims',bob)).status,403)
  assert.equal((await decide('APPROVE',bob)).status,403)
  assert.equal((await (await send('admin/claims',staff)).json()).claims[0].proof,proof)
})
test('Rejection reopens the item. An old decision cannot affect a new claim',async () => {
  assert.equal((await decide('RETURN')).status,409)
  assert.equal((await decide('REJECT',staff,claimId,'  ')).status,400)
  assert.equal((await decide('REJECT')).status,200)
  assert.equal((await (await report('GET',found,bob)).json()).status,'OPEN')
  const again = await report('POST',found+'/claim',bob,{proof})
  assert.equal(again.status,201)
  assert.equal((await decide('APPROVE')).status,409)
  claimId = (await again.json()).id
})
test('Professor approves and records one handover',async () => {
  assert.equal((await (await decide('APPROVE')).json()).status,'APPROVED')
  assert.equal((await (await decide('RETURN')).json()).status,'RETURNED')
  assert.equal((await decide('RETURN')).status,409)
  assert.equal((await report('POST',found+'/claim',bob,{proof})).status,409)
  assert.equal((await report('DELETE',found,alice)).status,409)
})
test('Only staff can download CSV and it excludes private details',async () => {
  assert.equal((await send('admin/reports.csv',bob)).status,403)
  const csv = await (await send('admin/reports.csv',staff)).text()
  assert.match(csv,/RETURNED/)
  assert.ok(!csv.includes(proof) && !csv.includes('@') && !csv.includes('password'))
})

test('Claim history and reasons are private. A read marker clears new notifications',async()=>{
  const mine=await (await send('claims',bob)).json()
  const done=mine.claims.find(c=>c.status==='RETURNED')
  assert.equal(done.history.length,3)
  assert.equal(done.reason,'Professor decision note')
  const dash=await (await send('dashboard',bob)).json()
  assert.ok(dash.alerts.some(e=>e.message==='Item returned'))
  assert.ok(!JSON.stringify(dash).includes(proof))
  assert.ok(!(await (await send('dashboard',alice)).text()).includes(done.reason))
  assert.equal((await send('dashboard/read',bob,{at:dash.alerts[0].at})).status,204)
  assert.equal((await (await send('dashboard',bob)).json()).readAt,dash.alerts[0].at)
})
test('Suggestions exclude other categories, earlier finds, own posts, and unreviewed items',async()=>{
  const make=async(who,f)=> (await (await report('POST','',who,{...item,...f})).json())
  const lost=await make(alice,{})
  const other=await make(bob,{type:'FOUND'})
  const no=[await make(bob,{type:'FOUND',categoryId:2}),await make(bob,{type:'FOUND',eventDate:'2024-12-02'}),
    await make(alice,{type:'FOUND'}),await make(bob,{type:'FOUND',eventDate:'2025-04-01'})]
  for (const r of [lost,...no]) assert.equal((await review(r.id)).status,200)
  const dash=async()=> (await (await send('dashboard',alice)).json())
  assert.equal((await dash()).matches.length,0)
  assert.equal((await review(other.id)).status,200)
  const data=await dash()
  assert.deepEqual(data.matches.map(m=>m.id),[other.id])
  assert.ok(data.alerts.some(e=>e.message.includes('Possible match')))
  assert.equal(data.stats['Possible matches'],1)
  assert.equal(new Set([lost,other,...no].map(r=>r.code)).size,6)
  const publicView=await (await report('GET','/'+other.id,alice)).json()
  assert.ok(!publicView.reason && !publicView.history)
  assert.equal((await (await report('GET','?samples=false',staff)).json()).count,7)
  const recover='/'+lost.id+'/recover'
  assert.equal((await report('PATCH',recover,bob,{rev:1})).status,403)
  assert.equal((await report('PATCH',recover,alice,{rev:1})).status,200)
  assert.equal((await dash()).matches.length,0)
  assert.equal((await report('PATCH',recover,alice,{rev:1})).status,409)
})
test('Professor password reset revokes the previous session without changing the role',async()=>{
  const newLogin=await accounts.provision(accounts.deskEmail,true)
  assert.equal((await send('admin/claims',staff)).status,401)
  assert.equal((await post('login',{...newLogin,portal:'professor'})).status,200)
})
