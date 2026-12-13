import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createProgressStore, storageKey } from '../src/progressStore.js'
import { swipeDecision, workingWordIds } from '../src/swipeRound.js'

const words = [{id:'tea',initialStage:'new'},{id:'water',initialStage:'new'},{id:'coffee',initialStage:'new'}]
function setup() {
  const data = new Map()
  const storage = {getItem:key=>data.get(key)||null, setItem:(key,value)=>data.set(key,value)}
  const store = createProgressStore(storage,{words,patterns:[]})
  store.initialize(); store.setStage('words','tea','working')
  return {store,storage}
}
test('rounds include each working word once, excluding new and archived words',()=>{
  const stages={tea:'working',water:'new',coffee:'archived'}
  assert.deepEqual(workingWordIds(words,w=>stages[w.id]),['tea'])
  stages.water='working'
  const round=workingWordIds(words,w=>stages[w.id],()=>.5)
  assert.equal(new Set(round).size,2)
  assert.deepEqual([...round].sort(),['tea','water'])
  assert.deepEqual(workingWordIds(words,()=> 'new'),[])
})
test('fifth shared success archives atomically; list scoring remains manual',()=>{
  const {store,storage}=setup()
  for(let i=0;i<4;i++)store.record('words','tea',true)
  const result=store.recordSwipe('tea',true)
  assert.equal(result.archived,true)
  assert.equal(result.snapshot.words.tea,'archived')
  assert.equal(result.after.streak,5)
  const persisted=JSON.parse(storage.getItem(storageKey))
  assert.equal(persisted.words.tea,'archived')
  assert.equal(persisted.recall.words.tea.remembered,5)
  assert.throws(()=>store.recordSwipe('tea',true),/не в работе/)
})
test('a left swipe resets the streak and is visible to the ordinary list store',()=>{
  const {store,storage}=setup()
  for(let i=0;i<3;i++)store.recordSwipe('tea',true)
  store.recordSwipe('tea',false)
  const reloaded=createProgressStore(storage,{words,patterns:[]}).initialize()
  assert.deepEqual(reloaded.recall.words.tea,{streak:0,remembered:3,forgotten:1})
  assert.equal(reloaded.words.tea,'working')
  assert.throws(()=>store.recordSwipe('water',true),/не в работе/)
})
test('failed storage cannot archive a card without recording its result, or vice versa',()=>{
  const {store,storage}=setup()
  for(let i=0;i<4;i++)store.recordSwipe('tea',true)
  const before=storage.getItem(storageKey)
  storage.setItem=()=>{throw new Error('Quota exceeded')}
  assert.throws(()=>store.recordSwipe('tea',true),/Quota/)
  assert.equal(storage.getItem(storageKey),before)
})
test('gesture direction ignores taps, vertical scrolling and small slow drags',()=>{
  assert.equal(swipeDecision(3,0,10,360),null)
  assert.equal(swipeDecision(30,80,100,360),null)
  assert.equal(swipeDecision(25,1,1000,360),null)
  assert.equal(swipeDecision(110,3,1000,360),true)
  assert.equal(swipeDecision(-110,3,1000,360),false)
  assert.equal(swipeDecision(30,1,120,360),true)
  assert.equal(swipeDecision(-30,1,120,360),false)
})
