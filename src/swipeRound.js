export function swipeDecision(dx, dy, elapsedMs, cardWidth) {
  if (Math.abs(dx) < 24 || Math.abs(dx) < Math.abs(dy) * 1.25) return null
  const threshold = Math.max(56, Math.min(96, cardWidth * .25))
  const flick = Math.abs(dx) / Math.max(1, elapsedMs) > .11
  return Math.abs(dx) >= threshold || flick ? dx > 0 : null
}

export function workingWordIds(words, stageFor, random = Math.random) {
  const ids = words.filter(word => stageFor(word) === 'working').map(word => word.id)
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[ids[i], ids[j]] = [ids[j], ids[i]]
  }
  return ids
}
