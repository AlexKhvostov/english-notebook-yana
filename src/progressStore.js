import { emptyProgress, normalizeProgress, projectProgress, legacyEvents, validateEvent, groups, copy } from './progressModel.js'
export const progressKey='english-notebook-yana.progress.v2'
export const legacyKey='english-notebook-yana.word-status.v1'
export const recallTarget=5

export function createProgressStore({storage,catalogs,now=Date.now,uuid=()=>crypto.randomUUID(),changed=()=>{}}) {
  const event = fields => ({id:uuid(),at:now(),...fields})
  function read() {
    const value=storage.getItem(progressKey)
    if (!value) {
      const legacy=JSON.parse(storage.getItem(legacyKey) || 'null')
      return {version:2,base:emptyProgress(),pending:legacyEvents(legacy,event),direction:legacy?.direction==='ru-en'?'ru-en':'en-ru',session:null,binding:null,lastSync:0}
    }
    const state=JSON.parse(value)
    if (state.version!==2 || !Array.isArray(state.pending)) throw Error('Неверное локальное хранилище')
    state.base=normalizeProgress(state.base)
    state.pending.forEach(validateEvent)
    state.direction=state.direction==='ru-en'?'ru-en':'en-ru'
    return state
  }
  function write(state) {
    const projected=projectProgress(state.base,state.pending)
    storage.setItem(progressKey,JSON.stringify(state))
    changed(state,projected)
    return state
  }
  function update(change) { const state=read();change(state);return write(state) }
  function initialize() {
    return update(state=>{
      const projected=projectProgress(state.base,state.pending)
      for (const group of groups) for (const item of catalogs[group]) {
        if (!projected.items[group][item.id]) {
          const practised=['в работе','на проверке','закреплена'].includes(item.status)
          state.pending.push(event({group,itemId:item.id,action:'seed',stage:practised?'working':item.initialStage || (item.status==='новая'?'new':'working'),streak:0,last:null}))
        } else if (projected.items[group][item.id].stage==='new' && ['в работе','на проверке','закреплена'].includes(item.status)) {
          state.pending.push(event({group,itemId:item.id,action:'stage',stage:'working'}))
        }
      }
    })
  }
  function record(fields,session) {
    const action=event(fields)
    update(state=>{state.pending.push(action);if(session!==undefined)state.session=copy(session)})
    return action
  }
  function acknowledge(remote,sentIds,binding) {
    return update(state=>{
      if (state.binding && state.binding!==binding) throw Error('Подключён другой блокнот')
      const normalized=normalizeProgress(remote)
      // Another tab can already have received a later response.
      if (normalized.revision>=state.base.revision || state.binding!==binding) state.base=normalized
      const sent=new Set(sentIds)
      state.pending=state.pending.filter(action=>!(sent.has(action.id) && normalized.applied[action.id]))
      state.binding=binding
      state.lastSync=now()
    })
  }
  return {read,write,update,initialize,record,acknowledge,project:state=>projectProgress(state.base,state.pending)}
}
