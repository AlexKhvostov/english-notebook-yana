<script setup>
import { useId } from 'vue'
import LessonCard from './LessonCard.vue'
import { dayLabel } from '../data.js'
defineProps({lesson:Object,open:Boolean})
defineEmits(['toggle'])
const contentId = useId()
</script>
<template>
  <article class="lesson-item" :class="{'is-open':open}">
    <button class="lesson-disclosure" :aria-expanded="open" :aria-controls="contentId" @click="$emit('toggle')">
      <span class="date-square" aria-hidden="true">{{ Number(lesson.date.slice(-2)) }}</span>
      <span class="row-copy"><strong>{{ dayLabel(lesson.date) }}</strong><small>{{ lesson.title }}</small><span v-if="lesson.demo" class="demo-label">Демонстрационный</span></span>
      <span class="disclosure-arrow" aria-hidden="true">{{ open?'−':'+' }}</span>
    </button>
    <div v-if="open" :id="contentId" class="lesson-expansion">
      <p v-if="lesson.demo" class="demo-note">Пример для просмотра приложения. Учебная практика за эту дату не подтверждена.</p>
      <LessonCard :lesson="lesson"/>
    </div>
  </article>
</template>
