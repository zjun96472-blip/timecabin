import {guest,friendDoor,visit} from './tour.js'
import {exterior} from './outside.js'
const $=id=>document.getElementById(id)
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
const pause=ms=>new Promise(resolve=>setTimeout(resolve,reduce?0:ms))
function chimes(){
  let ctx,master
  const button=$('introSound')
  let audible=true
  function tone(start,hz,vol,duration,to=hz,kind='sine'){
    if(!audible||!ctx)return
    const osc=ctx.createOscillator(),amp=ctx.createGain()
    const t=ctx.currentTime+start
    osc.type=kind
    osc.frequency.setValueAtTime(hz,t)
    osc.frequency.exponentialRampToValueAtTime(to,t+duration*.67)
    amp.gain.setValueAtTime(.0001,t)
    amp.gain.exponentialRampToValueAtTime(vol,t+.028)
    amp.gain.exponentialRampToValueAtTime(.0001,t+duration)
    osc.connect(amp).connect(master)
    osc.start(t);osc.stop(t+duration)
  }
  function play(first=false,final=false,latch=false,effect){
    if(!audible||!window.AudioContext)return
    try{
      if(!ctx){ctx=new AudioContext();master=ctx.createGain();master.gain.value=.5;master.connect(ctx.destination)}
      ctx.resume().catch(()=>{})
      if(effect){
        if(effect==='knock'){
          tone(0,175,.46,.135,84,'triangle');tone(0,448,.18,.08,175)
        }else if(effect==='bell'){
          for(const hz of [988,1480,2019]){tone(0,hz,.115,1.85);tone(.21,hz*.92,.063,1.33)}
        }else if(effect==='key'){
          tone(0,2136,.058,.44);tone(.07,1644,.081,.34)
        }else if(effect==='turn'){
          tone(.19,443,.13,.094,135,'triangle');tone(.32,209,.26,.14,62)
        }
        return
      }
      if(latch){
        tone(0,365,.095,.085,122,'triangle')
        tone(.075,172,.16,.16,69)
        tone(.13,188,.025,.52,268,'triangle')
        tone(.14,372,.012,.52,534)
      }
      if(first)for(const t of [0,1.18]){
        tone(t,114,.4,.48,48)
        tone(t+.21,96,.24,.3,54)
      }
      const chord=final?[220,329.63,440,493.88,659.25,880]:first?[293.66,440,587.33,880]:[587.33,880]
      chord.forEach((hz,i)=>{
        const at=i*(first?.28:.115)+(first?.45:latch?.43:0)
        tone(at,hz,.085,3.6)
        tone(at,hz*2.002,.02,1.6)
      })
    }catch{}
  }
  button.onclick=()=>{
    audible=!audible
    button.setAttribute('aria-pressed',String(audible))
    button.setAttribute('aria-label',audible?'关闭开场声音':'开启开场声音')
    if(ctx)master.gain.setTargetAtTime(audible?.5:0,ctx.currentTime,.02)
    if(audible)play()
  }
  return {play,stop(){button.onclick=null;if(ctx)setTimeout(()=>ctx.close().catch(()=>{}),3500)}}
}
export async function welcome(session,api,guard,onDraw){
  const gate=$('gate'),pass=$('passphrase'),repeat=$('repeatPass'),code=$('claimCode'),name=$('petName')
  const submit=$('enterVault'),error=$('gateError'),retry=$('retryStudy')
  // The public valley can render while the session check is in flight.
  // Keep all forms and private data behind a verified status.
  let sky
  try{
    sky=exterior(reduce)
    onDraw()
  }catch(err){
    console.error(err)
    gate.showModal()
    $('gateTitle').textContent='无法启动 3D 场景，请开启浏览器硬件加速后刷新。'
    $('awaken').hidden=true
    return
  }
  const status=await session
  if(!status){sky.stop();throw Error('无法检查登录状态')}
  if(status.protectedSetup)$('friendName').nextElementSibling.textContent='聊天保存在当前浏览器 · 未连接本机模型'
  const {ready,protectedSetup}=status
  let unlocked=status.unlocked
  const first=!ready&&!guest
  let visitor,sound,started=false,loading=false,launch=false,fast=false
  const gaze=$('stargaze')
  function toggleGaze(on){
    gate.classList.toggle('gazing',on)
    document.querySelector('.intro-layout').inert=on
    gaze.setAttribute('aria-pressed',String(on))
    gaze.querySelector('span').textContent=on?'返回':'观星'
  }
  gaze.onclick=()=>toggleGaze(!gate.classList.contains('gazing'))
  function scene(id){
    toggleGaze(false)
    gaze.hidden=id==='arrival'||id==='keyForm'&&!!visitor
    gate.dataset.scene=id
    for(const el of gate.querySelectorAll('.prologue'))el.hidden=el.id!==id
    $('skipLight').hidden=id!=='dusk'||ready
    document.querySelector('.intro-layout').scrollTop=0
    $(id).querySelector('h2')?.focus({preventScroll:true})
  }
  function profile(data){
    if(data?.nickname){
      const brand=document.querySelector('.brand-lockup p')
      const date=new Date(data.bornAt)
      brand.textContent=data.nickname+'的小屋'
      brand.title='小屋诞生于 '+date.toLocaleString('zh-CN',{hour12:false})
    }
  }
  function key(){
    scene('keyForm')
    error.textContent=''
    $('introBack').hidden=ready
    $('doorTitle').textContent=ready?'欢迎回来':name.value.trim()+'，这是你的家了。'
    $('gateInfo').textContent=ready?'输入口令，回到你的时光小屋。':protectedSetup?'只核对一次入住码，以后用口令回家。':'设一个只属于你的口令。'
    $('codeLabel').hidden=!(code.required=first&&protectedSetup)
    $('repeatLabel').hidden=!(repeat.required=first)
    pass.name='owner-passphrase'
    pass.autocomplete=ready?'current-password':'new-password'
    pass.placeholder=ready?'输入小屋口令':'至少 12 个字符'
    submit.textContent=ready?'转动钥匙':'让时间开始'
    if(ready&&innerWidth>680)pass.focus({preventScroll:true})
  }
  function begin(skip=false){
    if(started)return
    started=true
    fast=skip
    if(!skip){sky.ignite();sound.play(true)}
    scene('naming')
    // Fetch only public assets. Private records are read after login.
    if(!navigator.connection?.saveData){
      const link=document.createElement('link')
      link.rel='preload';link.as='fetch';link.crossOrigin='anonymous'
      link.href='./assets/study.glb?v=3';document.head.append(link)
      import('./world.js').catch(()=>{})
    }
  }
  function proceed(result){
    if(loading)return
    loading=true
    if(!guest)profile(result.profile)
    guard(result)
    const unlocking=visitor?.unlock()
    const walkIn=!fast&&(!!visitor||!unlocked||new URLSearchParams(location.search).has('door'))
    gate.classList.toggle('manual-entry',walkIn)
    scene('arrival')
    const name=result.profile?.nickname
    $('greetOwner').textContent=guest?'欢迎，'+result.name+'。':first?'你好，'+name+'。':name?'欢迎回家，'+name+'。':'欢迎回家。'
    $('birthText').textContent=guest?'我是小灯，带你逛逛时光小屋。':first?new Date(result.profile.bornAt).toLocaleString('zh-CN',{year:'numeric',month:'long',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false})+'，小屋有了第一天。':''
    if(first&&!fast)sound.play(false,true)
    window.addEventListener('cabin-progress',e=>{
      const fraction=e.detail
      if(fraction>0&&fraction<=1){
        $('houseLoading').querySelector('i').style.width=Math.max(3,100*fraction)+'%'
        $('houseLoading').querySelector('span').textContent=fraction>.99?'正在摆好书和唱片…':'正在点亮书房　'+Math.floor(fraction*100)+'%'
      }
    })
    async function enter(){
      if(launch)return
      launch=true
      if(walkIn){
        sound.play(false,false,true)
        await sky.walk()
      }
      gate.dataset.scene='leaving'
      if(!walkIn)await pause(900)
      gate.close();sky.stop();sound.stop()
    }
    import('./app.js').then(async({entrance})=>{
      await unlocking
      $('houseLoading').hidden=true
      if(!walkIn)return enter()
      sky.arm(enter,entrance)
    }).catch(()=>{
      $('houseLoading').hidden=true
      $('birthText').textContent='书房加载失败，请检查网络和 WebGL 支持后重试。'
      retry.hidden=false;retry.onclick=()=>location.reload()
    })
  }
  function back(){
    if(submit.disabled||loading)return
    pass.value=repeat.value=$('friendNameInput').value=''
    $('friendSwitch').hidden=$('friendLabel').hidden=true
    $('friendNameInput').required=false
    pass.minLength=12;pass.maxLength=256
    $('passLabel').textContent='小屋口令'
    $('gateError').classList.remove('waiting')
    scene('porch')
    visitor.back()
  }
  gate.oncancel=e=>{
    e.preventDefault()
    if(gate.classList.contains('gazing'))toggleGaze(false)
    else if(visitor&&gate.dataset.scene==='keyForm')back()
  }
  gate.showModal()
  sound=chimes()
  gate.addEventListener('keydown',e=>e.stopPropagation())
  const params=new URLSearchParams(location.search)
  const freshHome=!location.search&&performance.getEntriesByType('navigation')[0]?.type==='navigate'
  if(guest?status.approved:unlocked&&!freshHome&&!params.has('porch'))return proceed(status)
  if(ready||guest){
    scene('porch')
    $('porchBack').hidden=false
    $('porchBack').onclick=e=>{e.preventDefault();back()}
    visitor=sky.meet(guest,async kind=>{
      if(kind==='key'){
        if(unlocked){
          let current
          try{current=await api('status')}catch{}
          if(current?.unlocked)return proceed(current)
          unlocked=false
        }
        $('keyForm').onsubmit=ownerLogin
        key()
        return
      }
      const admit=member=>{visit(member);proceed(member)}
      if(!guest){
        $('porchHint').textContent='小灯正在应门…'
        const current=await api('friends/status').catch(()=>null)
        if(current?.approved&&current.id)return admit(current)
      }
      scene('keyForm')
      friendDoor(api,admit)
    },effect=>sound.play(false,false,false,effect))
    if(params.get('view')==='house'){
      visitor.update(0,'porch',false)
      toggleGaze(true)
    }
  }
  else{
    scene('dusk')
    $('awaken').disabled=false
    $('awaken').onclick=()=>begin()
    $('dusk').onkeydown=e=>{if(e.key==='Enter'&&e.target===$('dusk'))begin()}
    $('skipLight').onclick=()=>begin(true)
    $('dusk').tabIndex=-1
    $('dusk').focus({preventScroll:true})
  }
  $('naming').onsubmit=e=>{
    e.preventDefault()
    if(!name.value.trim()){name.focus();return}
    if(!fast)sound.play()
    key()
  }
  $('introBack').onclick=()=>{scene('naming');name.focus()}
  if(first)$('keyForm').onsubmit=ownerLogin
  async function ownerLogin(e){
    e.preventDefault()
    if(submit.disabled||loading)return
    if(first&&pass.value!==repeat.value){error.textContent='两次输入的口令不一样。';repeat.focus();return}
    if(!pass.value.trim()){error.textContent='口令不能全是空格。';return}
    submit.disabled=$('introBack').disabled=true
    error.textContent='正在核对口令…'
    try{
      const result=await api(ready?'login':'setup',{password:pass.value,ticket:code.value,nickname:name.value.trim()})
      name.value=pass.value=repeat.value=code.value=''
      proceed(result)
    }catch(e){
      error.textContent=e.message
      if(e.status===403&&first)code.focus()
      else if(e.status===401)pass.focus()
    }finally{submit.disabled=$('introBack').disabled=false}
  }
}
