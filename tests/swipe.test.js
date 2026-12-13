import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createProgressStore, progressKey } from '../src/progressStore.js'
import { swipeDecision, workingWordIds } from '../src/swipeRound.js'
const words=[{id:'tea',initialStage:'working'},{id:'water',initialStage:'new'},{id:'coffee',initialStage:'new'}]
function setup(){
  const data=new Map()
  const storage={getItem:key=>data.get(key)||null,setItem:(key,value)=>data.set(key,value)}
  const options={storage,catalogs:{words,patterns:[]}}
  const store=createProgressStore(options);store.initialize()
  return {store,storage,options}
}
const item=store=>store.project(store.read()).items.words.tea
const swipe=(store,remembered,session)=>store.record({group:'words',itemId:'tea',action:'recall',remembered,autoArchive:true},session)
test('rounds include every working word once, excluding new and archived',()=>{
  const stages={tea:'working',water:'new',coffee:'archived'}
  assert.deepEqual(workingWordIds(words,word=>stages[word.id]),['tea'])
  stages.water='working'
  assert.deepEqual(workingWordIds(words,word=>stages[word.id],()=>.5).sort(),['tea','water'])
  assert.deepEqual(workingWordIds(words,()=> 'new'),[])
})
test('fifth success archives in the same write as the attempt and next round position',()=>{
  const {store,options}=setup()
  for(let i=0;i<4;i++)swipe(store,true)
  const session={version:1,ids:['tea','water'],index:1,completed:1,successes:1,archived:1}
  swipe(store,true,session)
  const reload=createProgressStore(options)
  assert.equal(item(reload).stage,'archived')
  assert.equal(item(reload).streak,5)
  assert.equal(item(reload).remembered,5)
  assert.deepEqual(reload.read().session,session)
})
test('left swipe resets series after reload and remains queued while offline',()=>{
  const {store,options}=setup()
  for(let i=0;i<3;i++)swipe(store,true)
  swipe(store,false)
  const reload=createProgressStore(options)
  assert.equal(item(reload).streak,0)
  assert.equal(item(reload).remembered,3)
  assert.equal(item(reload).forgotten,1)
  assert.equal(item(reload).stage,'working')
  assert.equal(reload.read().pending.filter(event=>event.action==='recall').length,4)
})
test('failed storage cannot advance session without saving the attempt or archive',()=>{
  const {store,storage}=setup()
  for(let i=0;i<4;i++)swipe(store,true)
  const before=storage.getItem(progressKey)
  storage.setItem=()=>{throw Error('Quota exceeded')}
  assert.throws(()=>swipe(store,true,{index:1}),/Quota/)
  assert.equal(storage.getItem(progressKey),before)
})
test('gesture decision ignores taps, vertical gestures and small slow drags',()=>{
  assert.equal(swipeDecision(3,0,10,360),null)
  assert.equal(swipeDecision(30,80,100,360),null)
  assert.equal(swipeDecision(25,1,1000,360),null)
  assert.equal(swipeDecision(110,3,1000,360),true)
  assert.equal(swipeDecision(-110,3,1000,360),false)
  assert.equal(swipeDecision(30,1,120,360),true)
})
