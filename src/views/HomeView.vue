<script setup>
import { computed } from 'vue'
import ContentPanel from '../components/ContentPanel.vue'
import StudentProfile from '../components/StudentProfile.vue'
import ProgressSync from '../components/ProgressSync.vue'
import { words, patterns, lessons, dayLabel } from '../data.js'
import { review, filters } from '../state.js'
import { itemStage, studyStages } from '../studyProgress.js'
const realLessons = lessons.filter(l=>!l.demo)
const latest = realLessons[0]
const practiceLesson = latest || lessons.find(lesson => lesson.review.length)
const demoLessons = lessons.filter(l=>l.demo).length
const dayNoun = {one:'учебный день',few:'учебных дня',many:'учебных дней',other:'учебного дня'}[new Intl.PluralRules('ru').select(realLessons.length)]
const material = computed(()=>[
  {tab:'words',label:'Словарь',items:words,tone:'mint'},
  {tab:'patterns',label:'Конструкции',items:patterns,tone:'peach'}
].map(group=>({...group,counts:studyStages.map(s=>({...s,count:group.items.filter(item=>itemStage(group.tab,item)===s.id).length}))})))
function selectStage(tab,stage){filters.stages[tab]=stage}
function restart(){
 if(review.index >= (practiceLesson?.review.length || 0)){review.index=0;review.shown=false}
}
</script>
<template>
  <h1>Мой английский</h1><div class="flow">
    <StudentProfile/>
    <ProgressSync/>
    <ContentPanel title="Занятия" tone="lilac">
      <template #extra><RouterLink to="/lessons" class="header-link">Все уроки ›</RouterLink></template>
      <div class="lesson-overview">
        <div class="lesson-count"><b>{{ realLessons.length }}</b><span>{{ dayNoun }}</span></div>
        <RouterLink v-if="latest" class="last-lesson" :to="'/lessons/'+latest.id"><small>Последний урок · {{ dayLabel(latest.date) }}</small><strong>{{ latest.title }} <span aria-hidden="true">›</span></strong></RouterLink>
      </div>
      <p v-if="!latest" class="overview-note">Яна, здесь появится твоё первое занятие. Пока в журнале только демо: ты их ещё не проходила, все слова и конструкции новые.</p>
      <p v-else-if="demoLessons" class="overview-note">Демонстрации в журнале не входят в число учебных дней.</p>
    </ContentPanel>
    <section class="material-overview">
      <h2>Материал</h2>
      <ContentPanel v-for="group in material" :key="group.tab" :title="group.label" :tone="group.tone">
        <template #extra><span class="material-total">Всего {{ group.items.length }}</span></template>
        <div class="stage-summary">
          <RouterLink v-for="stage in group.counts" :key="stage.id" :to="'/'+group.tab" @click="selectStage(group.tab,stage.id)"><b>{{ stage.count }}</b><span>{{ stage.label }}</span></RouterLink>
        </div>
      </ContentPanel>
    </section>
    <RouterLink v-if="practiceLesson?.review.length" class="review-hero" to="/review" @click="restart"><span class="label">{{ latest ? 'Повторение' : 'Демо карточек' }}</span><br><strong class="hero-action">{{ latest ? 'Вспомнить слова' : 'Попробовать карточки' }}</strong><span class="deck" aria-hidden="true"><i></i><i></i><b>?</b></span></RouterLink>
  </div>
</template>
