<script setup>
import { computed, ref } from 'vue'
import { syncState, connectProgress, disconnectProgress, syncProgress } from '../studyProgress.js'
const code=ref('')
const error=ref('')
const open=ref(false)
const connecting=ref(false)
const connectionFile=ref(null)
const label=computed(()=>syncState.busy?'Сохраняем…':!syncState.connected?'На этом устройстве':syncState.error?'Сохранено на устройстве':syncState.pending?'Ожидает отправки: '+syncState.pending:'Сохранено в облаке')
async function connect() {
  connecting.value=true
  error.value=''
  try {await connectProgress(code.value);code.value='';open.value=false}
  catch(value){error.value=value.message}
  finally{connecting.value=false}
}
async function importConnection(event) {
  const file=event.target.files?.[0]
  if(!file)return
  if(file.size>16384){error.value='Файл подключения слишком большой.';return}
  code.value=await file.text()
  event.target.value=''
  await connect()
}
</script>
<template>
  <section class="sync-panel" aria-label="Сохранение прогресса">
    <div class="sync-line"><span><b>Прогресс</b><small role="status">{{ label }}</small></span><button class="button" :aria-expanded="open" @click="open=!open">{{ syncState.connected?'Настройки':'Подключить' }}</button></div>
    <p v-if="syncState.error" class="sync-error" role="status">{{ syncState.error }}</p>
    <div v-if="open" class="sync-settings">
      <template v-if="!syncState.connected">
        <p>Вставь личный код Яны, чтобы продолжать с тем же прогрессом на разных устройствах. Код хранится только в этом браузере — не передавай его посторонним.</p>
        <label for="progress-code">Код подключения</label>
        <input id="progress-code" v-model="code" type="password" autocomplete="off" spellcheck="false"/>
        <button class="button primary" :disabled="connecting || !code.trim()" @click="connect">{{ connecting?'Подключаем…':'Сохранить подключение' }}</button>
        <input ref="connectionFile" type="file" accept=".json,application/json" hidden @change="importConnection">
        <button class="button" :disabled="connecting" @click="connectionFile.click()">Загрузить файл подключения</button>
      </template>
      <template v-else>
        <small v-if="syncState.lastSync">Последняя связь: {{ new Date(syncState.lastSync).toLocaleString('ru') }}</small>
        <button class="button" :disabled="syncState.busy" @click="syncProgress">Синхронизировать</button>
        <button class="button" @click="disconnectProgress">Отключить это устройство</button>
      </template>
      <p v-if="error" role="alert">{{ error }}</p>
    </div>
  </section>
</template>
