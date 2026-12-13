import { computed, reactive, ref } from 'vue'
import { catalogs } from './data.js'
import { createProgressStore, storageKey } from './progressStore.js'
export { recallTarget } from './progressStore.js'

export const studyStages = [
  {id:'new', label:'Новые'},
  {id:'working', label:'В работе'},
  {id:'archived', label:'Архив'},
]
export const progressError = ref('')
const store = createProgressStore({
  getItem:key => localStorage.getItem(key),
  setItem:(key, value) => localStorage.setItem(key, value),
}, catalogs)
const progress = reactive({snapshot:{words:{}, patterns:{}, direction:'en-ru', recall:{words:{}, patterns:{}}}})
function update(action) {
  try {
    const result = action()
    progress.snapshot = result.snapshot || result
    progressError.value = ''
    return result
  } catch (error) {
    progressError.value = error.message.includes('архива') || error.message.includes('Отменить') || error.message.includes('Слово уже')
      ? error.message : 'Не удалось сохранить или прочитать отметки. Проверь доступ к хранилищу браузера.'
    return false
  }
}
update(() => store.initialize())
export const trainingDirection = computed(() => progress.snapshot.direction)
export const setTrainingDirection = direction => update(() => store.setDirection(direction))
export const itemRecall = (tab, item) => progress.snapshot.recall[tab][item.id] || {streak:0, remembered:0, forgotten:0}
export const recordRecall = (tab, item, remembered) => update(() => store.record(tab, item.id, remembered))
export const recordSwipe = (item, remembered) => update(() => store.recordSwipe(item.id, remembered))
export const undoRecall = (tab, item, before, after) => update(() => store.undoRecall(tab, item.id, before, after))
export function itemStage(tab, item) {
  return progress.snapshot[tab][item.id] || item.initialStage || (item.status === 'новая' ? 'new' : 'working')
}
export const setItemStage = (tab, item, stage, restore = false) => update(() => store.setStage(tab, item.id, stage, restore))
window.addEventListener('storage', event => {
  if (event.key === storageKey || event.key === null) update(() => store.initialize())
})
