<script setup>
import {computed} from 'vue'
import {words,patterns,dayLabel} from '../data.js'
const props=defineProps({lesson:Object})

const sections=computed(()=>[
 {title:'Что делали',text:props.lesson.situations},
 {title:'Что получилось',text:props.lesson.result},
 {title:'Что повторить',text:props.lesson.practice}
])
const groups=computed(()=>[
 {title:'Слова урока',tab:'words',items:words.filter(i=>props.lesson.words.includes(i.id))},
 {title:'Конструкции урока',tab:'patterns',items:patterns.filter(i=>props.lesson.patterns.includes(i.id))}
])
</script>
<template>
    <div class="body">
      <div v-for="section in sections.filter(s=>s.text)" :key="section.title" class="block"><h3>{{ section.title }}</h3><p>{{ section.text }}</p></div>
      <div v-for="group in groups.filter(g=>g.items.length)" :key="group.tab" class="block">
        <h3>{{ group.title }}</h3><div class="actions"><RouterLink v-for="item in group.items" :key="item.id" class="chip" lang="en" :to="{path:'/'+group.tab+'/'+item.id,query:{lesson:lesson.id}}">{{ item.en }}</RouterLink></div>
      </div>
      <details v-if="lesson.homework?.length" class="homework"><summary>Домашняя практика <span aria-hidden="true">＋</span></summary><ol><li v-for="text in lesson.homework" :key="text">{{ text }}</li></ol></details>
      <p v-if="!lesson.situations">Краткий конспект пока не добавлен.</p>
    </div>

</template>
