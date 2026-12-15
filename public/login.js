const form = document.querySelector('#credentials')
const message = document.querySelector('#message')
const submit = document.querySelector('#submit')
const change = document.querySelector('#switch')
const bagLink = new URLSearchParams(location.search).get('bag') === '1'
let creating = false
let portal = 'student'
const roles = [...document.querySelectorAll('[data-role]')]
for (const button of roles) button.onclick = () => {
  if (button.disabled || portal === button.dataset.role) return
  portal = button.dataset.role
  for (const b of roles) b.setAttribute('aria-pressed',String(b===button))
  form.reset()
  form.elements.email.placeholder = portal==='student' ? 'student@example.test' : 'professor@findit.test'
  document.querySelector('.switch').hidden = portal==='professor'
  showForm(false)
}

function showForm(register) {
  creating = register
  const prof = portal==='professor'
  document.querySelector('.hint').textContent = prof ? 'Use the professor account created in Terminal.' :
    register ? 'Choose a new password for this local project.' :
    bagLink ? 'Sign in to open your black bag draft.' : 'Post reports and track your claims.'
  document.querySelector('#title').textContent = register ? 'Create student account' : prof ? 'Professor sign in' : 'Student sign in'
  document.querySelector('#name-row').hidden = !register
  form.elements.name.required = register
  form.elements.password.autocomplete = register ? 'new-password' : 'current-password'
  form.elements.password.value = ''
  submit.textContent = register ? 'Create account' : 'Sign in'
  document.querySelector('#question').textContent = register ? 'Already registered?' : 'New to FindIt?'
  change.textContent = register ? 'Sign in' : 'Create account'
  message.textContent = ''
  message.className = ''
}

change.addEventListener('click', () => showForm(!creating))
form.addEventListener('submit', async event => {
  event.preventDefault()
  message.className = ''
  submit.disabled = change.disabled = true
  message.textContent = creating ? 'Creating your account…' : 'Signing in…'
  const details = Object.fromEntries(new FormData(form))
  details.browser = true
  details.portal = portal
  for (const b of roles) b.disabled=true
  try {
    const url = creating ? '/api/auth/register' : '/api/auth/login'
    const response = await fetch(url, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(details)
    })
    const data = await response.json()
    if (!response.ok) {
      message.textContent = data.error
      message.className = 'error'
      return
    }
    form.reset()
    window.location.replace(bagLink ? '/?bag=1' : '/')
  } catch {
    message.textContent = 'Cannot reach FindIt. Check the server and try again.'
    message.className = 'error'
  } finally {
    submit.disabled = change.disabled = false
    for (const b of roles) b.disabled=false
  }
})

showForm(false)
