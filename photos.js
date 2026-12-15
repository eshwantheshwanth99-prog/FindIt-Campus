const multer = require('multer')
const sharp = require('sharp')
const { randomUUID } = require('node:crypto')
const { createReadStream } = require('node:fs')
const fs = require('node:fs/promises')
const { pipeline } = require('node:stream/promises')
const path = require('node:path')
const os = require('node:os')
let folder, temporary

async function open(test, mode) {
  temporary = test
  folder = test ? await fs.mkdtemp(path.join(os.tmpdir(), 'findit-')) : path.join(__dirname,'uploads',mode)
  await fs.mkdir(folder,{ recursive:true, mode:0o700 })
}
async function close() {
  if (temporary && folder) await fs.rm(folder,{recursive:true,force:true})
  folder = undefined
}
const parse = multer({ storage:multer.memoryStorage(),
  limits:{fileSize:5*1024*1024,files:1,fields:8,fieldSize:4096} }).single('photo')
function upload(req,res,next) {
  parse(req,res,error => {
    if (!error) return next()
    if (error.code === 'LIMIT_FILE_SIZE') return res.status(413).json({error:'Choose a photo under 5 MB.'})
    res.status(400).json({error:'Attach one photo and check the form fields.'})
  })
}
async function save(file) {
  let bytes
  try {
    const image = sharp(file.buffer,{limitInputPixels:25000000,failOn:'error'})
    const info = await image.metadata()
    if (!['jpeg','png'].includes(info.format) || file.mimetype !== 'image/'+info.format) throw new Error()
    bytes = await image.rotate().resize(1200,1200,{fit:'inside',withoutEnlargement:true})
      .flatten({background:'#ffffff'}).jpeg({quality:84}).toBuffer()
  } catch {
    throw Object.assign(new Error(),{photoMessage:'Choose a valid JPEG or PNG up to 25 megapixels.'})
  }
  const name=randomUUID()+'.jpg'
  await fs.writeFile(path.join(folder,name),bytes,{flag:'wx',mode:0o600})
  return name
}
const safe = name => typeof name==='string' && /^[a-f0-9-]{36}\.jpg$/.test(name)
async function remove(name) {
  if (safe(name)) await fs.rm(path.join(folder,name),{force:true})
    .catch(err=>console.error('Photo cleanup failed',err.code))
}
async function send(req,res) {
  const name=req.record?.photo
  if (!safe(name)) return res.status(404).json({error:'No photo available.'})
  const file=path.join(folder,name)
  try {await fs.access(file)} catch {return res.status(404).json({error:'Photo unavailable.'})}
  res.type('jpeg').set('X-Content-Type-Options','nosniff')
  await pipeline(createReadStream(file),res)
}
module.exports={open, close, upload, save, remove, send}
