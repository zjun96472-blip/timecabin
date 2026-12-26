import * as T from './vendor/engine.js'
import {listFriends,decideFriend} from './vault.js'
import {guest,setupTour} from './tour.js'
import {roomOffset} from './walk-in.js'
import {brickTraveller} from './brick-traveller.js'
import {craft} from './traveller.js'
import {makeWorld} from './world.js'
import {memoryData} from './memories.js'
import {library,names,today,albums} from './archive.js'
import {chat} from './chat.js'
import {passage} from './passage.js'
const $=s=>document.getElementById(s)
const canvas=$('worldCanvas'), panel=$('detailPanel'), modal=$('captureModal')
import {soundscape} from './sound.js'
import {wallAlmanac} from './wall-almanac.js'
import {weather} from './weather.js'
import {journal,phonograph} from './objects.js'
const world=await makeWorld(canvas)
const {scene,camera,home,composer,picks,bloom}=world
const hero=brickTraveller(scene,craft())
hero.root.visible=false
const V=(...a)=>new T.Vector3(...a)
const boards=wallAlmanac(world)
const labels={...names,calendar:'月历',forecast:'天气预报'}
const views={
  ...boards.views,
  film:[[-1.82,2,.56],[-3.58,1.38,-.42]],
  travel:[[-2.83,2,-1.14],[-3.02,2.11,-3.07]],
  books:[[2.17,1.84,-1.09],[2.94,1.76,-2.86]],
  music:[[2.54,2.48,.12],[3.46,1.5,-.45]],
  diary:[[-1.39,1.94,2.42],[-1.284,1.01,1.856]]
}
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
const sound=soundscape(toast)
const climate=weather(world,reduce,sound)
const player=phonograph(world,reduce,toast,guest?null:file=>{
  capture('music')
  const data=new DataTransfer()
  data.items.add(file)
  $('mediaFile').files=data.files
})
const db=await library(toast)
const archive=albums(world,db,player,toast)
let day=null,selected='',saving=false,lastRevision=0
const allNotes=()=>day?day.notes:db.entries()
const diaryNotes=()=>allNotes().filter(n=>n.kind==='diary')
archive.setPhotos(allNotes())
const space=passage(world,archive,reduce,visit,()=>visit(null))
const book=journal(world,diaryNotes(),reduce,sound)
const friend=guest?{active:()=>false}:chat(db,climate,()=>{
  stopWalk();close();updatePrompt(null)
  $('climate').hidden=true;$('ambience').setAttribute('aria-expanded','false')
},(date,reveal)=>{
  selected=date
  if(reveal){
    visit(db.moments().find(d=>d.date===date),'diary')
    toast(date+'　·　已放进当天的日记本')
  }else book.reset(diaryNotes(),day?.date)
})
const keys=new Set(),ray=new T.Raycaster()
const locked=()=>document.pointerLockElement===canvas
let active=null,drag=null,walk=false,returnPose,flight,hover,flash=0
let viewMode='third',thirdYaw=0,thirdPitch=.1,walkTime=0
const pins=Object.keys(views).map(k=>{
  const b=document.createElement('button')
  if(boards.views[k])b.dataset.board=k
  b.textContent=labels[k]; b.onclick=()=>open(k)
  $('pins').append(b)
  return [b,k==="film"?V(-3.67,1.93,-.24):V(...views[k][1])]
})
$('pins').hidden=true
$('marks').onclick=()=>{
  $('pins').hidden=!$('pins').hidden
  $('marks').setAttribute('aria-pressed',String(!$('pins').hidden))
  if(active)close()
}
function toast(msg){
  $('toast').textContent=msg
  $('toast').classList.add('visible')
  clearTimeout(toast.t)
  toast.t=setTimeout(()=>$('toast').classList.remove('visible'),1650)
}
function pose(){return {p:camera.position.clone(),q:camera.quaternion.clone(),offset:camera.view?.enabled?camera.view.offsetX:0,y:camera.view?.enabled?camera.view.offsetY:0}}
function fly(dest){
  flight={dest,start:pose(),time:performance.now(),duration:reduce?0:730}
}
function focus(kind){
  const [eye,center]=views[kind]
  const p=V(...eye)
  if(boards.views[kind]){
    const dist=Math.max(1.02,.63/camera.aspect)/Math.tan(camera.fov*Math.PI/360)
    p.set(center[0]-Math.sign(center[0])*dist,center[1],center[2])
    const q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(p,V(...center),V(0,1,0)))
    return fly({p,q,offset:0,y:0})
  }
  if(kind==='diary'||kind==='music'){
    const target=V(...center)
    const available=innerWidth<=820?camera.aspect:camera.aspect*(1-(panel.offsetWidth+50)/innerWidth)
    const desired=(kind==='diary'?.54:.69)/(Math.tan(camera.fov*Math.PI/360)*available)
    p.sub(target).setLength(Math.max(desired,kind==='diary'?.94:1.23)).add(target)
  }
  const q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(p,V(...center),V(0,1,0)))
  fly({p,q,offset:innerWidth<=820?0:panel.offsetWidth/2+12,y:innerWidth<=820?innerHeight*.2:0})
}
function animateFlight(now){
  const {start,dest,time,duration}=flight
  let t=duration?T.MathUtils.clamp((now-time)/duration,0,1):1
  const s=t*t*(3-2*t)
  camera.position.lerpVectors(start.p,dest.p,s)
  camera.quaternion.slerpQuaternions(start.q,dest.q,s)
  camera.setViewOffset(innerWidth,innerHeight,T.MathUtils.lerp(start.offset,dest.offset,s),T.MathUtils.lerp(start.y,dest.y,s),innerWidth,innerHeight)
  if(t>=1){if(!active)camera.clearViewOffset();flight=null}
}
addEventListener('resize',()=>{if(active)focus(active)})
function showContents(kind){
  const d=memoryData[kind]
  $('panelTitle').textContent=names[kind]
  $('panelKicker').textContent=day?day.date+'　/　'+(day.sample?'示例':'这一天'):'时光小屋　/　我的收藏'
  $('panelBody').innerHTML='<div class="panel-body"><button class="panel-action" id="addHere">＋　新记录</button><div id="notes"></div><div class="panel-rule"></div><span class="panel-date">示例　'+d.date+'</span><h3>'+d.name+'</h3><p>'+d.copy+'</p><div class="panel-meta">'+d.meta.map(([a,b])=>'<div><label>'+a+'</label><span>'+b+'</span></div>').join('')+'</div></div>'
  if(guest){
    $('panelKicker').textContent='朋友来访　/　示例内容'
    const wrap=$('notes').parentElement
    if(kind==='diary'||kind==='music'){
      const box=document.createElement('div')
      box.id='living'
      if(kind==='diary'){wrap.replaceChildren(box);book.mount(box)}
      else{
        wrap.replaceChildren(box,$('notes'))
        player.mount(box)
      }
    }else wrap.replaceChildren($('notes'))
    if(kind!=='diary'){
      const list=day?day.notes.filter(n=>n.kind===kind):db.moments().flatMap(m=>m.notes.filter(n=>n.kind===kind))
      archive.render(list)
    }
    panel.scrollTop=0
    return
  }
  if(day){
    const wrap=$('notes').parentElement
    wrap.replaceChildren($('addHere'),$('notes'))
  }
  $('addHere').onclick=()=>capture(kind)
  if(kind==='diary'||kind==='music'){
    const box=document.createElement('div')
    box.id='living'
    if(kind==='diary'){
      $('addHere').parentElement.replaceChildren(box,$('addHere'))
      book.mount(box)
      panel.scrollTop=0
      return
    }
    $('addHere').before(box)
    player.mount(box)
  }
  archive.render(allNotes().filter(n=>n.kind===kind))
  panel.scrollTop=0
}
function open(kind){
  if(!kind)return
  stopWalk()
  if(!active && !flight)returnPose=pose()
  updatePrompt(null)
  active=kind;hover=null
  const wall=!!boards.views[kind]
  $('wallBack').hidden=!wall
  if(!wall)showContents(kind)
  panel.classList.toggle('is-open',!wall);panel.inert=wall
  panel.setAttribute('aria-hidden',String(wall))
  document.body.classList.add('focus')
  focus(kind)
}
function close(){
  if(!active)return
  active=null
  $('wallBack').hidden=true
  canvas.style.cursor='grab'
  panel.classList.remove('is-open');panel.inert=true
  panel.setAttribute('aria-hidden','true')
  document.body.classList.remove('focus')
  fly(returnPose)
}
$('closePanel').onclick=close
$('wallBack').onclick=close
for(const kind of Object.keys(boards.views)){
  $(kind==='calendar'?'showCalendar':'showForecast').onclick=()=>{
    if(!$('climate').hidden)$('ambience').click()
    open(kind)
  }
}
setupTour(labels,open,launch,listFriends,decideFriend)
function filesForKind(){
  const kind=$('memoryType').value
  $('cloudHint').hidden=$('attachment').hidden=!['music','travel'].includes(kind)
  $('mediaFile').value=''
  $('mediaFile').accept=kind==='travel'?'image/*':'audio/*'
  $('attachmentName').textContent=kind==='travel'?'添加照片':'添加音频'
}
function capture(kind){
  if(guest)return
  stopWalk()
  $('memoryType').value=kind||'diary'
  $('recordDate').value=(day?.date||today()).replaceAll('.','-')
  filesForKind()
  modal.hidden=false;$('memoryInput').focus()
}
if(!guest)setupCapture()
function setupCapture(){
  $('memoryType').onchange=filesForKind
  $('newMemory').onclick=()=>capture(boards.views[active]?null:active)
  $('closeCapture').onclick=()=>{if(!saving)modal.hidden=true}
  modal.onclick=e=>{if(e.target===modal&&!saving)modal.hidden=true}
  $('saveMemory').onclick=async()=>{
    if(saving)return
    const kind=$('memoryType').value,text=$('memoryInput').value.trim()
    const file=$('mediaFile').files[0]
    if(!text&&!file)return toast('写下一句话，或添加照片、歌曲')
    const date=$('recordDate').value.replaceAll('-','.')
    if(!/^\d{4}\.\d{2}\.\d{2}$/.test(date))return toast('请选择记录日期')
    const controls=modal.querySelectorAll('input,select,textarea,button')
    if(file)$('saveMemory').textContent='上传中…'
    saving=true;controls.forEach(o=>o.disabled=true)
    try{
      await db.add({kind,date,text,...climate.snapshot()},file)
    }catch(err){
      toast(err.name==='QuotaExceededError'?'浏览器空间不足，内容仍在输入框中':err.message||'写入失败，草稿已保留')
      return
    }finally{$('saveMemory').textContent='放进小屋';saving=false;controls.forEach(o=>o.disabled=false)}
    selected=date
    if(day){
      if(day.date!==date)player.unload()
      day=db.moments().find(d=>d.date===date)
      climate.recall(day);updateBar()
    }
    book.reset(diaryNotes(),day?.date)
    archive.setPhotos(allNotes())
    modal.hidden=true;$('memoryInput').value='';$('mediaFile').value=''
    open(kind);toast(file?'原文件已存入 123 云盘':date+'　·　已存入小屋')
  }
}
function cast(x=innerWidth/2,y=innerHeight/2){
  ray.setFromCamera({x:2*x/innerWidth-1,y:1-2*y/innerHeight},camera)
  const first=ray.intersectObjects(picks,false)[0]
  if(first && (!walk||first.distance<3.2)){
    if(first.object.parent.name==='Outside'||first.object.parent.name==='Window')return 'time'
    return first.object.userData.kind
  }
}
function select(k){
  if(k==='time')launch()
  else if(k)open(k)
}
function updatePrompt(kind){
  hover=kind
  const prompt=$('objectPrompt')
  prompt.hidden=!kind||!!active||!!flight
  prompt.textContent=kind?(walk?'E　':'')+(kind==='time'?'穿梭时间':labels[kind]):''
  canvas.style.cursor=kind?'pointer':'grab'
}
function look(dx,dy){
  if(viewMode==='third'){
    thirdYaw-=dx*.004
    thirdPitch=T.MathUtils.clamp(thirdPitch-dy*.003,-.35,.48)
    return
  }
  camera.rotation.y-=dx*.004
  camera.rotation.x=T.MathUtils.clamp(camera.rotation.x-dy*.004,-1.48,1.48)
}
function followHero(){
  if(!walk||viewMode!=='third')return
  const p=hero.root.position
  const distance=3.25
  camera.position.set(p.x+Math.sin(thirdYaw)*distance,p.y+1.72+thirdPitch*1.4,p.z+Math.cos(thirdYaw)*distance)
  camera.lookAt(p.x,p.y+1.05,p.z)
}
function toggleView(){
  if(!walk)return
  viewMode=viewMode==='third'?'first':'third'
  hero.root.visible=viewMode==='third'
  if(viewMode==='first'){
    camera.position.set(hero.root.position.x,1.65,4.18)
    camera.lookAt(hero.root.position.x,1.55,-1.15)
  }else followHero()
  toast(viewMode==='third'?'第三视角':'第一视角')
}
function focusedHit(e){
  ray.setFromCamera({x:2*e.clientX/innerWidth-1,y:1-2*e.clientY/innerHeight},camera)
  return ray.intersectObjects(picks,false)[0]?.object
}
canvas.onpointerdown=e=>{
  drag={x:e.clientX,y:e.clientY,id:e.pointerId,moved:false}
  if(!locked())canvas.setPointerCapture(e.pointerId)
}
canvas.onpointermove=e=>{
  if(flight||locked())return
  if(active){
    const target=focusedHit(e)
    canvas.style.cursor=target?.userData.page||(active==='music'&&target?.userData.kind==='music')?'pointer':'zoom-out'
    return
  }
  if(drag){
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    if(drag.moved||Math.hypot(dx,dy)>4){
      drag.moved=true;look(dx,dy);drag.x=e.clientX;drag.y=e.clientY;updatePrompt(null)
    }
  }else if(!walk)updatePrompt(cast(e.clientX,e.clientY))
}
canvas.onpointerup=e=>{
  if(drag&&!drag.moved&&!flight){
    if(active){
      const hit=focusedHit(e)
      if(active==='diary'&&hit?.userData.page)book.flip(hit.userData.page)
      else if(active==='music'&&hit?.userData.kind==='music')player.toggle()
      else close()
    }else select(walk?cast():cast(e.clientX,e.clientY))
  }
  drag=null
}
canvas.onpointercancel=()=>drag=null
canvas.onpointerleave=()=>updatePrompt(null)
document.addEventListener('mousemove',e=>{if(locked()&&!flight)look(e.movementX*.57,e.movementY*.57)})
function walkMode(value){
  walk=value;keys.clear();drag=null;updatePrompt(null)
  hero.root.visible=value&&viewMode==='third'
  if(value){thirdYaw=camera.rotation.y;thirdPitch=.1;hero.root.position.set(0,.04,3.72);hero.root.rotation.y=thirdYaw;hero.pose(walkTime,0,0,0,null,0)}
  $('enterRoom').textContent=walk?'退出漫游':'进入漫游'
  document.body.classList.toggle('walk',walk)
  $('crosshair').hidden=!walk
  document.querySelector('.controls-hint span').textContent=walk?'WASD 移动　 E 打开　 Esc 退出':'拖动环视　·　点击物件查看'
  if(walk)camera.position.y=1.65
}
function stopWalk(){
  if(locked())document.exitPointerLock()
  walkMode(false)
}
document.onpointerlockchange=()=>walkMode(locked())
$('enterRoom').onclick=()=>{
  if(walk)return stopWalk()
  if(active)close()
  if(flight&&returnPose){camera.position.copy(returnPose.p);camera.quaternion.copy(returnPose.q)}
  flight=null;camera.clearViewOffset()
  if(returnPose && !clear(camera.position.x,camera.position.z))home()
  walkMode(true)
  try{canvas.requestPointerLock()?.catch(()=>toast('按住鼠标拖动环视'))}catch{toast('按住鼠标拖动环视')}
}
$('reset').onclick=()=>{
  stopWalk();close();flight=null;camera.clearViewOffset();home()
}
const blockers=[
 // x, z, half extents and rotation about Y
 [-1.32,1.786,1.055,.535,-.156],[2.16,1.408,.685,.64,-.59],
 [3.53,-.41,1.11,.454,-1.19],[-3.58,-.494,1.12,.39,1.16],
 [0,-2.89,1.5,.48,0],[-3.02,-3.03,1.04,.39,0],[3.02,-3.02,1.1,.4,0],
 [1.86,-2.28,.268,.268,0],[-1.86,-2.28,.291,.291,0],
 [3.69,1.846,.29,.29,0],[-3.49,1.421,.305,.305,0],
 ...[-1,1].flatMap(s=>[[2.68*s,4.71,.93,.31,0],[3.52*s,3.61,.27,.27,0]])
]
function clear(x,z){
  if(Math.abs(x)>3.91||z< -2.99||z>4.77)return false
  return !blockers.some(([a,b,w,d,r])=>{
    const c=Math.cos(r),s=Math.sin(r),X=x-a,Z=z-b
    return Math.abs(c*X-s*Z)<w+.2&&Math.abs(s*X+c*Z)<d+.2
  })
}
function move(dt){
  const p=viewMode==='third'?hero.root.position:camera.position
  const v=V(+keys.has('KeyD')-keys.has('KeyA'),0,+keys.has('KeyS')-keys.has('KeyW'))
  const moving=v.lengthSq()>0
  if(!moving){hero.pose(walkTime,0,0,0,null,0);return}
  v.normalize().applyAxisAngle(V(0,1,0),viewMode==='third'?thirdYaw:camera.rotation.y).multiplyScalar(dt*(keys.has('ShiftLeft')?3.6:2))
  if(clear(p.x+v.x,p.z)&&clear(p.x,p.z+v.z)){p.x+=v.x;p.z+=v.z}
  if(viewMode==='third'){hero.root.rotation.y=Math.atan2(v.x,v.z);walkTime+=dt*5.2;hero.pose(walkTime,walkTime,1,0,null,0)}
}
window.onkeydown=e=>{
  if(friend.active()||$('invitation').open||$('guide').open)return
  if(!$('viewer').hidden){if(e.code==='Escape')archive.hide();return}
  if(!modal.hidden){if(e.code==='Escape'&&!saving)modal.hidden=true;return}
  if(e.code==='Escape'){if(active)close();else stopWalk();return}
  if(e.code==='KeyV'&&!e.repeat){toggleView();return}
  if(e.target===$('weatherCity')||e.target===$('hour')||e.target===$('songProgress'))return
  if(active==='diary'&&['ArrowLeft','ArrowRight'].includes(e.code)){
    e.preventDefault();book.flip(e.code==='ArrowLeft'?-1:1);return
  }
  if(e.code==='KeyE'&&!active&&!e.repeat)select(walk?cast():hover||cast())
  if(!active&&!walk&&['ArrowLeft','ArrowRight'].includes(e.code))launch(e.code==='ArrowLeft'?-1:1)
  if(!active && ['KeyW','KeyA','KeyS','KeyD'].includes(e.code)&&!walk&&!flight)walkMode(true)
  if(walk)keys.add(e.code)
}
window.onkeyup=e=>keys.delete(e.code)
window.onblur=()=>{keys.clear();drag=null}
// A travelling halo of stars, at the depth of the window and the rug.
const particles=new T.BufferGeometry()
const pos=new Float32Array(720*3)
for(let i=0;i<pos.length;i+=3){
  let a=Math.random()*6.283,r=.26+Math.random()*1.06
  pos.set([Math.sin(a)*r,Math.cos(a)*r,Math.random()*6.9],i)
}
particles.setAttribute('position',new T.BufferAttribute(pos,3))
const stars=new T.Points(particles,new T.PointsMaterial({size:.018,transparent:true,blending:T.AdditiveBlending,depthWrite:false}))
scene.add(stars)
const ripple=new T.Mesh(new T.RingGeometry(.985,1,140),new T.MeshBasicMaterial({transparent:true,side:T.DoubleSide,depthWrite:false}))
ripple.rotation.x=-Math.PI/2;ripple.position.set(0,.04,-.46);scene.add(ripple)
function updateBar(){
  $('present').hidden=!day
  $('portal').querySelector('span').textContent=day?day.date+'　·　时间穿梭':'时间穿梭'
  document.querySelector('.brand-lockup p').textContent=day?(day.sample?'往日书房 · 示例':'往日书房'):climate.roomTitle()
}
function launch(step=0){
  if(space.active()||!modal.hidden||friend.active())return
  stopWalk();close();flight=drag=null
  archive.hide()
  $('climate').hidden=true;$('ambience').setAttribute('aria-expanded','false')
  if(day)player.unload()
  const days=db.moments()
  const date=selected||db.entries()[0]?.date||'2025.10.24'
  const i=days.findIndex(d=>d.date===date)
  sound.rain(0)
  space.start(days,days[T.MathUtils.clamp(i+step,0,days.length-1)].date)
}
function visit(moment,kind){
  if(day||moment)player.unload()
  day=moment
  if(day)selected=day.date
  stopWalk();close();flight=null;camera.clearViewOffset();home()
  climate.recall(day);sound.rain(+climate.snapshot().wet)
  book.reset(diaryNotes(),day?.date);archive.setPhotos(allNotes())
  updateBar()
  flash=reduce?0:1
  const hue=day?.hue||0xffd595
  ripple.material.color.set(hue);stars.material.color.set(hue)
  if(kind)open(kind)
  else if(day)toast(day.date+'　·　'+(day.sample?'示例':'')+day.notes.map(n=>names[n.kind]).filter((v,i,a)=>a.indexOf(v)===i).join('、'))
}
$('portal').onclick=()=>launch()
$('present').onclick=()=>visit(null)
let last=performance.now(),hoverAt=0,lastState=''
function drawIfChanged(){
  const stamp=[camera.position.toArray(),camera.quaternion.toArray(),camera.projectionMatrix.elements,innerWidth,innerHeight,selected,flash].join('/')
  if(stamp===lastState)return
  lastState=stamp
  composer.render()
}
addEventListener('resize',()=>{lastState=''})
canvas.addEventListener('webglcontextrestored',()=>location.reload())
function frame(now){
  const dt=Math.min(.18,(now-last)/1000);last=now
  if(space.active()){
    space.frame(dt)
    lastState=''
    requestAnimationFrame(frame)
    return
  }
  if(archive.revision!==lastRevision){lastRevision=archive.revision;lastState=''}
  if(flight)animateFlight(now)
  if(walk){
    let remaining=dt
    while(remaining>0){
      const step=Math.min(.025,remaining)
      move(step)
      remaining-=step
    }
    if(viewMode==='third')followHero()
    camera.updateMatrixWorld()
    if(now-hoverAt>90){updatePrompt(cast());hoverAt=now}
  }
  camera.updateMatrixWorld()
  if(!$('pins').hidden){
    for(const [b,p] of pins){
      const q=p.clone().project(camera)
      b.hidden=innerWidth>820&&(q.z>1||Math.abs(q.x)>(b.dataset.board ? .91 : .86)||Math.abs(q.y)>.82)
      b.style.left=(50+50*q.x)+'%';b.style.top=(50-50*q.y)+'%'
    }
  }
  flash=Math.max(0,flash-dt*.73)
  const t=1-flash
  stars.visible=ripple.visible=flash>0
  stars.position.set(0,2.09,-10.2+8*t)
  stars.rotation.z=2*t;stars.scale.x=stars.scale.y=.38+1.5*t
  stars.material.opacity=Math.sin(t*Math.PI)
  ripple.material.opacity=flash;ripple.scale.setScalar(.03+4.8*t)
  bloom.strength=.21+Math.sin(Math.PI*t)*.59
  const skyMoving=climate.tick(dt)
  const spinning=player.tick(dt)
  const writing=book.tick(dt)
  if(boards.tick(day,climate.forecast())||skyMoving||spinning||writing)lastState=''
  drawIfChanged()
  if(!entering)requestAnimationFrame(frame)
}

// The outside renderer drives both canvases on the same animation tick until
// the camera has cleared the jambs. Keep the projection, not just the pose.
let entering=$('gate').classList.contains('manual-entry')
// The GLB includes a closed door and its trim on the south wall. The
// hinged exterior leaf takes their place only for the entry shot.
const south=world.model.getObjectByName('South')
export const entrance={
  position:camera.position.clone(),rotation:camera.quaternion.clone(),fov:world.roomFov,
  draw(view,now,done){
    if(!entering)return
    camera.position.copy(view.position).add(roomOffset)
    camera.quaternion.copy(view.quaternion)
    camera.fov=view.fov
    south.visible=done
    const v=view.view
    if(done){
      camera.clearViewOffset()
      entering=false
    }else camera.setViewOffset(v.fullWidth,v.fullHeight,v.offsetX,v.offsetY,v.width,v.height)
    frame(now)
  }
}
frame(last)
$('loadingScreen').classList.add('is-hidden')
