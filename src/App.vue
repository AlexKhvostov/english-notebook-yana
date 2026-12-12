<script setup>
import BottomNav from './components/BottomNav.vue'
import { lessons, dayLabel } from './data.js'
const latest = lessons.find(lesson => !lesson.demo)
</script>
<template>
  <header><div class="brand"><span class="brand-mark" aria-hidden="true">e</span>Английский Яны</div><small class="muted" v-if="latest">По итогам {{ dayLabel(latest.date) }}</small><small class="muted" v-else>Начало обучения</small></header>
  <main><RouterView/></main>
  <BottomNav/>
</template>
