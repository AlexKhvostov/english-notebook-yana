<script setup>
import {computed, watch} from 'vue'
import ContentPanel from '../components/ContentPanel.vue'
import AudioControls from '../components/AudioControls.vue'
import TrainingDirection from '../components/TrainingDirection.vue'
import {lessons,words} from '../data.js'
import {review} from '../state.js'
import {trainingDirection, itemRecall, recordRecall, progressError} from '../studyProgress.js'
const source = lessons.find(lesson => !lesson.demo) || lessons.find(lesson => lesson.review.length)
const cards=(source?.review || []).map(id=>words.find(w=>w.id===id)).filter(Boolean)
const card=computed(()=>cards[review.index])
const englishFirst=computed(()=>trainingDirection.value==='en-ru')
watch(trainingDirection,()=>{review.shown=false})
function next(){review.index++;review.shown=false}
function remember(success){if(recordRecall('words',card.value,success)) next()}
</script>
<template>
  <h1>Повторение</h1>
  <div class="flow">
    <TrainingDirection/>
    <p v-if="source?.demo" class="overview-note">Демо карточек: это знакомство с приложением, без зачёта учебных успехов.</p>
    <p v-if="progressError" role="alert" class="save-error">{{ progressError }}</p>
    <ContentPanel v-if="card" :title="'Карточка '+(review.index+1)+' из '+cards.length" tone="mint">
      <div class="body">
        <p class="hint">{{ englishFirst ? 'Вспомни по-русски' : 'Вспомни по-английски' }}</p>
        <h2 class="word" :lang="englishFirst?'en':'ru'">{{ englishFirst ? card.en : card.ru }}</h2>
        <p class="recall-totals">{{ itemRecall('words',card).streak }} подряд · цель 5</p>
        <template v-if="review.shown"><p class="study-answer" :lang="englishFirst?'ru':'en'">{{ englishFirst ? card.ru : card.en }}</p><p class="quote" lang="en">{{ card.example }}</p><AudioControls :text="card.en" :example="card.example" :key="card.id"/></template>
        <button v-else class="button primary" @click="review.shown=true">Показать ответ</button>
        <div class="actions"><button class="button recall-yes" @click="remember(true)">✓ Вспомнила</button><button class="button recall-no" @click="remember(false)">× Не вспомнила</button><button class="button" @click="next">Пропустить</button></div>
      </div>
    </ContentPanel>
    <ContentPanel v-else title="Подборка пройдена" tone="mint"><div class="body"><p>Отметки сохранены в твоём браузере. После пяти успехов подряд запись можно перенести в архив в словаре. Применение слов отдельно проверим на уроке.</p><RouterLink class="button primary" to="/home">На главную</RouterLink></div></ContentPanel>
  </div>
</template>
