<script setup>
defineProps({ title:String, tone:String })
</script>
<template>
  <section class="panel">
    <div v-if="title || $slots.heading" class="section-head" :class="tone">
      <slot name="heading"><h2>{{ title }}</h2></slot><slot name="extra"/>
    </div>
    <slot/>
  </section>
</template>
