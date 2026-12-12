<script setup>
import { computed } from 'vue'
import { profile, lessons } from '../data.js'
import { interestSummary } from '../profileSummary.js'
const interests = computed(() => interestSummary(lessons, profile.interests))
const lessonLabel = count => ({one:'занятие', few:'занятия', many:'занятий', other:'занятия'}[new Intl.PluralRules('ru').select(count)])
</script>
<template>
  <section class="student-profile" aria-label="Профиль ученицы">
    <div class="profile-identity">
      <span class="profile-avatar" aria-hidden="true">{{ profile.name.slice(0,1) }}</span>
      <div><p class="profile-eyebrow">Твой профиль</p><h2>{{ profile.name }}</h2></div>
    </div>
    <dl class="profile-facts">
      <div><dt>Чем занимаюсь</dt><dd :class="{unknown:!profile.occupation}">{{ profile.occupation || 'Уточним на занятии' }}</dd></div>
      <div><dt>Зачем учу английский</dt><dd :class="{unknown:!profile.goal}">{{ profile.goal || 'Выберем цель вместе' }}</dd></div>
    </dl>
    <div class="profile-interests">
      <h3>Мои интересы</h3>
      <ul v-if="interests.length"><li v-for="interest in interests" :key="interest.name"><span>{{ interest.name }}</span><small>{{ interest.count }} {{ lessonLabel(interest.count) }}</small></li></ul>
      <p v-else class="unknown">Расскажи, что тебе интересно. Здесь появятся твои темы и сколько занятий мы им посвятили.</p>
    </div>
  </section>
</template>
