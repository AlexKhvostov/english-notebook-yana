<script setup>
import BottomNav from './components/BottomNav.vue'
import { lessons, dayLabel } from './data.js'
import { useRoute } from 'vue-router'
import { computed } from 'vue'
const route = useRoute()
const swipe = computed(() => route.path === '/swipe')
const latest = lessons.find(lesson => !lesson.demo)
</script>
<template>
  <div class="app-shell" :class="{'is-swipe':swipe}">
  <header><div class="brand"><span class="brand-mark" aria-hidden="true">e</span>Английский Яны</div><template v-if="!swipe"><small class="muted" v-if="latest">По итогам {{ dayLabel(latest.date) }}</small><small class="muted" v-else>Начало обучения</small></template></header>
  <main><RouterView/></main>
  <BottomNav/>
  </div>
</template>
