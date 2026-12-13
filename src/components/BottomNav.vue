<script setup>
import { useRoute } from 'vue-router'
const route = useRoute()
const tabs = [
  {id:'home',label:'Главная',path:'M4 20V10m6 10V4m6 16v-7m4 7H2'},
  {id:'lessons',label:'Уроки',path:'M3 5h18v16H3zM7 3v4m10-4v4M3 10h18'},
  {id:'swipe',label:'Свайп',path:'M8 5h8v14H8zM5 9l-3 3 3 3m14-6 3 3-3 3'},
  {id:'words',label:'Словарь',path:'M3 4c3-1 6 0 9 2 3-2 6-3 9-2v15c-3-1-6 0-9 2-3-2-6-3-9-2zm9 2v15'},
  {id:'patterns',label:'Конструкции',path:'M8 5H4v14h4m8-14h4v14h-4M9 12h6'}
]
const active = id => route.path.startsWith('/'+id) || (id==='home' && route.path==='/review')
</script>
<template>
  <nav aria-label="Разделы">
    <div class="nav-items">
      <RouterLink v-for="tab in tabs" :key="tab.id" :to="'/'+tab.id" :aria-current="active(tab.id)?'page':undefined">
        <svg aria-hidden="true" viewBox="0 0 24 24"><path :d="tab.path"/></svg>{{ tab.label }}
      </RouterLink>
    </div>
  </nav>
</template>
