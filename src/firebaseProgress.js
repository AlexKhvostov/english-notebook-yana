import { normalizeProgress, projectProgress } from './progressModel.js'

export function parseConnection(code, expected={projectId:'english-notebook-yana',databaseURL:'https://english-notebook-yana-default-rtdb.europe-west1.firebasedatabase.app'}) {
  const raw=code.trim()
  const value=JSON.parse(raw.startsWith('{')?raw:atob(raw.replace(/-/g,'+').replace(/_/g,'/')))
  const url=new URL(value.databaseURL)
  if (value.version!==1 || url.protocol!=='https:' || !/^[a-z0-9-]+\.(?:europe-west1\.firebasedatabase\.app|firebaseio\.com)$/.test(url.hostname) || url.pathname!=='/' || url.search || url.hash || url.username || url.password ||
      typeof value.apiKey!=='string' || !value.apiKey.startsWith('AIza') || typeof value.refreshToken!=='string' || value.refreshToken.length<20 || typeof value.uid!=='string' || !/^[A-Za-z0-9_-]+$/.test(value.uid)) throw Error('Неверный код подключения')
  if (value.projectId!==expected.projectId || url.origin!==expected.databaseURL) throw Error('Этот код относится к другому учебному проекту. Нужен личный код Яны.')
  return {version:1,projectId:value.projectId,databaseURL:url.origin,apiKey:value.apiKey,refreshToken:value.refreshToken,uid:value.uid}
}

export function createFirebaseTransport({connection,fetcher=fetch,onToken=()=>{},now=Date.now,path='progress'}) {
  if (!['progress','verification'].includes(path)) throw Error('Неверный путь прогресса')
  let idToken=''
  let expiresAt=0
  async function request(url,options={}) {
    const controller=new AbortController()
    const timer=setTimeout(()=>controller.abort(),15000)
    try {return await fetcher(url,{...options,signal:controller.signal})}
    finally {clearTimeout(timer)}
  }
  async function token() {
    if (idToken && expiresAt>now()+60000) return idToken
    const response=await request('https://securetoken.googleapis.com/v1/token?key='+encodeURIComponent(connection.apiKey),{
      method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},
      body:new URLSearchParams({grant_type:'refresh_token',refresh_token:connection.refreshToken}).toString()
    })
    if (!response.ok) throw Error('Не удалось подтвердить устройство. Проверь код подключения.')
    const result=await response.json()
    if (result.user_id!==connection.uid || !result.id_token) throw Error('Подключён другой пользователь')
    idToken=result.id_token
    expiresAt=now()+Number(result.expires_in)*1000
    if (result.refresh_token && result.refresh_token!==connection.refreshToken) {
      connection.refreshToken=result.refresh_token
      onToken({...connection})
    }
    return idToken
  }
  async function exchange(events) {
    const identity=await token()
    const url=connection.databaseURL+'/'+path+'.json?auth='+encodeURIComponent(identity)
    for (let attempt=0;attempt<5;attempt++) {
      const response=await request(url,{headers:{'X-Firebase-ETag':'true'},cache:'no-store'})
      if (!response.ok) throw Error(response.status===401 || response.status===403?'Нет доступа к этому прогрессу.':'Сервер прогресса недоступен. Попробуем снова.')
      const current=normalizeProgress(await response.json())
      const pending=events.filter(event=>!current.applied[event.id])
      if (!pending.length) return current
      const etag=response.headers.get('etag')
      if (!etag) throw Error('Сервер не подтвердил версию данных')
      const next=projectProgress(current,pending)
      next.revision=current.revision+1
      next.updatedAt={'.sv':'timestamp'}
      const saved=await request(url,{method:'PUT',headers:{'Content-Type':'application/json','If-Match':etag},body:JSON.stringify(next)})
      if (saved.status===412) continue
      if (!saved.ok) throw Error('Сервер не сохранил отметки. Они остаются на устройстве.')
      return normalizeProgress(await saved.json())
    }
    throw Error('Данные менялись на другом устройстве. Повторим синхронизацию.')
  }
  return {exchange}
}
