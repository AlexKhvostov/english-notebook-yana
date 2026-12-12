<script setup>
import { computed, watch, onMounted, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ExpandableLesson from '../components/ExpandableLesson.vue'
import { lessons, monthLabel } from '../data.js'
import { filters } from '../state.js'
const route = useRoute(), router = useRouter()
const months = [...new Set(lessons.map(l=>l.date.slice(0,7)))]
const groups = computed(()=>months.filter(m=>!filters.month||filters.month===m).map(month=>({month,items:lessons.filter(l=>l.date.startsWith(month))})))
watch(()=>route.params.id,id=>{
  const lesson=lessons.find(l=>l.id===id)
  if(lesson && filters.month && !lesson.date.startsWith(filters.month)) filters.month=''
},{immediate:true})
function toggle(id) { router.replace(route.params.id===id?'/lessons':'/lessons/'+id) }
onMounted(async()=>{
  if(route.params.id){
    await nextTick()
    document.getElementById('lesson-'+route.params.id)?.scrollIntoView({block:'start'})
  }
})
</script>
<template>
  <h1>Уроки</h1><div class="flow">
    <select v-if="months.length>1" aria-label="Месяц занятий" v-model="filters.month"><option value="">Все месяцы</option><option v-for="month in months" :value="month" :key="month">{{ monthLabel(month+'-01') }}</option></select>
    <section v-for="group in groups" :key="group.month" class="lesson-month">
      <h2 class="month-heading">{{ monthLabel(group.month+'-01') }}</h2>
      <ExpandableLesson v-for="lesson in group.items" :key="lesson.id" :id="'lesson-'+lesson.id" :lesson="lesson" :open="route.params.id===lesson.id" @toggle="toggle(lesson.id)"/>
    </section>
    <p v-if="!lessons.length">Здесь появится первое занятие.</p>
  </div>
</template>
