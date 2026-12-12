export function interestSummary(lessons, interests) {
  return interests.map(name => ({name, count:lessons.filter(lesson => !lesson.demo &&
    (lesson.interests || []).some(tag => tag.trim().toLocaleLowerCase('ru') === name.trim().toLocaleLowerCase('ru'))).length}))
}
