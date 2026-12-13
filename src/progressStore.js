export const storageKey = 'english-notebook-yana.word-status.v1'
export const recallTarget = 5
const stages = new Set(['new', 'working', 'archived'])
const directions = new Set(['en-ru', 'ru-en'])
const emptyRecall = () => ({streak:0, remembered:0, forgotten:0})
const isMap = value => value && typeof value === 'object' && !Array.isArray(value)
const count = value => Number.isSafeInteger(value) && value >= 0 ? value : 0

// Independent of Vue: old bookmarks and new training share one atomic write.
export function createProgressStore(storage, catalogs) {
  function read() {
    const saved = JSON.parse(storage.getItem(storageKey) || '{"version":1,"words":{}}')
    if (saved?.version !== 1 || !isMap(saved.words) ||
        (saved.patterns != null && !isMap(saved.patterns))) throw new Error('Неверный формат отметок')
    const validStages = entries => Object.fromEntries(Object.entries(entries).filter(([id, value]) => id && stages.has(value)))
    const validRecall = entries => Object.fromEntries(Object.entries(isMap(entries) ? entries : {})
      .filter(([id, value]) => id && isMap(value))
      .map(([id, value]) => [id, {streak:count(value.streak), remembered:count(value.remembered), forgotten:count(value.forgotten)}]))
    return {
      words:validStages(saved.words), patterns:validStages(saved.patterns || {}),
      direction:directions.has(saved.direction) ? saved.direction : 'en-ru',
      recall:{words:validRecall(saved.recall?.words), patterns:validRecall(saved.recall?.patterns)},
    }
  }
  function save(value) {
    storage.setItem(storageKey, JSON.stringify({version:1, ...value}))
    return value
  }
  function checkItem(tab, id) {
    if (!catalogs[tab]?.some(item => item.id === id)) throw new Error('Запись не найдена')
  }
  function initialize() {
    const current = read()
    let changed = false
    for (const tab of ['words', 'patterns']) {
      for (const item of catalogs[tab]) {
        // Seeded new cards become usable after actual lessons. Personal working
        // and archived choices still take priority over content updates.
        const practised = ['в работе', 'на проверке', 'закреплена'].includes(item.status)
        if (practised && (!current[tab][item.id] || current[tab][item.id] === 'new')) {
          current[tab][item.id] = 'working'
          changed = true
          continue
        }
        if (current[tab][item.id]) continue
        current[tab][item.id] = item.initialStage || (item.status === 'новая' ? 'new' : 'working')
        changed = true
      }
    }
    return changed ? save(current) : current
  }
  function setStage(tab, id, stage, restore = false) {
    checkItem(tab, id)
    if (!stages.has(stage)) throw new Error('Неизвестное состояние')
    const current = read()
    if (stage === 'archived' && current[tab][id] !== 'archived' && !restore &&
        (current.recall[tab][id]?.streak || 0) < recallTarget) {
      throw new Error('Для архива нужно вспомнить запись пять раз подряд.')
    }
    return save({...current, [tab]:{...current[tab], [id]:stage}})
  }
  function record(tab, id, remembered, autoArchive = false) {
    checkItem(tab, id)
    if (typeof remembered !== 'boolean') throw new Error('Нужен результат попытки')
    const current = read()
    if (autoArchive && (tab !== 'words' || current.words[id] !== 'working')) {
      throw new Error('Слово уже не в работе. Начни новый круг.')
    }
    const before = current.recall[tab][id] || emptyRecall()
    const after = {
      streak:remembered ? before.streak + 1 : 0,
      remembered:before.remembered + (remembered ? 1 : 0),
      forgotten:before.forgotten + (remembered ? 0 : 1),
    }
    current.recall[tab][id] = after
    const archived = autoArchive && after.streak >= recallTarget
    if (archived) current.words[id] = 'archived'
    return {snapshot:save(current), before, after, archived}
  }
  function undoRecall(tab, id, before, after) {
    checkItem(tab, id)
    const current = read()
    if (JSON.stringify(current.recall[tab][id]) !== JSON.stringify(after)) {
      throw new Error('После этой попытки уже появились новые отметки. Отменить её нельзя.')
    }
    current.recall[tab][id] = before
    return save(current)
  }
  function setDirection(direction) {
    if (!directions.has(direction)) throw new Error('Неизвестное направление')
    return save({...read(), direction})
  }
  const recordSwipe = (id, remembered) => record('words', id, remembered, true)
  return {read, initialize, setStage, record, recordSwipe, undoRecall, setDirection}
}
