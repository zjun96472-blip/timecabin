const $=id=>document.getElementById(id)
const expand='M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5'
const shrink='M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5'

export function installFullscreen(){
  const root=document.documentElement,gate=$('gate'),gaze=$('stargaze')
  const buttons=[$('skyFullscreen'),$('roomFullscreen')]
  const active=()=>document.fullscreenElement===root
  const canEnter=document.fullscreenEnabled&&root.requestFullscreen
  let busy=false,autoGaze=false,timer,notice,screenLock=null,acquiring=false

  function hint(text){
    const out=$(gate.open?'skyScreenHint':'roomScreenHint')
    clearTimeout(notice)
    out.textContent=text;out.hidden=false
    notice=setTimeout(()=>{out.hidden=true},3200)
  }

  async function keepAwake(){
    if(!active()||document.hidden){
      const old=screenLock
      screenLock=null
      if(old)await old.release().catch(()=>{})
      return
    }
    if(acquiring||screenLock||!navigator.wakeLock)return
    acquiring=true
    try{
      const handle=await navigator.wakeLock.request('screen')
      if(!active()||document.hidden){await handle.release();return}
      screenLock=handle
      handle.addEventListener('release',()=>{if(screenLock===handle)screenLock=null},{once:true})
    }catch{
      // Fullscreen is independent of the browser's screen wake lock policy.
    }finally{acquiring=false}
  }

  function reveal(){
    clearTimeout(timer)
    root.classList.remove('quiet-view')
    if(active()&&!document.hidden)timer=setTimeout(fade,4000)
  }
  function fade(){
    if(!active()||document.hidden)return
    if(gate.open?!gate.classList.contains('gazing'):
      document.querySelector('dialog[open],#climate:not([hidden]),#viewer:not([hidden]),#captureModal:not([hidden]),#chronicle:not([hidden]),#detailPanel.is-open')){
      timer=setTimeout(fade,1000)
      return
    }
    root.classList.add('quiet-view')
  }
  function refresh(){
    const full=active()
    if(full&&gate.open&&!gaze.hidden&&!gate.classList.contains('gazing')){
      gaze.click();autoGaze=true
    }else if(!full&&autoGaze){
      if(gate.open&&gate.classList.contains('gazing'))gaze.click()
      autoGaze=false
    }
    for(const button of buttons){
      const title=full?'退出全屏':button===buttons[0]?'全屏观星':'全屏欣赏'
      button.setAttribute('aria-label',title);button.title=title
      button.querySelector('path').setAttribute('d',full?shrink:expand)
    }
    reveal();keepAwake()
  }
  async function toggle(){
    if(busy)return
    busy=true
    try{
      if(active())await document.exitFullscreen()
      else if(canEnter)await root.requestFullscreen()
      else throw Error()
    }catch{
      hint(matchMedia('(pointer: fine)').matches?'浏览器未允许全屏，可在独立浏览器中按 F11。':'当前浏览器不支持全屏，请用系统浏览器打开。')
    }finally{busy=false}
  }
  for(const button of buttons){
    button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path/></svg>'
    button.hidden=false;button.onclick=toggle
  }
  document.addEventListener('fullscreenchange',refresh)
  document.addEventListener('visibilitychange',()=>{reveal();keepAwake()})
  window.addEventListener('pagehide',()=>screenLock?.release().catch(()=>{}))
  for(const type of ['pointermove','pointerdown','pointerup','wheel','keydown','focusin']){
    window.addEventListener(type,event=>{
      if(!active())return
      if(type==='pointerdown'&&root.classList.contains('quiet-view')&&event.pointerType==='touch'){
        event.preventDefault();event.stopImmediatePropagation()
      }
      reveal()
    },{capture:true,passive:type!=='pointerdown'})
  }
  refresh()
}
