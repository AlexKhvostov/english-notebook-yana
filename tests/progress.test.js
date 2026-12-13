import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createProgressStore, storageKey } from '../src/progressStore.js'
import { interestSummary } from '../src/profileSummary.js'

const catalogs = {words:[{id:'tea',initialStage:'new'}, {id:'water',initialStage:'new'}], patterns:[{id:'tea',initialStage:'new'}]}
function fixture(initial) {
  const data = new Map(initial ? [[storageKey, JSON.stringify(initial)]] : [])
  const storage = {getItem:key => data.get(key) || null, setItem:(key,value) => data.set(key,value)}
  const store = createProgressStore(storage,catalogs)
  store.initialize()
  return {store, storage, data}
}

test('old archives and working items survive migration and later content defaults', () => {
  const {store, storage} = fixture({version:1,words:{tea:'archived'},patterns:{tea:'working'}})
  assert.equal(store.read().words.tea, 'archived')
  assert.equal(store.read().patterns.tea, 'working')
  assert.equal(store.read().words.water, 'new')
  assert.equal(store.read().direction, 'en-ru')
  const next = createProgressStore(storage,{...catalogs,words:[{id:'tea',initialStage:'new'},{id:'coffee',initialStage:'new'}]})
  assert.equal(next.initialize().words.tea,'archived')
  assert.equal(next.read().words.water,'new')
  assert.equal(next.read().words.coffee,'new')
})

test('a miss breaks the consecutive series; five new successes unlock manual archive', () => {
  const {store} = fixture()
  for(let i=0;i<4;i++) store.record('words','tea',true)
  assert.throws(()=>store.setStage('words','tea','archived'),/пять/)
  store.record('words','tea',false)
  for(let i=0;i<4;i++) store.record('words','tea',true)
  assert.throws(()=>store.setStage('words','tea','archived'),/пять/)
  store.record('words','tea',true)
  assert.deepEqual(store.read().recall.words.tea,{streak:5,remembered:9,forgotten:1})
  assert.equal(store.read().words.tea,'new')
  assert.equal(store.setStage('words','tea','archived').words.tea,'archived')
  assert.equal(store.record('words','tea',false).snapshot.words.tea,'archived')
})

test('real lesson updates activate seeded new cards without resetting personal choices', () => {
  const {store,storage} = fixture()
  store.setStage('words','water','working')
  const legacy=JSON.parse(storage.getItem(storageKey))
  legacy.patterns.tea='archived'
  storage.setItem(storageKey,JSON.stringify(legacy))
  const taught = {words:catalogs.words.map(item=>({...item,status:'в работе',initialStage:'new'})),
    patterns:[{id:'tea',status:'в работе',initialStage:'new'}]}
  const next=createProgressStore(storage,taught).initialize()
  assert.equal(next.words.tea,'working')
  assert.equal(next.words.water,'working')
  assert.equal(next.patterns.tea,'archived')
  assert.deepEqual(next.recall,{words:{},patterns:{}})
})

test('directions share a series; catalogs are separate; interleaved tab writes are retained', () => {
  const {store,storage} = fixture()
  const otherTab = createProgressStore(storage,catalogs)
  store.record('words','tea',true)
  otherTab.setDirection('ru-en')
  otherTab.record('patterns','tea',false)
  store.record('words','tea',true)
  const reloaded = createProgressStore(storage,catalogs).initialize()
  assert.equal(reloaded.direction,'ru-en')
  assert.equal(reloaded.recall.words.tea.streak,2)
  assert.equal(reloaded.recall.patterns.tea.forgotten,1)
})

test('undo restores a mistaken attempt without overwriting later changes', () => {
  const {store} = fixture()
  store.record('words','tea',true)
  const miss = store.record('words','tea',false)
  assert.equal(store.undoRecall('words','tea',miss.before,miss.after).recall.words.tea.streak,1)
  const first = store.record('words','tea',true)
  store.record('words','tea',true)
  assert.throws(()=>store.undoRecall('words','tea',first.before,first.after),/новые отметки/)
})

test('corrupt or blocked storage does not silently erase existing data', () => {
  const {data,storage} = fixture()
  data.set(storageKey,'broken json')
  assert.throws(()=>createProgressStore(storage,catalogs).initialize())
  assert.equal(data.get(storageKey),'broken json')
  const {store,storage:blocked} = fixture()
  const before=blocked.getItem(storageKey)
  blocked.setItem=()=>{throw new Error('Storage blocked')}
  assert.throws(()=>store.record('words','tea',true),/blocked/)
  assert.equal(blocked.getItem(storageKey),before)
})

test('interest statistics count actual lessons once per interest and exclude demos', () => {
  const lessons=[{demo:true, interests:['Кино']},{interests:['Кино','кино']},{interests:['Кино','Музыка']},{}]
  assert.deepEqual(interestSummary(lessons,['Кино','Музыка','Книги']),[
    {name:'Кино',count:2},{name:'Музыка',count:1},{name:'Книги',count:0},
  ])
})
