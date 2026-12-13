<script setup>
import { trainingDirection, setTrainingDirection } from '../studyProgress.js'
defineProps({compact:Boolean})
const options = [{id:'en-ru', label:'EN → RU'}, {id:'ru-en', label:'RU → EN'}]
</script>
<template>
  <div class="training-direction" :class="{'is-compact':compact}" role="group" aria-label="Направление перевода">
    <span>Вспоминаю перевод</span>
    <div class="direction-options">
      <button v-for="option in options" :key="option.id" :aria-pressed="trainingDirection===option.id" @click="setTrainingDirection(option.id)">{{ option.label }}</button>
    </div>
  </div>
</template>
