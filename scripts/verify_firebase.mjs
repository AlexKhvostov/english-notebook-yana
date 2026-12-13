// Explicit integration test: writes only /verification, never learner /progress.
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { createFirebaseTransport, parseConnection } from '../src/firebaseProgress.js'

const configPath=process.argv[2]
if(!configPath)throw Error('Укажи путь к приватной локальной конфигурации Яны')
const raw=JSON.parse(await readFile(configPath,'utf8'))
const connection=parseConnection(JSON.stringify(raw))
const publicURL=connection.databaseURL+'/progress.json'
const initial=await fetch(publicURL,{cache:'no-store'})
assert.equal(initial.status,200)
const before=await initial.text()
const transport=createFirebaseTransport({connection,path:'verification'})
const prefix='qa-'+crypto.randomUUID()
const itemId='probe-'+prefix
const event=(suffix,fields)=>({id:prefix+'-'+suffix,at:Date.now(),group:'words',itemId,...fields})
const seed=event('seed',{action:'seed',stage:'working',streak:0,last:null})
await transport.exchange([seed])
const successes=Array.from({length:5},(_,i)=>event('yes-'+i,{action:'recall',remembered:true,autoArchive:true}))
const saved=await transport.exchange(successes)
assert.equal(saved.items.words[itemId].stage,'archived')
assert.equal(saved.items.words[itemId].remembered,5)
const retry=await transport.exchange(successes)
assert.equal(retry.revision,saved.revision)
const missed=await transport.exchange([event('no',{action:'recall',remembered:false,autoArchive:true})])
assert.equal(missed.items.words[itemId].stage,'working')
assert.equal(missed.items.words[itemId].streak,0)
assert.equal(missed.items.words[itemId].forgotten,1)
assert.equal((await fetch(connection.databaseURL+'/verification.json')).status,401)
const forbidden=await fetch(connection.databaseURL+'/verification.json',{method:'PUT',headers:{'Content-Type':'application/json'},body:'{"probe":true}'})
assert.ok([401,403].includes(forbidden.status))
const final=await fetch(publicURL,{cache:'no-store'})
assert.equal(await final.text(),before,'/progress changed during verification; check for concurrent real practice')
console.log(JSON.stringify({projectId:raw.projectId,checkedAt:new Date().toISOString(),
  verificationWrite:true,fifthArchives:true,missResets:true,retryNoDuplicate:true,
  privateVerification:true,unauthorizedWriteDenied:true,publicRead:true,progressUnchanged:true,progressInitiallyEmpty:JSON.parse(before)===null}))
