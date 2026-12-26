import {guest} from './tour.js'
import {privateList,savePrivate,saveNote} from './vault.js'
import {fresh,learn,command} from './recollection.js'
import {memoryData} from './memories.js'
import * as T from './vendor/engine.js'
const $=id=>document.getElementById(id)
export const names={film:'电影碟片架',travel:'旅行照片墙',books:'书柜',music:'唱片机',diary:'日记本'}
const tones={film:0xff9364,travel:0x75eafa,books:0x86e8c5,music:0xc8aaff,diary:0x85b7ff}
const samples=[
  ['2024.06.24','travel',16.25,false],
  ['2024.11.12','film',17.6,true],
  ['2025.06.08','books',10.5,false],
  ['2025.10.24','diary',21.5,true],
  ['2025.10.24','music',21.5,true],
  ['2025.10.24','travel',21.5,true],
  ['2025.12.31','music',23.8,false]
].map(([date,kind,hour,wet])=>{
  let d=memoryData[kind]
  if(kind==='travel'&&date==='2025.10.24')d={name:'夜幕下的山谷',copy:'窗外的山，最后一点天光。',meta:[],photo:4}
  if(kind==='music'&&date==='2025.12.31')d={name:'《月光》',copy:'年末的最后一首钢琴曲。',meta:[['作曲','德彪西']]}
  return {...d,date,kind,hour,wet,text:d.copy,sample:true,photo:d.photo||(kind==='travel'?2:0)}
})
// Preserve the legacy key without rewriting, duplicating or deleting any older note.
function oldNotes(){
  const list=JSON.parse(localStorage.getItem('cottage.notes.1')||'[]')
  return list.filter(n=>n&&Object.hasOwn(names,n.kind)&&typeof n.text==='string'&&/^\d{4}\.\d{2}\.\d{2}$/.test(n.date))
}
export function today(){
  const now=new Date()
  return [now.getFullYear(),now.getMonth()+1,now.getDate()].map(v=>String(v).padStart(2,'0')).join('.')
}
function connect(){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('cottage.library',1)
    req.onupgradeneeded=()=>{
      req.result.createObjectStore('entries',{keyPath:'id',autoIncrement:true})
      req.result.createObjectStore('media')
    }
    req.onsuccess=()=>resolve(req.result)
    req.onerror=()=>reject(req.error)
    req.onblocked=()=>reject(new Error('blocked'))
  })
}
function request(req){
  return new Promise((resolve,reject)=>{
    req.onsuccess=()=>resolve(req.result)
    req.onerror=()=>reject(req.error)
  })
}
function smallPhoto(image){
  const c=document.createElement('canvas')
  const scale=Math.min(1,560/Math.max(image.width,image.height))
  c.width=Math.max(1,Math.round(image.width*scale));c.height=Math.max(1,Math.round(image.height*scale))
  c.getContext('2d').drawImage(image,0,0,c.width,c.height)
  return c.toDataURL('image/jpeg',.87)
}
async function thumbnail(file){
  const image=await createImageBitmap(file)
  try{return smallPhoto(image)}finally{image.close()}
}
function cloudAddress(value){
  let u
  try{u=new URL(value)}catch{}
  if(!u||u.protocol!=='https:'||u.username||u.password||u.port||
    !/^\d+\.cdn\.123clouddisk\.(com|cn)$/.test(u.hostname)||u.pathname.endsWith('/')){
    throw Error('请在 123 云盘中选择「获取直链链接 → 长链链接」')
  }
  return u.href
}
function address(item){
  return item.privateId?'/vault/media/'+item.privateId:cloudAddress(item.cloud)
}
export async function library(toast){
  let db,items=[],legacy=[],warning='',bank=fresh()
  if(guest)return {entries,moments}
  try{legacy=oldNotes()}catch{warning='旧记录读取失败，原始数据未改动'}
  try{
    db=await connect()
    const stored=await request(db.transaction('entries').objectStore('entries').getAll())
    items=stored.filter(n=>n.kind!=='conversation'&&n.kind!=='lampMemory').reverse()
    items.sort((a,b)=>(b.savedAt||0)-(a.savedAt||0))
  }catch{warning='浏览器存储不可用，暂时无法保存新记录'}
  if(db)try{await memory({action:'initialize'})}catch{warning='长期记忆读取失败，请刷新后重试'}
  const {entries:privateItems,damaged}=await privateList()
  items.push(...privateItems)
  items.sort((a,b)=>(b.savedAt||0)-(a.savedAt||0))
  if(damaged)warning=damaged+' 份云端记录读取失败'
  if(warning)toast(warning)
  function entries(){return [...items,...legacy]}
  function moments(){
    const days=new Map()
    for(const n of [...entries(),...samples]){
      if(!days.has(n.date))days.set(n.date,[])
      days.get(n.date).push(n)
    }
    return Array.from(days,([date,list])=>{
      const real=list.filter(n=>!n.sample)
      const notes=real.length?real:list
      const first=notes[0],light=notes.find(n=>n.hour!=null)||list.find(n=>n.hour!=null)
      return {date,notes,sample:!real.length,kind:first.kind,hue:tones[first.kind],
        title:first.name||first.text.split('\n')[0]||names[first.kind],hour:light?.hour??21.5,wet:light?.wet??false}
    }).sort((a,b)=>a.date.localeCompare(b.date))
  }
  async function add(note,file){
    if(file){
      if(!file.size||file.size>256*1024*1024)throw Error('请选择非空且不超过 256 MB 的文件')
      if(note.kind==='travel'){
        if(!file.type.startsWith('image/'))throw Error('请选择图片文件')
        try{note.thumb=await thumbnail(file)}catch{throw Error('图片读取失败，请选择浏览器能打开的照片')}
      }else if(!new Audio().canPlayType(file.type))throw Error('不支持该音频格式，请换一个文件')
      const saved=await savePrivate({...note,name:file.name,type:file.type},file)
      items.unshift(saved)
      return
    }
    items.unshift(await saveNote(note))
  }
  // Serialize all decisions in the entries transaction, even across browser tabs.
  // "through" tracks processed user message offsets, including paused and forgotten ones.
  async function memory(op={action:'read'}){
    if(!db)throw Error('本机存储暂不可用')
    const tx=db.transaction('entries',op.action==='read'?'readonly':'readwrite')
    const store=tx.objectStore('entries')
    let data,error
    await new Promise((resolve,reject)=>{
      tx.oncomplete=resolve
      tx.onabort=()=>reject(error||Error('未能保存记忆，请稍后重试。'))
      const read=store.get('memory:lamp')
      read.onsuccess=()=>{
        data=read.result||fresh()
        if(op.action==='read')return
        if(op.action==='initialize'){
          const chats=store.getAll(IDBKeyRange.bound('chat:','chat:\uffff'))
          chats.onsuccess=()=>{
            for(const v of chats.result){
              if(v.kind!=='conversation')continue
              for(let i=data.through[v.date]||0;i<v.messages.length;i++)learn(data,v.date,i,v.messages[i])
            }
            store.put(data)
          }
        }else{
          try{
            if(op.revision!==data.revision)throw Error('另一页更新了记忆，请重新打开。')
            command(data,op);data.revision++;store.put(data)
          }catch(e){error=e;tx.abort()}
        }
      }
    })
    bank=data
    return bank
  }
  // String keys are disjoint from the existing auto-incremented numeric entries.
  // Each conversation and its corresponding diary use separate, deterministic keys.
  async function readChat(date){
    if(!db)throw Error('本机存储暂不可用')
    return request(db.transaction('entries').objectStore('entries').get('chat:'+date))
  }
  async function writeChat(value,environment){
    if(!db)throw Error('本机存储暂不可用')
    const entry=structuredClone(value)
    const {date}=entry
    const note=environment?{id:'journal:'+date,date,kind:'diary',text:entry.draft.trim(),savedAt:Date.now(),...environment}:null
    const next=entry.version+1
    const tx=db.transaction('entries','readwrite'),store=tx.objectStore('entries')
    let conflict=false,learned
    await new Promise((resolve,reject)=>{
      tx.oncomplete=resolve
      tx.onabort=()=>reject(conflict?Error('另一页更新了聊天。请先复制未保存的内容，再刷新。'):Error('浏览器保存失败，请检查存储空间。'))
      const key='chat:'+date
      const read=store.get(key)
      read.onsuccess=()=>{
        if((read.result?.version||0)!==entry.version){conflict=true;tx.abort();return}
        const i=entry.messages.length-1,m=entry.messages[i]
        if(m?.role==='user'&&i>=(read.result?.messages?.length||0)){
          const mem=store.get('memory:lamp')
          mem.onsuccess=()=>{
            const data=mem.result||fresh()
            const change=learn(data,date,i,m)
            data.revision++
            store.put(data)
            learned={data,change,index:i}
          }
        }
        store.put({...entry,id:key,kind:'conversation',version:next})
        if(note)store.put(note)
      }
    })
    if(note)items=[note,...items.filter(n=>n.id!==note.id)]
    if(learned)bank=learned.data
    return {next,change:learned?.change,index:learned?.index}
  }
  return {entries,moments,add,readChat,writeChat,memory,get bank(){return bank},file:n=>request(db.transaction('media').objectStore('media').get(n.id))}
}

export function albums(world,db,player,toast){
  const frames=Array.from({length:12},(_,i)=>world.model.getObjectByName('travel_view'+(i+1)))
  const originals=frames.map(o=>o.material.map)
  const samples=originals.map(map=>{
    const c=document.createElement('canvas')
    c.width=c.height=480
    c.getContext('2d').drawImage(map.image,0,0,c.width,c.height)
    return c.toDataURL('image/jpeg',.9)
  })
  let generation=0,photoUrl,revision=0,viewId=0
  const source=n=>n.thumb||samples[n.photo-1]
  function setPhotos(notes){
    const current=++generation
    const photos=notes.filter(n=>n.thumb||n.photo)
    frames.forEach((frame,i)=>{
      const m=frame.material
      if(!originals.includes(m.map))m.map.dispose()
      m.map=originals[i]
      const n=photos[i]
      if(!n)return
      const img=new Image()
      img.onload=()=>{
        if(generation!==current)return
        const c=document.createElement('canvas');c.width=480;c.height=420
        const s=Math.max(480/img.width,420/img.height)
        c.getContext('2d').drawImage(img,(480-img.width*s)/2,(420-img.height*s)/2,img.width*s,img.height*s)
        const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
        map.flipY=false;map.anisotropy=4;m.map=map;revision++
      }
      img.src=source(n)
    })
  }
  function hide(){
    viewId++
    $('viewer').hidden=true
    $('fullPhoto').removeAttribute('src')
    $('fullPhoto').onerror=null
    if(photoUrl)URL.revokeObjectURL(photoUrl)
    photoUrl=null
  }
  $('closeViewer').onclick=hide
  $('viewer').onclick=e=>{if(e.target===$('viewer'))hide()}
  function render(list){
    $('notes').replaceChildren()
    for(const item of list){
      const card=document.createElement('article')
      card.innerHTML='<div class="panel-rule"></div><span class="panel-date"></span><h3></h3><p></p>'
      card.querySelector('span').textContent=(item.sample?'示例　':item.privateId?'123 云盘　':item.cloud?'旧外链　':'')+item.date
      card.querySelector('h3').textContent=item.name||''
      card.querySelector('p').textContent=item.text
      if(item.meta?.length){
        const info=document.createElement('div');info.className='panel-meta'
        for(const [k,v] of item.meta){
          const pair=document.createElement('div');pair.innerHTML='<label></label><span></span>'
          pair.firstChild.textContent=k;pair.lastChild.textContent=v;info.append(pair)
        }
        card.append(info)
      }
      if(item.thumb||item.photo){
        const b=document.createElement('button')
        b.className='snapshot';b.innerHTML='<img>'
        b.firstChild.src=source(item);b.firstChild.alt=item.name
        b.onclick=async()=>{
          hide()
          const id=viewId
          $('fullPhoto').src=source(item);$('fullPhoto').alt=item.name
          $('photoCaption').textContent=item.date+'　·　'+(item.sample?'示例　':'')+(item.text||item.name)
          $('viewer').hidden=false;$('closeViewer').focus()
          if(item.privateId||item.cloud){
            const full=$('fullPhoto')
            full.onerror=()=>{
              full.onerror=null
              if(id!==viewId)return
              full.src=source(item)
              toast('原图暂不可用，已显示缩略图')
            }
            full.referrerPolicy='no-referrer'
            full.src=address(item)
          }else if(item.thumb)try{
            const file=await db.file(item)
            if(id===viewId)$('fullPhoto').src=photoUrl=URL.createObjectURL(file)
          }catch{toast('原图读取失败，已显示缩略图')}
        }
        card.append(b)
      }
      if(item.kind==='music'&&item.name&&!item.sample){
        const b=document.createElement('button')
        b.className='panel-action';b.textContent='▷　播放这首歌'
        b.onclick=async()=>{
          const id=++viewId
          try{
            if(item.privateId||item.cloud)return player.loadLink(address(item),item.name)
            const file=await db.file(item)
            if(id===viewId&&b.isConnected)player.load(file)
          }catch{toast('无法读取这首歌')}
        }
        card.append(b)
      }
      $('notes').append(card)
    }
    if(!list.length)$('notes').textContent='这一天还没有留下记录。'
  }
  return {originals,render,setPhotos,hide,source,get revision(){return revision}}
}
