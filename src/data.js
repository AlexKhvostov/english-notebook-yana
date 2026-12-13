import snapshot from '../content/course.json'
export const { words, patterns, lessons } = snapshot
export const profile = snapshot.profile || {name:'Яна', occupation:'', goal:'', interests:[]}
export const catalogs = { words, patterns }
export const titles = { home:'Главная', lessons:'Уроки', words:'Словарь', patterns:'Конструкции', review:'Повторение', swipe:'Свайп' }
export const palette = { words:'mint', patterns:'peach', lessons:'lilac' }
export const dayLabel = day => new Intl.DateTimeFormat('ru',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(day+'T12:00:00Z')).replace(/\s*г\.$/,'')
export const monthLabel = day => new Intl.DateTimeFormat('ru',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(day+'T12:00:00Z'))
export const clean = text => text.toLocaleLowerCase('ru').replace(/ё/g,'е').trim()
