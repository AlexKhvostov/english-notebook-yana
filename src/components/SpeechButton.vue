<script setup>
import { useId } from 'vue'
import { useSpeech } from '../composables/useSpeech.js'
defineProps({ text:String, label:String, compact:Boolean })
const { status, play } = useSpeech()
const statusId = useId()
</script>
<template>
  <span class="speech-control" :class="{compact}">
    <button class="button sound-button" :aria-label="label" :title="label" :aria-describedby="status ? statusId : undefined" @click="play(text)">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m11 4-6 5H2v6h3l6 5zm4 4c2 2 2 6 0 8m3-11c4 4 4 10 0 14"/></svg>
      <span v-if="!compact">{{ label }}</span>
    </button>
    <span v-if="status" :id="statusId" class="speech-feedback" role="status">{{ status }}</span>
  </span>
</template>
