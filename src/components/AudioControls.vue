<script setup>
import SpeechButton from './SpeechButton.vue'
defineProps({text:String,example:String,expression:Boolean})
</script>
<template>
  <div class="actions">
    <SpeechButton :text="text" :label="expression?'Слушать выражение':'Слушать слово'"/>
    <SpeechButton :text="example" label="Слушать пример"/>
  </div>
</template>
