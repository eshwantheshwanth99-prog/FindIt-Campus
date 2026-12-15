const select = selector => document.querySelector(selector)
const filters = select('#filters')
const results = select('#reports')
const editor = select('#editor')
const form = select('#report-form')
const confirmDelete = select('#confirm')
let view = 'all'
let editingId, deletingId
let latestSearch = 0
let isProfessor = false
let claimTarget, dashboard, latestSummary = 0
let samples = false

async function request(url, method = 'GET', data) {
  const options = { method }
  if (data instanceof FormData) options.body = data
  else if (data) {
    options.headers = { 'Content-Type': 'application/json' }
    options.body = JSON.stringify(data)
  }
  const response = await fetch(url, options)
  if (response.status === 401) {
    window.location.replace(new URLSearchParams(location.search).get('bag') === '1'
      ? '/login.html?bag=1' : '/login.html')
    throw new Error('Sign in again.')
  }
  if (response.status === 204) return
  const body = await response.json()
  if (!response.ok) throw new Error(body.error || 'Try again.')
  return body
}

function loadChoices(options) {
  for (const target of [filters, form]) {
    for (const place of options.locations) {
      target.elements.locationId.add(new Option(place.name, place.id))
    }
    for (const category of options.categories) {
      target.elements.categoryId.add(new Option(category.name, category.id))
    }
  }
}

function renderItem(report,pair=null) {
  const row = select('#item').content.cloneNode(true)
  const type = row.querySelector('.type')
  type.textContent = report.type === 'FOUND' ? 'Found' : 'Lost'
  type.classList.toggle('lost', report.type === 'LOST')
  row.querySelector('.source').textContent = report.sample ? 'Sample' : report.mine ? 'Your report' : ''
  row.querySelector('h3').textContent = report.title
  row.querySelector('.description').textContent = report.description
  row.querySelector('.location').textContent = report.location
  row.querySelector('.building').textContent = report.building
  row.querySelector('.category').textContent = report.category
  row.querySelector('code').textContent = report.code
  const date = new Date(report.eventDate + 'T00:00:00')
  row.querySelector('time').textContent = date.toLocaleDateString('en-GB', { dateStyle: 'medium' })
  if (report.hasPhoto) row.querySelector('.summary').prepend(thumbnail(report.id,report.title))
  if (report.review && (report.mine || isProfessor)) {
    const state = badge(report.review)
    state.textContent = {PENDING:'In review',REJECTED:'Rejected',APPROVED:'Published'}[report.review]
    row.querySelector('.labels').append(state)
  }
  if (pair) row.querySelector('.summary').append(element('p','Matches '+pair.forTitle+' ('+pair.forCode+') · '+pair.clues,'match-note'))
  if (report.reason) row.querySelector('.summary').append(element('p','Review · '+report.reason,'review-note'))
  if (report.status !== 'OPEN') row.querySelector('.labels').append(badge(report.status))
  if (report.type === 'FOUND' && report.review === 'APPROVED' && !report.sample && !isProfessor && !report.mine && report.status === 'OPEN') {
    const button = control('Claim item', () => {
      claimTarget = report.id
      select('#claim-title').textContent = 'Claim ' + report.title
      select('#claim-form').reset()
      select('#claim-box .problem').textContent = ''
      select('#claim-box').showModal()
    })
    const actions = row.querySelector('.actions')
    actions.hidden = false
    actions.replaceChildren(button)
  }
  if (report.mine && report.status === 'OPEN') {
    row.querySelector('.actions').hidden = false
    row.querySelector('.edit').onclick = () => openForm(report)
    row.querySelector('.delete').hidden = !report.canDelete
    row.querySelector('.delete').onclick = () => {
      deletingId = report.id
      select('#delete-detail').textContent = report.title + ' will be removed permanently.'
      select('#confirm .problem').textContent = ''
      confirmDelete.showModal()
    }
  }
  if (report.mine && report.type==='LOST' && report.status==='OPEN' && report.review==='APPROVED') {
    const button = control('Mark recovered',()=>{
      const box=select('#recover')
      select('#recover-text').textContent='Close '+report.title+' ('+report.code+') after you get it back. This stops match suggestions for it.'
      select('#recover .problem').textContent=''
      select('#recovered').onclick=()=>submit(box,()=>request('/api/reports/'+report.id+'/recover','PATCH',{rev:report.rev}),'Report closed as recovered.')
      box.showModal()
    })
    row.querySelector('.actions').append(button)
  }
  if (isProfessor && report.review === 'PENDING') {
    const actions = row.querySelector('.actions')
    actions.hidden = false
    const reject = control('Reject report',()=>decide(report,'REJECT',true))
    reject.className = 'delete'
    actions.replaceChildren(control('Approve report',()=>decide(report,'APPROVE',true)),reject)
  }
  if (report.history?.length) row.querySelector('article').append(timeline(report.history))
  results.append(row)
}

function timestamp(at) {
  return new Date(at).toLocaleString('en-GB',{dateStyle:'medium',timeStyle:'short'})
}

function timeline(events) {
  const box=element('details','','timeline')
  box.append(element('summary','History ('+events.length+')'))
  for (const e of events) box.append(element('p',timestamp(e.at)+' · '+e.action+(e.reason ? ' — '+e.reason : '')))
  return box
}

const refreshWarning = 'Cannot refresh. Check the server.'
async function summary() {
  const key = ++latestSummary
  const data = await request('/api/dashboard')
  if (key!==latestSummary) return
  if (select('#notice').textContent === refreshWarning) select('#notice').textContent = ''
  dashboard = data
  const stats=select('#stats')
  stats.replaceChildren()
  for (const [label,value] of Object.entries(data.stats)) {
    const node=element('div','')
    node.append(element('strong',value),element('span',label))
    stats.append(node)
  }
  const unread=data.alerts.filter(a=>a.at>data.readAt).length
  select('[data-view=alerts]').textContent='Notifications'+(unread?' ('+unread+')':'')
  select('[data-view=alerts]').classList.toggle('unread',!!unread)
  if (isProfessor) select('[data-view=review]').textContent='Review reports'+(data.pending?' ('+data.pending+')':'')
  if (view==='alerts') showAlerts()
}

function showAlerts() {
  const {alerts,readAt}=dashboard
  resetList(alerts.length,'notification','No updates yet. New activity will appear here.')
  select('#read').hidden=!alerts.some(a=>a.at>readAt)
  for (const a of alerts) {
    const card=element('section','','claim-card alert')
    const details=element('div','')
    details.append(element('h3',a.message+' · '+a.title),element('p',a.code+' · '+timestamp(a.at),'hint'))
    if (a.reason) details.append(element('p',a.reason,'review-note'))
    if (a.at>readAt) card.classList.add('fresh')
    const target = a.target==='review' && !['Report submitted','Report edited and resubmitted'].includes(a.message) ? 'all' : a.target
    const button=control('View '+({all:'items',review:'reports',mine:'my reports',claims:'claims',matches:'matches'}[target]),()=>chooseView(target))
    button.className='cancel'
    card.append(details,button)
    results.append(card)
  }
}

function resetList(count,noun,empty) {
  select('#total').textContent=count+' '+(count===1?noun:noun==='match'?'matches':noun+'s')
  results.replaceChildren()
  results.classList.toggle('empty',!count)
  if (!count) results.textContent=empty
}

async function showReports() {
  const current=++latestSearch
  results.replaceChildren()
  select('#total').textContent='Loading…'
  const search=['all','LOST','FOUND','mine'].includes(view)
  select('.hero').hidden=!search
  select('#clear').hidden=!search
  select('#read').hidden=true
  select('#api').hidden=!search
  select('#samples').hidden=isProfessor || !['all','FOUND'].includes(view)
  select('#samples').textContent=samples?'Hide sample items':'Show sample items'
  await summary()
  if (current!==latestSearch || view==='alerts') return
  if (view==='claims') return showClaims(current)
  const params=new URLSearchParams(new FormData(filters))
  if (view==='mine') params.set('mine','true')
  if (['LOST','FOUND'].includes(view)) params.set('type',view)
  params.set('samples',String(samples && !isProfessor && ['all','FOUND'].includes(view)))
  const url='/api/reports?'+params
  const data=await request(url)
  if (current!==latestSearch) return
  select('#api').href=url
  if (view==='matches') {
    const pairs=dashboard.matches.map(pair=>[data.reports.find(r=>r.id===pair.id),pair])
      .filter(([r])=>r && r.review==='APPROVED' && r.status==='OPEN')
    resetList(pairs.length,'match','No suggestions yet. FindIt compares approved lost and found reports from different students.')
    for (const [item,pair] of pairs) renderItem(item,pair)
    return
  }
  const rows=view==='review' ? data.reports.filter(r=>r.review==='PENDING') : data.reports
  let empty='No matches. Try a different search or clear the filters.'
  if (view==='review') empty='All caught up. New and edited student reports will appear here.'
  else if (!params.get('q') && !params.get('locationId') && !params.get('categoryId')) {
    empty=isProfessor ? 'No reports in this section.' : 'No items here yet. Choose “+ Report item” to add one.'
  }
  resetList(rows.length,'report',empty)
  for (const row of rows) renderItem(row)
}

select('#samples').onclick=()=>{ samples=!samples; showReports().catch(showError) }
select('#refresh').onclick=()=>showReports().catch(showError)
select('#read').onclick=async()=>{
  try {
    await request('/api/dashboard/read','PATCH',{at:dashboard.alerts[0].at})
    await summary()
  } catch (e) {showError(e)}
}

function showError(error) {
  select('main').hidden = false
  select('#total').textContent = 'Could not load reports'
  results.textContent = error.message
}

function chooseView(next, message = '') {
  view = next
  filters.reset()
  select('#notice').textContent = message
  for (const button of document.querySelectorAll('nav button')) {
    button.setAttribute('aria-pressed', String(button.dataset.view === view))
  }
  showReports().catch(showError)
}
for (const button of document.querySelectorAll('nav button')) {
  button.onclick = () => chooseView(button.dataset.view)
}
filters.onsubmit = event => {
  event.preventDefault()
  select('#notice').textContent = ''
  showReports().catch(showError)
}
select('#clear').onclick = () => chooseView(view)

// One form handles both creation and editing.
function openForm(report) {
  editingId = report?.id
  form.reset()
  select('#editor-title').textContent = report ? 'Edit report' : 'Report an item'
  select('#save').textContent = report ? 'Save changes' : 'Post report'
  select('#editor .problem').textContent = ''
  const today = new Date().toLocaleDateString('sv-SE')
  select('.remove-photo').hidden = !report?.hasPhoto
  form.elements.eventDate.max = today
  form.elements.eventDate.value = today
  form.elements.type.value = view === 'FOUND' ? 'FOUND' : 'LOST'
  if (report) {
    for (const key of ['type','title','description','categoryId','locationId','eventDate']) {
      form.elements[key].value = report[key]
    }
  }
  editor.showModal()
  form.elements.title.focus()
}
select('#new').onclick = () => openForm()
for (const dialog of document.querySelectorAll('dialog')) {
  dialog.querySelector('.cancel').onclick = () => dialog.close()
  dialog.oncancel = event => { if (dialog.querySelector('.primary').disabled) event.preventDefault() }
}

async function submit(dialog, action, message, destination = 'mine') {
  const buttons = dialog.querySelectorAll('button')
  buttons.forEach(button => { button.disabled = true })
  try {
    await action()
    dialog.close()
    chooseView(destination, message)
  } catch (error) {
    dialog.querySelector('.problem').textContent = error.message
  } finally {
    buttons.forEach(button => { button.disabled = false })
  }
}

form.onsubmit = event => {
  event.preventDefault()
  const data = new FormData(form)
  if (!data.get('photo').name) data.delete('photo')
  const url = editingId ? '/api/reports/' + editingId : '/api/reports'
  submit(editor, () => request(url, editingId ? 'PATCH' : 'POST', data),
    editingId ? 'Changes sent for review.' : 'Submitted for professor review. Track it in My reports.')
}
select('#remove').onclick = () =>
  submit(confirmDelete, () => request('/api/reports/' + deletingId, 'DELETE'), 'Report deleted.')

select('#logout').onclick = async () => {
  try {
    await request('/api/auth/logout', 'POST')
    window.location.replace('/login.html')
  } catch (error) {
    showError(error)
  }
}
window.addEventListener('pageshow', event => {
  if (event.persisted) window.location.reload()
})

async function start() {
  const { user } = await request('/api/auth/me')
  select('#student').textContent = user.name
  loadChoices(await request('/api/options'))
  isProfessor = user.role === 'professor'
  select('#new').hidden = isProfessor
  select('[data-view=mine]').hidden = isProfessor
  select('[data-view=review]').hidden = !isProfessor
  select('[data-view=matches]').hidden = isProfessor
  select('#csv').hidden = !isProfessor
  select('#desk-title').textContent = isProfessor ? 'Professor dashboard' : 'Student dashboard'
  select('#desk-info').textContent = isProfessor ? 'Check student reports and verify ownership before handover.' : 'Report a lost or found item and check possible matches.'
  if (isProfessor) select('[data-view=claims]').textContent = 'Review claims'
  if (isProfessor) document.body.classList.add('professor')
  setInterval(()=>{
    if (!document.hidden && !select('dialog[open]')) summary().catch(()=>{select('#notice').textContent=refreshWarning})
  },15000)
  select('#new').disabled = false
  select('main').hidden = false
  if (!isProfessor && new URLSearchParams(location.search).get('bag') === '1') {
    const { reports } = await request('/api/reports?mine=true')
    history.replaceState(null, '', '/')
    if (reports.some(r => r.type === 'LOST' && r.title.toLowerCase() === 'black bag')) {
      chooseView('mine', 'Your black bag report is already saved. Choose Edit to change it.')
      return
    }
    chooseView('mine')
    openForm()
    select('#editor-title').textContent = 'Report your black bag'
    form.elements.type.value = 'LOST'
    form.elements.title.value = 'Black bag'
    form.elements.categoryId.value = '5'
    form.elements.description.value = 'I lost a black bag. Please hand it in to campus lost and found if you find it.'
    form.elements.eventDate.value = ''
    form.elements.locationId.value = ''
    form.elements.locationId.focus()
    return
  }
  chooseView(isProfessor ? 'review' : 'all')
}
start().catch(showError)

function element(tag, text, className = '') {
  const node = document.createElement(tag)
  node.textContent = text
  node.className = className
  return node
}
function control(text, action) {
  const button = element('button', text, 'primary')
  button.type = 'button'
  button.onclick = action
  return button
}
function thumbnail(id, title) {
  const link = element('a','', 'thumbnail')
  link.href = '/api/reports/' + id + '/photo'
  link.target = '_blank'
  link.rel = 'noopener'
  const img = document.createElement('img')
  img.alt = title
  img.loading = 'lazy'
  img.src = link.href
  link.append(img)
  return link
}
function badge(status) {
  const labels = { PENDING:'Pending', APPROVED:'Approved', REJECTED:'Rejected', RETURNED:'Returned', RECOVERED:'Recovered' }
  return element('span', labels[status], 'badge ' + status)
}
select('#claim-form').onsubmit = event => {
  event.preventDefault()
  const proof = select('[name=proof]').value
  submit(select('#claim-box'), () => request('/api/reports/' + claimTarget + '/claim','POST',{proof}),
    'Claim submitted to the campus desk.', 'claims')
}

function decide(item,decision,review=false) {
  const box=select('#decision')
  const field=select('[name=reason]')
  const verb={APPROVE:'Approve',REJECT:'Reject',RETURN:'Mark returned'}[decision]
  select('#decision-title').textContent=verb+(decision==='RETURN'?'':review?' report':' claim')+'?'
  const hint=review ? (decision==='APPROVE'?'Publish this report to other students.':'Explain what the student should correct.') :
    {APPROVE:'Verify the private detail against the item first.',REJECT:'This will reopen the item for claims.',RETURN:'Confirm only after handing the item to its owner.'}[decision]
  select('#decision-text').textContent=item.title+' · '+item.code+'. '+hint
  field.value=''
  select('#decision .problem').textContent=''
  select('#decide').onclick=()=>{
    const reason=field.value.trim()
    if (reason.length<3) {
      select('#decision .problem').textContent='Give a reason of at least 3 characters.'
      field.focus()
      return
    }
    const data={reason,decision,rev:item.rev}
    if (!review) data.claimId=item.id
    const url='/api/admin/reports/'+(review ? item.id+'/review' : item.reportId+'/decision')
    submit(box,()=>request(url,'PATCH',data),item.code+' · Decision recorded.',review?'review':'claims')
  }
  box.showModal()
  field.focus()
}

function claimRow(c) {
  const card = element('section','','claim-card')
  const heading = element('div','','claim-heading')
  if (c.hasPhoto) heading.append(thumbnail(c.reportId,c.title))
  const details = element('div','')
  details.append(element('h3',c.title),element('p',c.code + ' · Found ' + c.eventDate,'hint'))
  heading.append(details,badge(c.status))
  card.append(heading)
  if (isProfessor) {
    card.append(element('p','Claimant · ' + c.claimant + '    /    Finder · ' + c.finder,'hint'))
    const proof = element('div','','proof')
    proof.append(element('b','Private detail'),element('p',c.proof))
    card.append(proof)
    if (['PENDING','APPROVED'].includes(c.status)) {
      const actions = element('div','','controls')
      const reject = control('Reject',() => decide(c,'REJECT'))
      reject.className = 'cancel'
      actions.append(reject, c.status === 'PENDING'
        ? control('Approve',() => decide(c,'APPROVE'))
        : control('Mark returned',() => decide(c,'RETURN')))
      card.append(actions)
    }
  } else {
    const note = {
      APPROVED:'Visit the campus desk to collect the item.',
      PENDING:'The campus desk will review your private detail.',
      RETURNED:'The campus desk recorded the handover.',
      REJECTED:'The claim was rejected. Check the item and contact the desk if needed.'
    }
    card.append(element('p',note[c.status],'hint'))
  }
  if (c.reason) card.append(element('p','Decision · '+c.reason,'review-note'))
  if (c.history?.length) card.append(timeline(c.history))
  return card
}

async function showClaims(current) {
  const data = await request(isProfessor ? '/api/admin/claims' : '/api/claims')
  if (current !== latestSearch) return
  const priority = { PENDING:0, APPROVED:1, REJECTED:2, RETURNED:2 }
  data.claims.sort((a,b) => priority[a.status] - priority[b.status])
  select('#total').textContent = data.claims.length + (data.claims.length === 1 ? ' claim' : ' claims')
  results.replaceChildren()
  results.classList.toggle('empty',!data.claims.length)
  if (!data.claims.length) results.textContent = isProfessor ? 'No claims submitted yet.' :
    'Open Found and choose Claim item on a report posted by another student.'
  for (const claim of data.claims) results.append(claimRow(claim))
}
