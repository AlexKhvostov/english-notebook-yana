<script setup>
import { computed, useId } from 'vue'
import SpeechButton from './SpeechButton.vue'
import { recallTarget } from '../progressStore.js'
const props = defineProps({item:Object, open:Boolean, stage:String, expression:Boolean, direction:String, recall:Object})
defineEmits(['toggle','stage','recall'])
const contentId = useId()
const englishFirst = computed(() => props.direction !== 'ru-en')
const ready = computed(() => props.recall.streak >= recallTarget)
const action = computed(() => props.stage === 'archived'
  ? {label:'Вернуть в работу', target:'working'}
  : {label:'В архив', target:'archived'})
</script>
<template>
  <article class="study-item" :class="{'is-open':open,'pattern-entry':expression}">
    <div class="study-item-line">
      <button class="study-disclosure" :aria-expanded="open" :aria-controls="contentId" @click="$emit('toggle')">
        <span class="row-copy"><strong :lang="englishFirst?'en':'ru'">{{ englishFirst ? item.en : item.ru }}</strong><small class="recall-streak" :class="{ready}">{{ recall.streak }} подряд</small></span>
        <span class="disclosure-arrow" aria-hidden="true">{{ open?'−':'+' }}</span>
      </button>
      <SpeechButton :text="item.en" :label="expression?'Слушать выражение':'Слушать слово'" compact/>
      <div class="recall-actions" role="group" aria-label="Результат попытки">
        <button class="button recall-yes" aria-label="Вспомнила" title="Вспомнила" @click="$emit('recall',true)"><span aria-hidden="true">✓</span></button>
        <button class="button recall-no" aria-label="Не вспомнила" title="Не вспомнила" @click="$emit('recall',false)"><span aria-hidden="true">×</span></button>
      </div>
      <button v-if="stage==='new'" class="button stage-action stage-working" aria-label="В работу" title="В работу" @click="$emit('stage','working')"><span aria-hidden="true">→</span></button>
      <button v-if="stage" class="button stage-action" :aria-label="action.label" :title="action.label" @click="$emit('stage',action.target)">
        <svg v-if="action.target==='archived'" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h16v12H4zM3 4h18v4H3zm6 8h6"/></svg>
        <span v-else aria-hidden="true">{{ stage==='new'?'→':'↶' }}</span>
      </button>
    </div>
    <div v-if="open" class="study-item-example" :id="contentId">
      <div class="answer-line"><p class="study-answer" :lang="englishFirst?'ru':'en'">{{ englishFirst ? item.ru : item.en }}</p></div>
      <div class="answer-line"><p class="inline-example" lang="en">{{ item.example }}</p><SpeechButton :text="item.example" label="Слушать пример" compact/></div>
      <p v-if="item.usage" class="recall-totals">{{ item.usage }}</p>
      <p class="recall-totals">Вспомнила: {{ recall.remembered }} · Не вспомнила: {{ recall.forgotten }}</p>
      <slot/>
    </div>
  </article>
</template>
