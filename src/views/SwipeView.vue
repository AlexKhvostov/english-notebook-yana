<script setup>
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { words } from '../data.js'
import { itemStage, itemRecall, recordSwipe, trainingDirection, progressError, recallTarget, getSwipeSession, saveSwipeSession } from '../studyProgress.js'
import { swipeDecision, workingWordIds } from '../swipeRound.js'
import TrainingDirection from '../components/TrainingDirection.vue'
import SpeechButton from '../components/SpeechButton.vue'
import ContentPanel from '../components/ContentPanel.vue'

const cardElement = ref(null)
const current = shallowRef(null)
const round = ref([]), position = ref(0), revealed = ref(false), busy = ref(false)
const completed = ref(0), successes = ref(0), archived = ref(0), announcement = ref('')
const dragX = ref(0), helpOpen = ref(false)
const working = computed(() => words.filter(word => itemStage('words',word)==='working'))
const englishFirst = computed(() => trainingDirection.value==='en-ru')
const streak = computed(() => current.value ? itemRecall('words',current.value).streak : 0)
const progress = computed(() => Math.min(recallTarget,streak.value))
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
let pointer = null, frame = 0, x = 0, velocity = 0, suppressClickUntil = 0

function stopSpring() { cancelAnimationFrame(frame); frame=0 }
function move(value) {
  x=value; dragX.value=value
  if(cardElement.value) cardElement.value.style.transform=`translateX(${value}px) rotate(${reduceMotion.matches ? 0 : value/30}deg)`
}
// Spring values from the animate recipe: mass=1, stiffness=100, damping=10.
function spring(target, done) {
  stopSpring()
  if(reduceMotion.matches) { move(0); velocity=0; done?.(); return }
  let previous=performance.now()
  function tick(now) {
    const dt=Math.min((now-previous)/1000,.032); previous=now
    velocity+=(-100*(x-target)-10*velocity)*dt
    move(x+velocity*dt)
    if((Math.abs(x-target)<.5 && Math.abs(velocity)<8) || (done && Math.abs(x)>Math.abs(target)*.85)) {
      frame=0; velocity=0; move(done ? x : target); done?.(); return
    }
    frame=requestAnimationFrame(tick)
  }
  frame=requestAnimationFrame(tick)
}
function resetMotion() { stopSpring(); pointer=null; velocity=0; move(0) }
function pickCurrent() {
  while(position.value<round.value.length) {
    const word=words.find(word=>word.id===round.value[position.value])
    if(word && itemStage('words',word)==='working') { current.value=word; return }
    position.value++
  }
  current.value=null
}
function session(nextPosition=position.value,success=null) {
  return {version:1,ids:[...round.value],index:nextPosition,completed:completed.value+Number(success!==null),
    successes:successes.value+Number(success===true),archived:archived.value}
}
function startRound() {
  resetMotion(); revealed.value=false; busy.value=false
  round.value=workingWordIds(words,word=>itemStage('words',word))
  position.value=0; completed.value=0; successes.value=0; archived.value=0; announcement.value=''
  pickCurrent()
  saveSwipeSession(session())
}
function advance() {
  resetMotion(); revealed.value=false; busy.value=false; position.value++
  pickCurrent()
}
function grade(success, gesture=false) {
  if(!current.value || busy.value) return
  const next=session(position.value+1,success)
  if(success && streak.value>=4)next.archived++
  const result=recordSwipe(current.value,success,next)
  if(!result) {
    if(itemStage('words',current.value)!=='working') advance()
    else spring(0)
    return
  }
  busy.value=true; completed.value++; successes.value+=Number(success); archived.value+=Number(result.archived)
  announcement.value=result.archived ? '5 подряд — слово отправлено в архив.' :
    (success?'Вспомнила':'Не вспомнила')+' · '+result.after.streak+' подряд'
  revealed.value=false
  if(gesture && !reduceMotion.matches) {
    const width=cardElement.value?.getBoundingClientRect().width || 360
    spring((success?1:-1)*(width+100),advance)
  } else advance()
}
function down(event) {
  if(!event.isPrimary || pointer || busy.value || (event.pointerType==='mouse' && event.button!==0) ||
    event.target.closest('.speech-control')) return
  stopSpring()
  pointer={id:event.pointerId,startX:event.clientX,startY:event.clientY,time:event.timeStamp,origin:x,dragged:false}
  cardElement.value?.setPointerCapture(event.pointerId)
}
function drag(event) {
  if(!pointer || event.pointerId!==pointer.id) return
  const dx=event.clientX-pointer.startX, dy=event.clientY-pointer.startY
  if(!pointer.dragged) {
    if(Math.hypot(dx,dy)<8) return
    pointer.dragged=true
  }
  const width=cardElement.value?.offsetWidth || 360
  const raw=pointer.origin+dx
  // Increasing resistance beyond the edge, rather than a hard wall.
  const boundary=width*.65
  const value=Math.abs(raw)<=boundary ? raw : Math.sign(raw)*(boundary+Math.sqrt(Math.abs(raw)-boundary)*4)
  velocity=dx/Math.max(1,event.timeStamp-pointer.time)*1000
  move(value)
}
function up(event) {
  if(!pointer || event.pointerId!==pointer.id) return
  const active=pointer; pointer=null
  if(cardElement.value?.hasPointerCapture(event.pointerId)) cardElement.value.releasePointerCapture(event.pointerId)
  if(!active.dragged) return
  suppressClickUntil=performance.now()+350
  const decision=swipeDecision(event.clientX-active.startX,event.clientY-active.startY,
    event.timeStamp-active.time,cardElement.value?.offsetWidth || 360)
  if(decision===null) spring(0)
  else grade(decision,true)
}
function cancel(event) {
  if(pointer?.id!==event.pointerId) return
  pointer=null; suppressClickUntil=performance.now()+350; spring(0)
}
function reveal() {
  if(!busy.value && performance.now()>=suppressClickUntil) revealed.value=!revealed.value
}
function tapCard(event) {
  if(!event.target.closest('button,a')) reveal()
}
function keyboard(event) {
  if(event.key==='ArrowLeft' || event.key==='ArrowRight') {
    event.preventDefault(); grade(event.key==='ArrowRight')
  }
}
watch(trainingDirection,()=>{
  if(busy.value) advance()
  else { resetMotion(); revealed.value=false }
})
watch(working,()=>{
  if(!current.value && !round.value.length && working.value.length && !busy.value) {startRound();return}
  if(current.value && !busy.value && !pointer && itemStage('words',current.value)!=='working') advance()
})
onBeforeUnmount(stopSpring)
const saved=getSwipeSession()
if(saved?.version===1 && Array.isArray(saved.ids) && (saved.ids.length>0 || !working.value.length) && new Set(saved.ids).size===saved.ids.length &&
  saved.ids.every(id=>typeof id==='string') && Number.isInteger(saved.index) && saved.index>=0 && saved.index<=saved.ids.length &&
  [saved.completed,saved.successes,saved.archived].every(value=>Number.isSafeInteger(value)&&value>=0)) {
  round.value=[...saved.ids];position.value=saved.index
  completed.value=saved.completed;successes.value=saved.successes;archived.value=saved.archived
  pickCurrent()
} else startRound()
</script>
<template>
  <section class="swipe-screen">
    <div class="swipe-toolbar">
      <h1>Свайп</h1>
      <TrainingDirection compact/>
      <button class="swipe-help-button" :aria-expanded="helpOpen" aria-controls="swipe-help" aria-label="Как пользоваться свайпом" @click="helpOpen=!helpOpen">?</button>
      <div v-if="helpOpen" id="swipe-help" class="swipe-help">
        <p>Нажми на карточку, чтобы открыть или скрыть перевод и пример. Кнопка звука доступна сразу.</p>
        <p>Смахни вправо — вспомнила, влево — не вспомнила. Пять верных ответов подряд отправят слово в архив.</p>
        <p>Здесь только слова «В работе». Можно пользоваться кнопками или стрелками ← → в фокусе карточки.</p>
        <p v-if="current">Карточка {{ position+1 }} из {{ round.length }} · В работе: {{ working.length }}</p>
      </div>
    </div>
    <p v-if="progressError" role="alert" class="save-error">{{ progressError }}</p>
    <p class="sr-only" role="status" aria-live="polite">{{ announcement }}</p>
    <template v-if="current">
      <div class="swipe-stage">
        <article ref="cardElement" class="swipe-card" :class="{'is-revealed':revealed}" aria-label="Карточка слова" :draggable="false" @dragstart.prevent @pointerdown="down" @pointermove="drag" @pointerup="up" @pointercancel="cancel" @lostpointercapture="cancel" @click="tapCard" @keydown="keyboard">
          <div class="swipe-card-top">
            <span class="swipe-streak-count">{{ progress }}/5</span>
            <div class="swipe-progress" role="progressbar" aria-label="Верных ответов подряд" :aria-valuenow="progress" aria-valuemin="0" aria-valuemax="5"><span v-for="n in 5" :key="n" :class="{filled:n<=progress}"/></div>
            <small class="swipe-last-step">{{ streak>=4 ? 'Ещё один — в архив' : 'подряд' }}</small>
            <SpeechButton :text="current.en" label="Слушать слово" compact/>
          </div>
          <span class="swipe-stamp stamp-no" aria-hidden="true" :style="{opacity:Math.min(1,Math.max(0,-dragX/70))}">Не вспомнила</span>
          <span class="swipe-stamp stamp-yes" aria-hidden="true" :style="{opacity:Math.min(1,Math.max(0,dragX/70))}">Вспомнила</span>
          <div class="swipe-card-content">
            <button class="swipe-reveal" :disabled="busy" :aria-expanded="revealed" aria-controls="swipe-answer" @click.stop="reveal">
              <strong class="swipe-word" :lang="englishFirst?'en':'ru'">{{ englishFirst?current.en:current.ru }}</strong>
              <small>{{ revealed?'Нажми, чтобы скрыть':'Нажми, чтобы проверить' }}</small>
            </button>
            <div v-if="revealed" id="swipe-answer" class="swipe-answer" :key="current.id+trainingDirection">
              <p class="swipe-translation" :lang="englishFirst?'ru':'en'">{{ englishFirst?current.ru:current.en }}</p>
              <p class="quote" lang="en">{{ current.example }}</p>
              <SpeechButton :text="current.example" label="Слушать пример"/>
            </div>
          </div>
        </article>
      </div>
      <div class="swipe-grade-buttons">
        <button class="button recall-no" :disabled="busy" @click="grade(false)">← Не вспомнила</button>
        <button class="button recall-yes" :disabled="busy" @click="grade(true)">Вспомнила →</button>
      </div>
    </template>
    <div v-else class="swipe-empty">
      <ContentPanel :title="completed ? 'Круг завершён' : working.length ? 'Начнём новый круг?' : 'Пока нет слов в работе'" tone="mint">
        <div class="body">
          <p v-if="completed">{{ working.length ? 'Прогресс сохранён. Пройди оставшиеся слова ещё раз.' : 'В работе больше нет слов. Можно добавить новые из словаря.' }}</p>
          <p v-else>В словаре открой «Новые» и перенеси нужные слова в работу кнопкой →. Здесь появится колода.</p>
          <button v-if="working.length" class="button primary" @click="startRound">{{ completed?'Ещё круг':'Начать круг' }}</button>
          <RouterLink class="button" to="/words">Открыть словарь</RouterLink>
        </div>
      </ContentPanel>
    </div>
  </section>
</template>
