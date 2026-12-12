<script setup>
import { useId } from 'vue'
import SpeechButton from './SpeechButton.vue'
defineProps({item:Object,open:Boolean,stage:String,expression:Boolean})
defineEmits(['toggle','stage'])
const contentId = useId()
const actions = {
  new:{label:'В работу',target:'working'},
  working:{label:'В архив',target:'archived'},
  archived:{label:'Вернуть в работу',target:'working'}
}
</script>
<template>
  <article class="study-item" :class="{'is-open':open,'pattern-entry':expression}">
    <div class="study-item-line">
      <button class="study-disclosure" :aria-expanded="open" :aria-controls="contentId" @click="$emit('toggle')">
        <span class="row-copy"><strong lang="en">{{ item.en }}</strong><small>{{ item.ru }}</small></span>
        <span class="disclosure-arrow" aria-hidden="true">{{ open?'−':'+' }}</span>
      </button>
      <SpeechButton :text="item.en" :label="(expression?'Слушать выражение ':'Слушать слово ')+item.en" compact/>
      <button v-if="stage" class="button stage-action" :aria-label="actions[stage].label+': '+item.en" :title="actions[stage].label" @click="$emit('stage',actions[stage].target)">
        <svg v-if="stage==='working'" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h16v12H4zM3 4h18v4H3zm6 8h6"/></svg>
        <span v-else aria-hidden="true">{{ stage==='new'?'→':'↶' }}</span>
      </button>
    </div>
    <div v-if="open" class="study-item-example" :id="contentId">
      <p class="inline-example" lang="en">{{ item.example }}</p>
      <SpeechButton :text="item.example" :label="'Слушать пример: '+item.en" compact/>
      <slot/>
    </div>
  </article>
</template>
