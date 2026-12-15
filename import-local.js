// Copy compatible earlier SQLite data. The source is opened read-only.
// Only a new destination (possibly already containing professor accounts) is accepted.
const {DatabaseSync}=require('node:sqlite')
const fs=require('node:fs')
const path=require('node:path')
const {randomUUID}=require('node:crypto')
const store=require('./report-store')
const {getOptions}=require('./database')
const {locations,categories}=getOptions()
const copied=[]
async function main(){
  if (!process.argv[2]) throw Error('Supply the earlier project folder containing package.json.')
  let source=path.resolve(process.argv[2])
  if (!fs.existsSync(path.join(source,'.findit-local','accounts.sqlite'))) source=path.join(source,'FindIt')
  const oldFile=path.join(source,'.findit-local','accounts.sqlite')
  if (!fs.existsSync(oldFile)) throw Error('No compatible SQLite accounts found. Check the old project folder.')
  const dest=path.join(__dirname,'.findit-local','accounts.sqlite')
  if (!fs.existsSync(dest)) throw Error('First launch Campus once, save the professor password and stop the server.')
  if (fs.realpathSync(oldFile)===fs.realpathSync(dest)) throw Error('Choose a different source folder.')
  const old=new DatabaseSync(oldFile,{readOnly:true})
  const db=new DatabaseSync(dest)
  try {
    await store.open(db)
    db.exec('BEGIN IMMEDIATE')
    if (db.prepare("SELECT 1 FROM users WHERE role!='professor'").get() || db.prepare("SELECT 1 FROM item_reports").get())
      throw Error('Campus already contains students or reports. Import cancelled to protect your data.')
    const students=old.prepare("SELECT id,name,email,passwordHash FROM users WHERE role='student'").all()
    if (!students.length) throw Error('No student accounts to import.')
    const write=db.prepare("INSERT INTO users(id,name,email,passwordHash,role) VALUES(?,?,?,?,'student')")
    for (const u of students) write.run(u.id,u.name,u.email,u.passwordHash)
    const rows=old.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='item_reports'").get()
      ? old.prepare('SELECT * FROM item_reports ORDER BY createdAt').all() : []
    for (const r of rows) {
      if (!locations.some(l=>l.id===r.locationId) || !categories.some(c=>c.id===r.categoryId))
        throw Error('Unsupported location or category. Import cancelled.')
      const claims=JSON.parse(r.claims || '[]')
      if (!Array.isArray(claims)) throw Error('Incompatible claims.')
      let photo=null
      if (r.photo) {
        if (!/^[a-f0-9-]{36}\.jpg$/.test(r.photo)) throw Error('Incompatible photo name.')
        const src=path.join(source,'uploads','SQLite',r.photo)
        if (!fs.lstatSync(src).isFile()) throw Error('Unsupported photo.')
        photo=randomUUID()+'.jpg'
        const out=path.join(__dirname,'uploads','SQLite',photo)
        fs.copyFileSync(src,out,fs.constants.COPYFILE_EXCL)
        copied.push(out)
      }
      const serial=db.prepare("UPDATE counters SET value=value+1 WHERE name='reports' RETURNING value").get().value
      const history=[{at:Date.now(),action:'Report imported for review',by:r.authorId,reason:''}]
      db.prepare(`INSERT INTO item_reports(id,authorId,type,title,description,eventDate,locationId,categoryId,createdAt,
        photo,claims,review,serial,history) VALUES(?,?,?,?,?,?,?,?,?,?,?,'PENDING',?,?)`).run(
        r.id,r.authorId,r.type,r.title,r.description,r.eventDate,r.locationId,r.categoryId,r.createdAt,
        photo,JSON.stringify(claims),serial,JSON.stringify(history))
    }
    db.exec('COMMIT')
    console.log('Imported',students.length,'students and',rows.length,'reports. Open Review reports as Professor.')
  } catch (e) {
    if (db.isTransaction) db.exec('ROLLBACK')
    for (const file of copied) fs.rmSync(file,{force:true})
    throw e
  } finally {old.close();db.close()}
}
main().catch(e=>{console.error('Import stopped.',e.message);process.exitCode=1})
