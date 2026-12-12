import { reactive, ref } from 'vue'
import { catalogs } from './data.js'

const storageKey = 'english-notebook-yana.word-status.v1'
export const studyStages = [
  {id:'new', label:'Новые'},
  {id:'working', label:'В работе'},
  {id:'archived', label:'Архив'}
]
const allowed = new Set(studyStages.map(s => s.id))
export const progressError = ref('')

function readProgress(strict = false) {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || '{"version":1,"words":{}}')
    if (saved?.version !== 1 || !saved.words || typeof saved.words !== 'object' || Array.isArray(saved.words)) {
      throw new Error('Неверный формат')
    }
    const valid = entries => Object.fromEntries(Object.entries(entries).filter(([id, value]) => id && allowed.has(value)))
    if (saved.patterns != null && (typeof saved.patterns !== 'object' || Array.isArray(saved.patterns))) {
      throw new Error('Invalid pattern states')
    }
    return {words:valid(saved.words), patterns:valid(saved.patterns || {})}
  } catch (error) {
    if (strict) throw error
    progressError.value = 'Личные отметки не удалось прочитать. Проверь доступ к хранилищу браузера.'
    return {words:{}, patterns:{}}
  }
}
const progress = reactive({catalogs:readProgress()})
// Persist first-seen defaults too. Later content releases cannot reset an
// untouched working/archived item when its source status changes.
function rememberNewItems() {
  try {
    const saved = readProgress(true)
    let changed = false
    for (const tab of ['words', 'patterns']) {
      for (const item of catalogs[tab]) {
        if (saved[tab][item.id]) continue
        saved[tab][item.id] = item.initialStage || (item.status === 'новая' ? 'new' : 'working')
        changed = true
      }
    }
    if (changed) localStorage.setItem(storageKey, JSON.stringify({version:1, ...saved}))
    progress.catalogs = saved
  } catch {
    progressError.value = 'Не удалось сохранить состояния. Проверь доступ к хранилищу браузера.'
  }
}
rememberNewItems()
export function itemStage(tab, item) {
  return progress.catalogs[tab][item.id] || item.initialStage || (item.status === 'новая' ? 'new' : 'working')
}
export function setItemStage(tab, item, stage) {
  if (!allowed.has(stage) || !catalogs[tab]?.some(record => record.id === item.id)) return false
  try {
    // Read current storage before merging so changes in another tab are preserved.
    const current = readProgress(true)
    const next = {...current, [tab]:{...current[tab], [item.id]:stage}}
    localStorage.setItem(storageKey, JSON.stringify({version:1, ...next}))
    progress.catalogs = next
    progressError.value = ''
    return true
  } catch {
    progressError.value = 'Не удалось сохранить отметку. Разреши хранение данных в браузере и попробуй ещё раз.'
    return false
  }
}
window.addEventListener('storage', event => {
  if (event.key === storageKey || event.key === null) progress.catalogs = readProgress()
})
