import {notebook} from './notebook.js'
import {recall,isForget,checkReply} from './recollection.js'
import {today} from './archive.js'
const $=id=>document.getElementById(id)
const dialog=$('talkRoom'),feed=$('messages'),input=$('sayIt'),paper=$('paperText')
const voices=Array.from(document.querySelectorAll('#voices button'))

const opening='我是小灯，住在这间书房里的 AI 朋友。想发牢骚，或是有件好事想跟人分享，我都愿意听。聊完了，我可以帮你把它写成日记。'
function shift(date,offset){
  const d=new Date(date.replaceAll('.','-')+'T12:00:00')
  d.setDate(d.getDate()+offset)
  return [d.getFullYear(),d.getMonth()+1,d.getDate()].map(n=>String(n).padStart(2,'0')).join('.')
}
async function generate(messages,mode,voice,context={}){
  if(location.protocol==='https:')throw Error('云端小屋尚未连接聊天模型，可先用原话写日记。')
  let r
  try{
    r=await fetch('http://127.0.0.1:4174/diary',{method:'POST',credentials:'omit',cache:'no-store',
      referrerPolicy:'origin',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({mode,voice,...context,messages:messages.map(({role,content})=>({role,content}))}),
      signal:AbortSignal.timeout(155000)})
  }catch{throw Error('暂时连不上本机模型。可以稍后重试，或直接用原话写日记。')}
  const data=await r.json()
  if(!r.ok||!data.reply)throw Error(data.error||'本机模型暂时无法回复。')
  const size=/^qwen3\.5:([49])b-q4_K_M$/.exec(data.model)?.[1]
  if(size){
    const label=$('friendName').nextElementSibling
    label.textContent='本机 · Qwen3.5 '+size+'B'
    label.title='刚才的回复由 '+data.model+' 在这台电脑上生成'
  }
  return data.reply
}

export function chat(db,climate,beforeOpen,afterSave){
  let current,sequence=0,manual=false,replacement,writing=false,bottom=true
  const sessions=new Map()
  const memories=notebook(db,()=>{if(current)render()},date=>select(date))
  function state(date,stored){
    const value=stored||{date,version:0,messages:[],input:'',voice:'friend',draft:'',saved:'',revision:0,compiled:-1}
    return {value,queue:Promise.resolve(),busy:'',error:'',conflict:'',draftError:'',working:false}
  }
  function persist(s,save=false){
    const copy=structuredClone(s.value)
    const env=save?climate.snapshot():null
    const work=s.queue.then(async()=>{
      if(s.conflict)return false
      try{
        copy.version=s.value.version
        const result=await db.writeChat(copy,env)
        s.value.version=result.next
        if(result.change?.reply)s.value.messages[result.index].decision=result.change.reply
        s.error=''
        return true
      }catch(err){
        s.conflict=err.message||'无法保存，请复制保留文字。'
        if(current===s)controls()
        return false
      }
    })
    s.queue=work
    return work
  }
  function usable(v){return v.messages.filter(m=>m.role==='user'&&!m.skip&&!m.control)}
  function controls(){
    if(!current)return
    const {value:v,busy,error,conflict,draftError}=current
    const locked=!!busy||!!conflict,changed=v.compiled!==v.revision
    const hasDraft=v.compiled>=0
    const saved=v.saved&&v.draft.trim()===v.saved
    $('dayName').textContent=(v.date===today()?'今天　':'')+v.date
    $('chatDate').value=v.date.replaceAll('.','-')
    $('chatDate').max=today().replaceAll('.','-')
    $('dayNext').disabled=v.date>=today()
    $('goToday').hidden=v.date===today()
    $('sendIt').disabled=locked||!input.value.trim()
    $('makeDraft').disabled=locked||!usable(v).length
    $('makeDraft').textContent=hasDraft&&changed?'✧　重新整理':'✧　整理成日记'
    $('viewDraft').hidden=!hasDraft
    $('viewDraft').textContent=saved?'查看已入册日记':'查看草稿'
    $('storeDiary').disabled=locked||!!v.needsReview||!v.draft.trim()||!!saved
    $('storeDiary').textContent=saved?'已放进小屋':v.saved?'更新当天日记':'放进当天小屋'
    $('regenerate').disabled=locked||!usable(v).length
    for(const b of voices){
      b.setAttribute('aria-pressed',String(v.voice===b.dataset.voice))
      b.disabled=locked||!usable(v).length
    }
    $('draftHint').textContent=v.needsReview?'收录范围变了，请先重新整理。已入册的日记在更新前保持原样。':changed?'聊天内容有变动。这一版还没更新，请核对或重新整理。':
      v.voice==='exact'?'只收录你勾选保留的原话，可直接修改。':'核对一下细节，把不合心意的地方改成你的话。'
    paper.readOnly=!!busy
    $('chatInfo').textContent=conflict||busy||error||draftError||(writing?
      '将写入 '+v.date+'，同一天只更新这一篇聊天日记。':'Enter 发送　·　Shift + Enter 换行')
    $('chatInfo').classList.toggle('notice',!!(conflict||error||draftError))
    $('chatInfo').classList.toggle('waiting',!!busy)
    for(const b of feed.querySelectorAll('button'))b.disabled=locked
  }
  function scroll(){
    feed.scrollTop=feed.scrollHeight
    bottom=true;$('toEnd').hidden=true
  }
  feed.onscroll=()=>{
    bottom=feed.scrollHeight-feed.clientHeight-feed.scrollTop<42
    $('toEnd').hidden=bottom
  }
  $('toEnd').onclick=scroll
  function bubble(text,role){
    const row=document.createElement('div')
    row.className='line '+role
    const p=document.createElement('div');p.className='bubble';p.textContent=text
    row.append(p);feed.append(row)
    return row
  }
  function render(force=false){
    const position=feed.scrollTop,follow=force||bottom
    const s=current,v=s.value
    feed.replaceChildren()
    bubble(opening,'assistant welcome')
    v.messages.forEach((m,i)=>{
      const row=bubble(m.content,m.role)
      if(m.role==='user'&&!m.control){
        const b=document.createElement('button')
        b.textContent=m.skip?'已略过 · 恢复收录':'这句不写进日记'
        b.className='exclude';b.setAttribute('aria-pressed',String(!!m.skip))
        b.onclick=()=>{m.skip=!m.skip;v.revision++;v.needsReview=true;persist(s);render()}
        row.append(b)
        if(i===v.messages.length-1&&!s.busy){
          const retry=document.createElement('button')
          retry.textContent='重新回复';retry.className='retry';retry.onclick=()=>answer(s)
          row.append(retry)
        }
      }
      memories.decorate(row,v,m,i)
    })
    if(s.working)bubble('小灯正在想怎么回你…','assistant thinking')
    controls()
    if(follow)scroll()
    else feed.scrollTop=position
  }
  function view(isDraft){
    writing=isDraft
    $('writing').hidden=!writing;$('exchange').hidden=writing
    if(writing){
      paper.value=current.value.draft
      $('originals').open=false
      $('originalText').textContent=usable(current.value).map(m=>m.content).join('\n\n')
    }
    else{input.value=current.value.input;render(true);if(innerWidth>680)input.focus()}
    controls()
  }
  async function select(date,explicit=true){
    const id=++sequence
    manual=explicit&&date!==today()
    $('confirmDraft').hidden=true
    if(!sessions.has(date)){
      let stored
      try{stored=await db.readChat(date)}
      catch{$('chatInfo').textContent='无法读取本机聊天。请检查浏览器的存储设置。';return}
      if(id!==sequence)return
      sessions.set(date,state(date,stored))
    }
    current=sessions.get(date)
    view(false)
  }
  function open(){
    if(memories.visible())memories.close()
    beforeOpen()
    $('openMemory').classList.toggle('paused',!db.bank.enabled)
    dialog.showModal()
    $('sendIt').disabled=$('makeDraft').disabled=true
    select(today(),false)
  }
  $('talk').onclick=open
  $('endTalk').onclick=()=>dialog.close()
  dialog.oncancel=e=>{if(memories.visible()){e.preventDefault();memories.close();return}if(!$('confirmDraft').hidden){e.preventDefault();$('confirmDraft').hidden=true}}
  dialog.onclick=e=>{if(e.target===dialog){
    const r=dialog.getBoundingClientRect()
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()
  }}
  $('dayPrev').onclick=()=>current&&select(shift(current.value.date,-1))
  $('dayNext').onclick=()=>current&&select(shift(current.value.date,1))
  $('chatDate').onclick=e=>{
    if(e.target.showPicker)try{e.preventDefault();e.target.showPicker()}catch{}
  }
  $('chatDate').onchange=e=>{
    if(e.target.value&&e.target.validity.valid)select(e.target.value.replaceAll('-','.'))
    else controls()
  }
  $('goToday').onclick=()=>select(today(),false)
  function midnight(){
    if(!dialog.open||!current||manual||current.value.date===today())return
    if(writing||memories.visible()||current.value.input||current.busy){controls();return}
    select(today(),false)
  }
  setInterval(midnight,12000)
  window.addEventListener('focus',midnight)
  dialog.addEventListener('keydown',e=>e.stopPropagation())
  input.oninput=()=>{
    if(!current)return
    current.value.input=input.value
    persist(current);controls()
  }
  input.onkeydown=e=>{
    if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&e.keyCode!==229){
      e.preventDefault();send()
    }
  }
  async function answer(s){
    if(s.busy||s.conflict)return
    s.working=true;s.busy='正在本机回复，首次加载可能需要一点时间…';s.error=s.draftError=''
    if(s===current)render(true)
    try{
      await s.queue
      if(s.conflict)return
      const {messages,date}=s.value
      const bank=await db.memory()
      const epoch=bank.epoch
      const latest=messages.at(-1)
      const facts=recall(bank,date,messages.length-1,latest.content)
      const recent=messages.filter(m=>m===latest||(!m.control&&(m.epoch||0)===epoch))
      const context={date,memories:facts.map(({date,text})=>({date,text}))}
      const content=latest.decision||checkReply(latest.content,await generate(recent,'chat',undefined,context),facts,bank.enabled)
      if((await db.memory()).epoch!==epoch)throw Error('记忆有更新，请点重新回复。')
      s.value.messages.push({role:'assistant',content,epoch,refs:facts.map(f=>f.id)})
      await persist(s)
    }catch(e){s.error=e.message}
    finally{
      s.busy='';s.working=false
      if(current===s)render()
    }
  }
  function send(){
    const s=current,text=input.value.trim()
    if(!s||!text||s.busy||s.conflict)return
    s.value.messages.push({role:'user',content:text,epoch:db.bank.epoch,control:isForget(text)})
    s.value.input=input.value=''
    s.value.revision++
    persist(s);answer(s);input.focus()
  }
  $('sendIt').onclick=send
  function propose(voice,force=false){
    const s=current,v=s.value
    if(s.busy||s.conflict||!usable(v).length)return
    if(!force&&voice===v.voice&&v.compiled===v.revision)return view(true)
    if(v.draft.trim()&&v.draft.trim()!==v.saved){
      replacement=()=>compose(s,voice)
      $('confirmDraft').hidden=false;$('keepDraft').focus();return
    }
    compose(s,voice)
  }
  $('keepDraft').onclick=()=>{$('confirmDraft').hidden=true}
  $('replaceDraft').onclick=()=>{$('confirmDraft').hidden=true;replacement?.()}
  async function compose(s,voice){
    if(s.busy||s!==current)return
    const v=s.value,source=usable(v)
    s.busy='正在整理你说过的话…';s.error=s.draftError=''
    controls()
    try{
      const raw=source.map(m=>m.content).join('\n\n')
      let text=raw
      if(voice!=='exact'){
        try{text=await generate(source,'draft',voice)}
        catch{voice='exact';s.draftError='本地模型暂时不可用。已保留你的原话，可以修改，或切换口吻重试。'}
      }
      v.voice=voice;v.draft=text;v.compiled=v.revision;v.needsReview=false
      await persist(s)
      if(current===s)view(true)
    }finally{s.busy='';if(current===s)controls()}
  }
  $('makeDraft').onclick=()=>propose(current.value.voice)
  $('viewDraft').onclick=()=>view(true)
  $('regenerate').onclick=()=>propose(current.value.voice,true)
  $('backTalk').onclick=()=>view(false)
  for(const b of voices)b.onclick=()=>propose(b.dataset.voice)
  paper.oninput=()=>{
    current.value.draft=paper.value
    persist(current);controls()
  }
  $('storeDiary').onclick=async()=>{
    const s=current,v=s.value
    if(s.busy||v.needsReview||!v.draft.trim()||s.conflict||v.saved===v.draft.trim())return
    s.busy='正在放进小屋…';controls()
    const old=v.saved
    v.saved=v.draft.trim()
    const ok=await persist(s,true)
    if(!ok)v.saved=old
    s.busy=''
    if(s===current)controls()
    if(ok){
      const reveal=s===current&&dialog.open
      if(reveal)dialog.close()
      afterSave(v.date,reveal)
    }
  }
  return {open,active:()=>dialog.open}
}
