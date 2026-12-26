import * as T from './vendor/engine.js'
import {footpath,surface} from './footpath.js'
import {craft,group} from './traveller.js'
import {brickTraveller} from './brick-traveller.js'

const V=(...a)=>new T.Vector3(...a)
const {lerp,smootherstep:ease}=T.MathUtils

function fittings(scene,door,kit){
  const {paint,oval,box,ring,profile,cord}=kit
  const brass=paint(0xfeb845,.27,.54,0x532402),dark=paint(0x321b17,.53,.3)
  const gold=paint(0xffd56d,.23,.44,0xa14d0a)
  const key=group(scene)
  key.name='星纹铜钥匙'
  ring(key,gold,0,0,0,.063,.012)
  ring(key,brass,0,0,0,.047,.005)
  for(const s of [-1,1])oval(key,gold,0,0,0,.011,.043,.012).rotation.z=s*Math.PI/4
  const stem=box(key,gold,0,-.149,0,.026,.186,.024)
  for(const y of [-.078,-.103,-.19])oval(key,brass,0,y,0,.025,.012,.02)
  for(const y of [-.212,-.235])box(key,gold,.018,y,0,.056,.014,.021)
  const lock=group(door,1.224,.747,.153)
  oval(lock,dark,0,0,0,.086,.115,.023)
  oval(lock,brass,0,0,.016,.072,.102,.021)
  oval(lock,dark,0,.012,.038,.023,.024,.006)
  box(lock,dark,0,-.015,.039,.026,.048,.007)
  const bell=group(scene,.394,1.892,3.281)
  bell.name='门廊铜铃'
  box(bell,dark,0,-.112,-.103,.226,.464,.124)
  box(bell,brass,0,-.113,-.036,.18,.415,.022)
  box(bell,dark,0,-.113,-.02,.156,.381,.018)
  cord(bell,brass,.019,[[0,.002,0],[0,.074,.098],[0,.059,.198],[0,.004,.217]])
  const cup=group(bell,0,0,.217)
  ring(cup,gold,0,-.015,0,.032,.008)
  profile(cup,brass,0,0,0,[[.132,-.229],[.14,-.218],[.111,-.191],[.095,-.152],[.084,-.084],[.056,-.052],[0,-.045]])
  for(const [r,y] of [[.131,-.226],[.114,-.198],[.083,-.088]]){
    ring(cup,gold,0,y,0,r,.008).rotation.x=1.571
  }
  const pull=group(cup,0,-.247,0)
  oval(pull,gold,0,0,0,.037)
  box(pull,brass,0,-.073,0,.015,.14,.015)
  const loop=ring(pull,gold,0,-.18,0,.053,.012)
  return {key,stem,loop,cup,pull,lock,gold}
}

export function doorstep({scene,camera,canvas,door,listen,guest,choose,audio,reduce}){
  const hint=document.getElementById('porchHint'),gate=document.getElementById('gate')
  const kit=craft(),actor=brickTraveller(scene,kit)
  const {key,stem,loop,cup,pull,lock,gold}=fittings(scene,door,kit)
  const ray=new T.Raycaster(),v=new T.Vector2(),ball=new T.Sphere()
  let clock=0,age=0,mode='approach',hover='',down,kind='',cue=0,focus=0
  let ready,resolve
  const plain=guest?'轻敲屋门，或拉响右侧的铜铃':'拿起包边的钥匙回家　·　敲门或拉铃来访'
  const onPath=guest?'点屋门或铜铃，走回门前':'点锁孔回家　·　点屋门或铜铃来访'
  const copy={key:'拿起钥匙，开门回家',knock:'敲敲屋门，拜访屋主',bell:'拉响铜铃，拜访屋主'}
  const stand=V(-1.07,.455,4.123),start=V(-.78,.421,4.91)
  const walkHint=document.getElementById('walkHint')
  const roaming=()=>active()&&mode==='idle'
  const walker=footpath(canvas,listen,roaming,stand,select)
  const follow=stand.clone()
  const fill=new T.PointLight(0xffd59c,3.8,5,1.55)
  scene.add(fill)
  const positions={key:V(-.674,.455,3.802),knock:V(-1.07,.455,3.744),bell:V(-.126,.455,3.817)}
  const hole=lock.localToWorld(V(0,.012,.04))
  const pickup=V(),hand=V(),tmp=V()
  key.visible=!guest
  function active(){return gate.dataset.scene==='porch'&&!gate.classList.contains('gazing')}
  const tip=matchMedia('(pointer:coarse)').matches?'在空地上拖动行走，松手停下':'WASD 或方向键行走　·　走到门前按 F 开门'
  function change(next){
    mode=next;age=0;cue=0
    delete gate.dataset.strolling
    gate.dataset.porch=next
    canvas.classList.remove('over-prop')
    if(next==='idle'){
      hover=''
      hint.textContent=plain
      walkHint.textContent=tip
      canvas.tabIndex=0
      canvas.removeAttribute('aria-hidden')
      canvas.setAttribute('role','group')
      canvas.setAttribute('aria-label','方向键或 WASD 走动，'+(guest?'':'走到门前按 F 开门，')+'按 N 敲门，按 B 拉铃来访')
      canvas.setAttribute('aria-keyshortcuts',guest?'N B':'F N B')
      canvas.focus({preventScroll:true})
    }
  }
  change('approach')
  hint.textContent='时光小屋'
  function hit(e){
    v.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2)
    ray.setFromCamera(v,camera)
    function near(object,radius){
      object.getWorldPosition(ball.center)
      ball.radius=radius
      return ray.ray.intersectsSphere(ball)
    }
    const backVisible=Math.cos(actor.root.rotation.y)>.12
    if(!guest&&(near(key,walker.walking?.135:.196)||near(stem,.13)||backVisible&&near(actor.bag,.224)||near(lock,.135)||near(door.userData.knob,.146)))return 'key'
    if(near(cup,.183)||near(pull,.198)||near(loop,.137))return 'bell'
    if(ray.intersectObject(door,true).length&&!near(actor.head,.237)&&!near(actor.bag,.235))return 'knock'
    return ''
  }
  let dragTime=0
  function release(commit=false){
    walker.endDrag()
    down=null
    if(mode!=='carrying')return
    change(commit?'acting':'returning')
    age=commit?dragTime:.77*(1-dragTime/1.62)
    cue=1
    hint.textContent=commit?copy.key:plain
  }
  function select(which){
    if(down||!active()||mode!=='idle'||!which||guest&&which==='key')return
    audio('start')
    if(walker.summon(which)){
      hint.textContent='走到门前…'
      hover=''
      return
    }
    walker.stop()
    kind=which;change('acting');hover=''
    hint.textContent=copy[kind]
  }
  listen(gate,'keydown',e=>{
    if(!roaming()||e.repeat||e.ctrlKey||e.altKey||e.metaKey)return
    if(e.code==='KeyF'||e.code==='KeyE'){
      e.preventDefault()
      select(guest?'knock':walker.point.z<4.38?'key':walker.point.x>-.22?'bell':'key')
    }
  })
  listen(canvas,'keydown',e=>{
    if(!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey)select(({KeyF:'key',KeyK:'key',KeyN:'knock',KeyB:'bell'})[e.code])
  })
  listen(canvas,'pointerdown',e=>{
    if(!e.isPrimary||down){release();return}
    if(!active()||mode!=='idle'||e.button!==0)return
    walker.stop()
    canvas.focus({preventScroll:true})
    const target=hole.clone().project(camera)
    down={id:e.pointerId,x:e.clientX,y:e.clientY,which:hit(e),
      dx:(target.x+1)*innerWidth*.5-e.clientX,dy:(1-target.y)*innerHeight*.5-e.clientY}
    canvas.setPointerCapture(e.pointerId)
  })
  listen(canvas,'pointermove',e=>{
    if(!active()||mode!=='idle'&&mode!=='carrying')return
    if(down?.id===e.pointerId&&!down.which){
      if(Math.hypot(e.clientX-down.x,e.clientY-down.y)>8)down.dragged=true
      if(down.dragged)walker.drag(down,e)
      return
    }
    if(down?.id===e.pointerId&&down.which==='key'&&walker.walking)return
    if(down?.id===e.pointerId&&down.which==='key'&&down.dx>32){
      const dx=e.clientX-down.x,dy=e.clientY-down.y
      if(mode==='idle'&&dx>6){
        kind='key';change('carrying');audio('key')
        hint.textContent='把钥匙送到锁孔'
      }
      if(mode==='carrying'){
        const along=(dx*down.dx+dy*down.dy)/(down.dx**2+down.dy**2)
        dragTime=.37+1.09*T.MathUtils.clamp(along,0,1)
        return
      }
    }
    if(down&&down.which==='bell'&&e.clientY-down.y>19&&Math.abs(e.clientX-down.x)<16){
      down=null;select('bell');return
    }
    if(down&&Math.hypot(e.clientX-down.x,e.clientY-down.y)>12)down=null
    if(e.pointerType==='touch')return
    const which=hit(e)
    if(hover!==which){
      hover=which;hint.textContent=copy[which]||plain
      canvas.classList.toggle('over-prop',!!which)
    }
  })
  listen(canvas,'pointerup',e=>{
    if(mode==='carrying'){
      release(down?.id===e.pointerId&&dragTime>1.15&&Math.hypot(e.clientX-down.x-down.dx,e.clientY-down.y-down.dy)<Math.max(40,innerHeight*.10))
      return
    }
    const p=down;down=null
    walker.endDrag()
    if(p?.id!==e.pointerId||p.dragged||!roaming())return
    if(Math.hypot(e.clientX-p.x,e.clientY-p.y)>=13){
      if(p.which==='key'&&walker.walking&&Math.hypot(e.clientX-p.x-p.dx,e.clientY-p.y-p.dy)<Math.max(40,innerHeight*.10))select('key')
      return
    }
    if(p.which)select(p.which)
    else{
      ray.setFromCamera(v.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),camera)
      walker.aim(ray.ray)
    }
  })
  for(const type of ['pointercancel','lostpointercapture'])listen(canvas,type,()=>release())
  listen(window,'blur',()=>release())
  listen(document,'visibilitychange',()=>{if(document.hidden)release()})

  function update(dt,state,entering){
    if(state==='sky'){walker.stop();release();return}
    clock+=dt;age+=dt
    const t=reduce?0:clock
    const duration=kind==='bell'?1.91:kind==='key'?1.62:1.72
    if(mode==='approach'&&(reduce||age>1.75))change('idle')
    if(mode==='returning'&&age>.77){kind='';change('idle')}
    if(mode==='acting'&&age>duration){
      change('waiting')
      canvas.tabIndex=-1
      canvas.removeAttribute('aria-keyshortcuts')
      choose(kind)
    }
    if(mode==='idle'){
      walker.update(dt)
      if(walker.walking){
        const state=walker.point.z>5.78?'path':walker.point.z>4.8?'steps':'deck'
        if(gate.dataset.strolling!==state){
          gate.dataset.strolling=state
          walkHint.textContent=state==='path'?'点选后，角色会自己走回门前':tip
        }
      }
      if(walker.stride>.1)hover=''
      const message=gate.dataset.strolling==='path'?onPath:plain
      if(!walker.pending&&!hover&&mode==='idle'&&hint.textContent!==message)hint.textContent=message
    }
    const free=mode==='idle'&&walker.walking
    const arrival=mode==='unlocked'
    const approach=mode==='approach'?ease(age,0,1.75):1
    const retreat=mode==='returning'
    const action=mode==='carrying'?dragTime:retreat?duration*(1-Math.min(1,age/.77)):mode==='acting'?age:mode==='waiting'||arrival?duration:0
    const walk=ease(action,.06,kind==='bell'?1.06:.81)
    const exit=arrival?ease(age,kind==='key'?.56:0,kind==='key'?1.6:1.24):0
    const actorPos=actor.root.position
    actorPos.lerpVectors(start,stand,approach)
    actorPos.y=lerp(start.y,stand.y,ease(approach,.1,.31))
    if(kind)actorPos.lerp(positions[kind],walk)
    actorPos.lerp(tmp.set(-1.434,.455,4.03),exit)
    if(free)actorPos.copy(walker.point)
    actor.root.rotation.y=free?walker.heading:-.29-.196*walk-.29*exit
    actor.root.visible=!entering||camera.position.z>3.3
    const phase=(approach*2+walk*(kind==='bell'?4:2)+exit*4)*Math.PI
    const stride=Math.max(Math.sin(approach*Math.PI),Math.sin(walk*Math.PI),Math.sin(exit*Math.PI))
    let reach=0
    pickup.set(.415,.822,.326).applyQuaternion(actor.root.quaternion).add(actorPos)
    const stowed=arrival?ease(age,.38,1.44):0
    key.visible=!guest&&(kind==='key'||!kind||walk<1)
    key.scale.setScalar(kind&&kind!=='key'?1-walk:1)
    key.position.copy(pickup)
    key.rotation.set(0,free?walker.heading:0,.14+.12*Math.sin(t*2.65)+(free?.23*walker.stride*Math.sin(walker.phase):0),'YXZ')
    gold.emissiveIntensity=1.65+.58*Math.sin(3*t)+(hover==='key'||hover==='bell'?1.5:0)
    if(kind==='key'){
      const take=ease(action,.39,1.46)*(1-stowed),twist=arrival?ease(age,0,.38)*(1-ease(age,.4,.74)):0
      key.position.lerp(tmp.copy(hole).add(V(0,0,.203)),take)
      key.position.x+=.249*Math.sin(take*Math.PI)
      key.position.y+=.118*Math.sin(take*Math.PI)
      key.rotation.set(1.57*take,0,.14*(1-take)+1.55*twist,'ZXY')
      hand.copy(key.position).add(V(-.035,.01,.022))
      reach=ease(action,0,.38)*(1-(arrival?ease(age,1.35,1.59):0))
      if(mode==='acting'&&!cue&&action>.38){audio('key');cue++}
    }else if(kind==='knock'){
      const knocks=[.862,1.136,1.412]
      const beat=Math.min(...knocks.map(at=>Math.abs(action-at)))
      hand.set(-.62,1.626,3.403+.145*ease(beat,0,.13))
      reach=retreat?0:ease(action,.22,.75)*(1-ease(action,1.47,1.72))
      if(mode==='acting'&&action>=knocks[cue]){audio('knock');cue++}
    }else if(kind==='bell'){
      const tug=retreat?0:ease(action,1.14,1.34)-ease(action,1.36,1.53)
      pull.position.y=-.247-.09*tug
      const ring=Math.max(0,age-1.33)
      cup.rotation.z=(mode==='acting'?.26*Math.sin(18*ring)*Math.exp(-4*ring):0)
      loop.getWorldPosition(hand)
      hand.z+=.025
      reach=retreat?0:ease(action,.71,1.14)*(1-ease(action,1.39,1.8))
      if(mode==='acting'&&!cue&&action>=1.33){audio('bell');cue++}
    }
    if(free)actor.pose(t,walker.phase,walker.stride,0,hand,0,surface)
    else actor.pose(t,phase,stride,reach,hand,1-walk)
    if(ready&&exit===1){resolve();ready=null}
    if(entering)return
    const portrait=camera.aspect<.87||innerWidth<=900&&camera.aspect<1.05
    const form=state==='keyForm'||state==='arrival'
    focus=lerp(focus,form?1:0,reduce?1:1-Math.exp(-dt*4))
    const close=1-approach
    const z=portrait?3.22+1.55/(Math.tan(camera.fov*Math.PI/360)*camera.aspect):4.12+1.53/Math.tan(camera.fov*Math.PI/360)
    follow.lerp(free?actorPos:stand,reduce?1:1-Math.exp(-dt*10))
    const step=follow.z-stand.z,travel=ease(step,.06,2.35)
    const dx=follow.x-stand.x,dy=follow.y-stand.y
    fill.position.set(follow.x+1.1,follow.y+2.25,follow.z+1.26)
    fill.intensity=2.6+travel*3.45
    const side=lerp(dx*.72,dx-.49,travel)
    camera.position.set(-.353+.28*close+.278*walk*(1-exit)+side,1.755+.51*close+dy*.5+.47*travel,
      z+3.38*close-.29*focus+step+.58*travel)
    camera.lookAt(-.575-.11*exit+side,1.527+.22*close+dy+.19*travel,3.36+step)
    return {shift:portrait?0:.185*focus,up:portrait?-.183*focus:0}
  }
  return {
    update,
    back(){
      hint.textContent=plain
      change('returning')
    },
    unlock(){
      change('unlocked')
      if(kind==='key')audio('turn')
      ready=new Promise(done=>{resolve=done})
      return ready
    }
  }
}
