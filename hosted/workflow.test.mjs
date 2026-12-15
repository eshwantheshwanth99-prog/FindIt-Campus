import app from './worker/index.js'
import assert from 'node:assert/strict'
const m=new Map()
const BUCKET={
  async get(k){const v=m.get(k);return !v?null:{etag:v.etag,body:v.body,httpMetadata:v.httpMetadata,json:async()=>JSON.parse(v.body),text:async()=>v.body}},
  async put(k,body,opts={}){let x=m.get(k);if(opts.onlyIf?.etagMatches && opts.onlyIf.etagMatches!==x?.etag ||opts.onlyIf?.etagDoesNotMatch==='*' && x)return null
  if(typeof body!=='string')body=await new Response(body).arrayBuffer()
  let r={etag:crypto.randomUUID(),body,httpMetadata:opts.httpMetadata};m.set(k,r);return r},async delete(k){m.delete(k)}
}
async function call(id,path,method='GET',body,status=200){
 const headers={origin:'https://unit.test'}
 if(id) headers['oai-authenticated-user-id']=id
 const res=await app.fetch(new Request(headers.origin+path,{method,headers,body:method==='GET'?undefined:body instanceof FormData ? body:JSON.stringify(body)}),{BUCKET})
 const content=await res.text()
 assert.equal(res.status,status,method+' '+path+': '+content.slice(0,80))
 return res.headers.get('content-type')?.includes('json')?JSON.parse(content):content
}
assert.ok((await call('','/')).includes('Sign in with ChatGPT'))
await call('','/classroom','POST',null,401)
const {id}=await call('teacher','/classroom','POST')
assert.equal(id,(await call('teacher','/classroom','POST')).id)
const c='/c/'+id+'/',prof=c+'professor/api/',user=c+'student/api/'
assert.ok((await call('teacher',c+'professor/')).includes('Copy student link'))
await call('A',prof+'auth/me','GET',null,403)
await call('A',user+'admin/claims','GET',null,403)
const fields={title:'Black bag',categoryId:5,locationId:1,eventDate:'2025-01-10',description:'Front zip'}
const lost=await call('A',user+'reports','POST',{...fields,type:'LOST'},201)
assert.equal((await call('B',user+'reports?samples=false')).count,0)
const form=new FormData()
for(const [k,v] of Object.entries({...fields,type:'FOUND'}))form.set(k,v)
form.set('photo',new Blob([new Uint8Array([255,216,255,233,1,20])],{type:'image/jpeg'}),'bag.jpg')
const found=await call('B',user+'reports','POST',form,201)
await call('A',user+'reports/'+found.id+'/photo','GET',null,404)
for(const r of [lost,found])await call('teacher',prof+'admin/reports/'+r.id+'/review','PATCH',{decision:'APPROVE',reason:'Details verified',rev:0})
await call('A',user+'reports/'+found.id+'/photo')
assert.equal((await call('A',user+'dashboard')).matches.length,1)
assert.equal((await call('B',user+'dashboard')).matches[0].id,lost.id)
await call('B',user+'reports/'+found.id+'/claim','POST',{proof:'My own report'},403)
const claim=await call('A',user+'reports/'+found.id+'/claim','POST',{proof:'Small yellow star'},201)
assert.equal((await call('teacher',prof+'admin/claims')).claims[0].proof,'Small yellow star')
assert.equal((await call('B',user+'claims')).claims.length,0)
await call('C',user+'reports/'+found.id+'/claim','POST',{proof:'Another student'},409)
await call('teacher',prof+'admin/reports/'+found.id+'/decision','PATCH',{decision:'RETURN',reason:'Premature handover',rev:2,claimId:claim.id},409)
for(const [decision,rev] of [['APPROVE',2],['RETURN',3]])await call('teacher',prof+'admin/reports/'+found.id+'/decision','PATCH',{decision,reason:'Confirmed',rev,claimId:claim.id})
assert.equal((await call('A',user+'claims')).claims[0].status,'RETURNED')
await call('A',user+'reports/'+lost.id+'/recover','PATCH',{rev:1})
const csv=await call('teacher',prof+'admin/reports.csv')
assert.match(csv,/RECOVERED/)
assert.match(csv,/RETURNED/)
assert.doesNotMatch(csv,/Small yellow star/)
await call('B',user+'admin/reports.csv','GET',null,403)
await call('C',user+'reports/'+found.id+'/claim','POST',{proof:'Too late'},409)
assert.equal((await call('teacher',prof+'dashboard')).stats.Returned,1)
assert.equal((await call('A',user+'dashboard')).matches.length,0)
await call('A',user+'dashboard/read','PATCH',{at:Date.now() },204)
const second=await call('A','/classroom','POST')
assert.equal((await call('A','/c/'+second.id+'/professor/api/reports?samples=false')).count,0)
console.log('Classroom isolation, identity, uploads, matches, claims, CSV and recovery passed')
