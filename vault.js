import {guest} from './tour.js'
import {installFullscreen} from './fullscreen.js'
import {welcome} from './firstlight.js'
const $=id=>document.getElementById(id)
let channel
let unlocked=false,closing=false
function hideRoom(){
  document.documentElement.style.visibility='hidden'
  document.querySelectorAll('audio,video').forEach(media=>media.pause())
}
async function api(path,body){
  if(guest&&!['friends/login','friends/apply','friends/logout','friends/status'].includes(path))throw Error('来访模式不访问私人记录')
  const options={cache:'no-store',credentials:'same-origin'}
  if((path==='status'||path==='friends/status')&&AbortSignal.timeout)options.signal=AbortSignal.timeout(6500)
  if(body!==undefined){
    options.method='POST'
    options.headers={'X-Cabin':'1','Content-Type':body instanceof Blob?'application/octet-stream':'application/json'}
    options.body=body instanceof Blob?body:JSON.stringify(body)
  }
  const response=await fetch('/vault/'+path,options).catch(()=>{throw Error('网络连接中断，请检查网络后重试。')})
  if(response.status===401&&unlocked){hideRoom();location.reload()}
  const value=await response.json()
  if(!response.ok)throw Object.assign(Error(value.error||'小屋服务暂不可用'),{status:response.status})
  return value
}
export const saveNote=note=>api('note',note)
export const privateList=()=>api('list')
export function savePrivate(note,file){
  const bytes=new TextEncoder().encode(JSON.stringify(note))
  const length=new DataView(new ArrayBuffer(4))
  length.setUint32(0,bytes.length)
  return api('upload',new Blob([length,bytes,file]))
}
async function lock(){
  if(guest||closing)return
  closing=true
  hideRoom()
  channel.postMessage('hide')
  try{await api('lock',{})}catch{}
  channel.postMessage('locked')
  location.reload()
}
export const listFriends=()=>api('friends/list')
export const decideFriend=(id,action)=>api('friends/decide',{id,action})
function guard(member){
  if(guest){
    if(!member?.approved||!member.id)throw Error('需要屋主批准')
    const exit=$('lockRoom')
    exit.title='退出参观';exit.setAttribute('aria-label',exit.title)
    exit.onclick=async()=>{
      try{await api('friends/logout',{});hideRoom();location.reload()}
      catch{exit.title='退出失败，请重试'}
    }
    let pending=false
    async function verify(){
      if(document.hidden||pending)return
      pending=true
      try{
        const current=await api('friends/status')
        if(!current.approved||member.id!==current.id){hideRoom();location.reload();return}
        if(!document.hidden)document.documentElement.style.visibility=''
      }catch{hideRoom()}finally{pending=false}
    }
    document.addEventListener('visibilitychange',()=>document.hidden?hideRoom():verify())
    window.addEventListener('pageshow',e=>{if(e.persisted)verify()})
    window.addEventListener('online',verify)
    setInterval(verify,8000)
    return
  }
  channel=new BroadcastChannel('cabin-vault')
  unlocked=true
  channel.onmessage=e=>{
    if(e.data==='hide'){closing=true;hideRoom()}
    if(e.data==='locked')location.reload()
  }
  $('lockRoom').onclick=lock
  window.addEventListener('keydown',e=>{if(e.altKey&&e.code==='KeyL'){e.preventDefault();lock()}},true)
  let checking=false
  async function check(){
    if(closing||checking||document.hidden)return
    checking=true
    try{
      const status=await api('status')
      if(!status.unlocked){hideRoom();location.reload();return}
      if(!closing&&!document.hidden)document.documentElement.style.visibility=''
    }catch{
      // A transient network outage doesn't revoke the session. A background
      // tab stays concealed until it can verify its session again.
    }finally{checking=false}
  }
  setInterval(check,10000)
  window.addEventListener('online',check)
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)document.documentElement.style.visibility='hidden'
    else check()
  })
  window.addEventListener('pageshow',e=>{if(e.persisted){hideRoom();location.reload()}})
}
export function unlock(session,onDraw){
  installFullscreen()
  return welcome(session,api,guard,onDraw)
}
