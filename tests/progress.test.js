import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createProgressStore, progressKey, legacyKey } from '../src/progressStore.js'
import { interestSummary } from '../src/profileSummary.js'

const catalogs={words:[{id:'tea',initialStage:'new'},{id:'water',initialStage:'new'}],patterns:[{id:'tea',initialStage:'new'}]}
function fixture(initial) {
  const data=new Map(initial?[[legacyKey,JSON.stringify(initial)]]:[])
  const storage={getItem:key=>data.get(key)||null,setItem:(key,value)=>data.set(key,value)}
  const options={storage,catalogs}
  const store=createProgressStore(options);store.initialize()
  return {store,storage,data,options}
}
const projected=store=>store.project(store.read())
const item=(store,group='words',id='tea')=>projected(store).items[group][id]
const recall=(store,remembered,group='words')=>store.record({group,itemId:'tea',action:'recall',remembered,autoArchive:false})

test('migration preserves archive, totals, capped series, direction and original backup',()=>{
  const legacy={version:1,words:{tea:'archived'},patterns:{tea:'working'},direction:'ru-en',recall:{words:{tea:{streak:7,remembered:12,forgotten:2}}}}
  const {store,storage}=fixture(legacy)
  assert.deepEqual(item(store),{stage:'archived',streak:5,last:'remembered',remembered:12,forgotten:2,updatedAt:0})
  assert.equal(store.read().direction,'ru-en')
  assert.equal(item(store,'patterns').stage,'working')
  assert.deepEqual(JSON.parse(storage.getItem(legacyKey)),legacy)
  const next=createProgressStore({storage,catalogs:{...catalogs,words:[{id:'tea',initialStage:'new'},{id:'coffee',initialStage:'new'}]}})
  next.initialize()
  assert.equal(item(next).stage,'archived')
  assert.equal(projected(next).items.words.water.stage,'new')
  assert.equal(projected(next).items.words.coffee.stage,'new')
})

test('a miss breaks the consecutive series; list scoring leaves archive manual',()=>{
  const {store}=fixture()
  for(let i=0;i<4;i++)recall(store,true)
  recall(store,false)
  for(let i=0;i<4;i++)recall(store,true)
  store.record({group:'words',itemId:'tea',action:'stage',stage:'archived'})
  assert.equal(item(store).stage,'archived')
  recall(store,true)
  assert.equal(item(store).remembered,9)
  assert.equal(item(store).forgotten,1)
  assert.equal(item(store).streak,5)
  store.record({group:'words',itemId:'tea',action:'stage',stage:'archived'})
  assert.equal(item(store).stage,'archived')
  recall(store,false)
  assert.equal(item(store).stage,'archived')
})

test('manual archive at zero streak survives acknowledgement for words and patterns without adding wins',()=>{
  const {store,options}=fixture()
  for(const group of ['words','patterns'])store.record({group,itemId:'tea',action:'stage',stage:'archived'})
  const state=store.read(),remote=store.project(state)
  remote.revision=1
  store.acknowledge(remote,state.pending.map(event=>event.id),'yana')
  const reload=createProgressStore(options)
  for(const group of ['words','patterns']) {
    assert.equal(item(reload,group).stage,'archived')
    assert.equal(item(reload,group).streak,0)
    assert.equal(item(reload,group).remembered,0)
  }
})

test('real lesson updates activate only new cards and retain working and archives',()=>{
  const {store,storage}=fixture({version:1,words:{water:'working'},patterns:{tea:'archived'}})
  const taught={words:catalogs.words.map(value=>({...value,status:'в работе'})),patterns:[{id:'tea',status:'в работе'}]}
  const next=createProgressStore({storage,catalogs:taught});next.initialize()
  assert.equal(item(next).stage,'working')
  assert.equal(item(next,'patterns').stage,'archived')
  assert.equal(projected(next).items.words.water.stage,'working')
})

test('direction is local, catalogs separate, interleaved tab writes retained',()=>{
  const {store,options}=fixture()
  const other=createProgressStore(options)
  recall(store,true)
  other.update(state=>{state.direction='ru-en'})
  recall(other,false,'patterns');recall(store,true)
  const reloaded=createProgressStore(options);reloaded.initialize()
  assert.equal(reloaded.read().direction,'ru-en')
  assert.equal(item(reloaded).streak,2)
  assert.equal(item(reloaded,'patterns').forgotten,1)
})

test('undo restores counts but is rejected after a newer attempt, also on replay',()=>{
  const {store}=fixture()
  recall(store,true)
  const before={streak:1,remembered:1,forgotten:0}
  recall(store,false)
  const after={streak:0,remembered:1,forgotten:1}
  store.record({group:'words',itemId:'tea',action:'undo',before,after})
  assert.equal(item(store).streak,1)
  assert.equal(item(store).forgotten,0)
  recall(store,true)
  store.record({group:'words',itemId:'tea',action:'undo',before,after})
  assert.equal(item(store).streak,2)
  assert.equal(projected(store).recent.at(-1).accepted,false)
})

test('corrupt or blocked storage does not erase data; invalid event is not persisted',()=>{
  const {store,data,storage,options}=fixture()
  data.set(progressKey,'broken json')
  assert.throws(()=>createProgressStore(options).initialize())
  assert.equal(data.get(progressKey),'broken json')
  const next=fixture()
  const before=next.storage.getItem(progressKey)
  assert.throws(()=>next.store.record({group:'words',itemId:'../bad',action:'recall',remembered:true,autoArchive:true}))
  assert.equal(next.storage.getItem(progressKey),before)
  next.storage.setItem=()=>{throw Error('Storage blocked')}
  assert.throws(()=>recall(next.store,true),/blocked/)
  assert.equal(next.storage.getItem(progressKey),before)
})

test('interest statistics count actual lessons once per interest and exclude demos',()=>{
  const lessons=[{demo:true,interests:['Кино']},{interests:['Кино','кино']},{interests:['Кино','Музыка']},{}]
  assert.deepEqual(interestSummary(lessons,['Кино','Музыка','Книги']),[{name:'Кино',count:2},{name:'Музыка',count:1},{name:'Книги',count:0}])
})
