<script setup>
defineProps({ to:[String,Object], title:String, subtitle:String, english:Boolean })
</script>
<template>
  <RouterLink class="list-row" :to="to"><span class="row-copy"><strong :lang="english?'en':undefined">{{ title }}</strong><small>{{ subtitle }}</small></span><span class="arrow" aria-hidden="true">›</span></RouterLink>
</template>
