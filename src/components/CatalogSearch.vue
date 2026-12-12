<script setup>
defineProps({query:String,label:String})
defineEmits(['update:query'])
</script>
<template>
  <input class="query" type="search" :aria-label="label" :placeholder="label" :value="query" @input="$emit('update:query',$event.target.value)">
</template>
