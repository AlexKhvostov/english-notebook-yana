import { computed, reactive, ref } from 'vue'
import { catalogs } from './data.js'
import firebase from '../content/firebase.json'
import { createProgressStore, progressKey, recallTarget } from './progressStore.js'
import { parseConnection, createFirebaseTransport } from './firebaseProgress.js'

export { recallTarget }
const connectionKey='english-notebook-yana.firebase-device.v1'
// Production always uses /progress. Only an explicit local dev run can use the private test branch.
const progressPath=import.meta.env.DEV && import.meta.env.VITE_PROGRESS_PATH==='verification'?'verification':'progress'
export const studyStages=[{id:'new',label:'Новые'},{id:'working',label:'В работе'},{id:'archived',label:'Архив'}]
export const progressError=ref('')
export const syncState=reactive({connected:false,pending:0,busy:false,lastSync:0,error:''})
const progress=reactive({items:{words:{},patterns:{}},direction:'en-ru',session:null})
let timer
let transport
let connection
const store=createProgressStore({storage:localStorage,catalogs,changed:refresh})
function refresh(state,projected) {
  progress.items=projected.items
  progress.session=state.session
  progress.direction=state.direction
  syncState.pending=state.pending.length
  syncState.lastSync=state.lastSync
}
function attempt(action) {
  try { const result=action();progressError.value='';scheduleSync();return result ?? true }
  catch(error) { progressError.value=error.message || 'Не удалось сохранить отметку. Проверь хранилище браузера.';return false }
}
try { store.initialize() }
catch { progressError.value='Личные отметки не удалось прочитать. Прежние данные не перезаписаны.' }
const known=(tab,item)=>catalogs[tab]?.some(record=>record.id===item.id)
export function itemStage(tab,item) {return progress.items[tab][item.id]?.stage || item.initialStage || (item.status==='новая'?'new':'working')}
export function recallResult(tab,item) {return progress.items[tab][item.id] || {streak:0,last:null}}
export function itemRecall(tab,item) {
  const value=progress.items[tab][item.id]
  return value?{streak:value.streak,remembered:value.remembered,forgotten:value.forgotten}:{streak:0,remembered:0,forgotten:0}
}
export const trainingDirection=computed(()=>progress.direction)
export const setTrainingDirection=direction=>attempt(()=>{
  if(!['en-ru','ru-en'].includes(direction))throw Error('Неизвестное направление')
  return store.update(state=>{state.direction=direction})
})
export function setItemStage(tab,item,stage,restore=false) {
  if (!known(tab,item) || !studyStages.some(value=>value.id===stage)) return false
  if (stage==='archived' && !restore && itemStage(tab,item)!=='archived' && recallResult(tab,item).streak<5) {
    progressError.value='Для архива нужно вспомнить запись пять раз подряд.'
    return false
  }
  return attempt(()=>store.record({group:tab,itemId:item.id,action:restore?'restore':'stage',stage}))
}
export function recordRecall(tab,item,remembered,{autoArchive=false,session}={}) {
  if (!known(tab,item) || typeof remembered!=='boolean') return false
  return attempt(()=>{
    if(autoArchive && (tab!=='words' || itemStage(tab,item)!=='working'))throw Error('Слово уже не в работе. Начни новый круг.')
    const before=itemRecall(tab,item)
    store.record({group:tab,itemId:item.id,action:'recall',remembered,autoArchive},session)
    return {before,after:itemRecall(tab,item),archived:autoArchive && itemStage(tab,item)==='archived'}
  })
}
export const recordSwipe=(item,remembered,session)=>recordRecall('words',item,remembered,{autoArchive:true,session})
export const undoRecall=(tab,item,before,after)=>attempt(()=>{
  if(!known(tab,item))throw Error('Запись не найдена')
  if(JSON.stringify(itemRecall(tab,item))!==JSON.stringify(after))throw Error('После этой попытки уже появились новые отметки. Отменить её нельзя.')
  return store.record({group:tab,itemId:item.id,action:'undo',before,after})
})
export function restoreItemStage(tab,item,stage) {
  if (!known(tab,item) || !studyStages.some(value=>value.id===stage)) return false
  return attempt(()=>store.record({group:tab,itemId:item.id,action:'restore',stage}))
}
export function getSwipeSession() {return progress.session}
export function saveSwipeSession(session) {return attempt(()=>store.update(state=>{state.session=session}))}
const binding=value=>value.databaseURL+'/'+value.uid+(progressPath==='verification'?'/verification':'')
function useConnection(value) {
  connection=value
  transport=createFirebaseTransport({connection:value,path:progressPath,onToken:next=>{if(connection===value)localStorage.setItem(connectionKey,JSON.stringify(next))}})
  syncState.connected=true
}
export async function connectProgress(code) {
  if(syncState.busy)throw Error('Дождись завершения сохранения.')
  const value=parseConnection(code,firebase)
  const state=store.read()
  if (state.binding && state.binding!==binding(value)) throw Error('На устройстве уже другой блокнот. Его отметки не смешиваем.')
  await createFirebaseTransport({connection:value,path:progressPath}).exchange([])
  localStorage.setItem(connectionKey,JSON.stringify(value))
  useConnection(value)
  await syncProgress()
  if(syncState.error)throw Error(syncState.error)
}
export function disconnectProgress() {
  localStorage.removeItem(connectionKey)
  connection=null
  transport=null
  syncState.connected=false
  syncState.error=''
  clearTimeout(timer)
}
function scheduleSync(delay=700) {
  if (!transport) return
  clearTimeout(timer)
  timer=setTimeout(()=>syncProgress(),delay)
}
export async function syncProgress() {
  if (!transport || syncState.busy) return
  syncState.busy=true
  syncState.error=''
  const active=transport
  const identity=binding(connection)
  const synchronize=async()=>{
    const state=store.read()
    const sent=state.pending.slice(0,300)
    const remote=await active.exchange(sent)
    if (transport!==active) return
    store.acknowledge(remote,sent.map(event=>event.id),identity)
    if (remote.recent.some(event=>sent.some(local=>local.id===event.id) && event.accepted===false)) {
      syncState.error='На другом устройстве появились новые отметки. Загружено актуальное состояние.'
    }
  }
  try {
    if (navigator.locks) await navigator.locks.request('english-notebook-yana-sync',synchronize)
    else await synchronize()
  } catch (error) {syncState.error=error.message || 'Нет связи. Отметки сохранены на устройстве.'}
  finally {syncState.busy=false;if(transport)scheduleSync(transport===active?(syncState.pending && !syncState.error?1000:30000):0)}
}
try {
  const saved=localStorage.getItem(connectionKey)
  if (saved) {useConnection(parseConnection(saved,firebase));scheduleSync(0)}
} catch {syncState.error='Проверь код подключения устройства.'}
window.addEventListener('online',()=>scheduleSync(0))
window.addEventListener('storage',event=>{
  if (event.key===connectionKey || event.key===null) {
    try {
      const raw=localStorage.getItem(connectionKey)
      if(raw){useConnection(parseConnection(raw,firebase));scheduleSync(0)}
      else{connection=null;transport=null;syncState.connected=false;clearTimeout(timer)}
    } catch {connection=null;transport=null;syncState.connected=false;clearTimeout(timer);syncState.error='Проверь подключение в другой вкладке.'}
  }
  if (event.key===progressKey || event.key===null) {
    try {const state=store.read();refresh(state,store.project(state));scheduleSync()} catch {progressError.value='Не удалось прочитать отметки другой вкладки.'}
  }
})
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')scheduleSync(0)})
