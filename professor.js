// Local terminal only. The server never exposes this command as an HTTP route.
const accounts = require('./accounts')
async function main() {
  const [action,email] = process.argv.slice(2).filter(x => x !== '--local')
  if (!['add','reset'].includes(action) || (action === 'add' && !email))
    throw Error('Use add EMAIL, or reset [EMAIL].')
  await accounts.open()
  const data = await accounts.provision(email?.trim().toLowerCase(),action==='reset')
  if (!data.password) throw Error('Professor already exists. Use reset to change the password.')
  console.log('Professor email:',data.email)
  console.log('Professor password:',data.password)
  console.log('Save this password privately. It is displayed only once.')
}
main().catch(e=>{console.error(e.message); process.exitCode=1}).finally(()=>accounts.close())
