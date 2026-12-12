<script setup>
import {computed} from 'vue'
import ContentPanel from '../components/ContentPanel.vue'
import AudioControls from '../components/AudioControls.vue'
import {lessons,words} from '../data.js'
import {review} from '../state.js'
const source = lessons.find(lesson => !lesson.demo) || lessons.find(lesson => lesson.review.length)
const cards=(source?.review || []).map(id=>words.find(w=>w.id===id)).filter(Boolean)
const card=computed(()=>cards[review.index])
function next(){review.index++;review.shown=false}
</script>
<template>
  <h1>Повторение</h1>
  <p v-if="source?.demo" class="overview-note">Демо карточек: это знакомство с приложением, без зачёта учебных успехов.</p>
  <ContentPanel v-if="card" :title="'Карточка '+(review.index+1)+' из '+cards.length" tone="mint">
    <div class="body">
      <template v-if="review.shown"><p class="hint">{{ card.ru }}</p><h2 class="word" lang="en">{{ card.en }}</h2><p class="quote" lang="en">{{ card.example }}</p><AudioControls :text="card.en" :example="card.example" :key="card.id"/><button class="button primary" @click="next">{{ review.index===cards.length-1?'Закончить':'Следующее слово' }}</button></template>
      <template v-else><p>Как сказать по-английски?</p><h2 class="word">{{ card.ru }}</h2><button class="button primary" @click="review.shown=true">Показать ответ</button></template>
    </div>
  </ContentPanel>
  <ContentPanel v-else title="Подборка пройдена" tone="mint"><div class="body"><p>Применение слов проверим на уроке.</p><RouterLink class="button primary" to="/home">На главную</RouterLink></div></ContentPanel>
</template>
