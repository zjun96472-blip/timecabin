import * as T from './vendor/engine.js'
import {keepsakes} from './keepsakes.js'
import {orbit,instruments,universe,template,miniature} from './cosmos.js'
const $=id=>document.getElementById(id)
const V=(...a)=>new T.Vector3(...a)
const clamp=T.MathUtils.clamp
const labels={diary:'日记',travel:'照片',books:'阅读',music:'音乐',film:'电影'}
const glyphs={
  music:'M9 18V5L20 3V16M9 18a3.5 2.5 0 1 1-7 0 3.5 2.5 0 1 1 7 0M20 16a3.5 2.5 0 1 1-7 0 3.5 2.5 0 1 1 7 0',
  travel:'M3 4H21V20H3ZM3 17L9 11L14 16L17 13L21 17M18 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0',
  diary:'M12 6Q7 3 2 5V19Q7 17 12 20Q17 17 22 19V5Q17 3 12 6V20',
  books:'M5 19V5Q5 3 8 3H19V17H8Q5 17 5 19Q5 21 8 21H19M9 7H15',
  film:'M3 4H21V20H3ZM7 4V20M17 4V20M3 9H7M17 9H21M3 15H7M17 15H21'
}
export function passage(world,albums,reduce,visit,leave){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(49,1,.04,160)
  camera.rotation.order='YXZ'
  const canvas=$('worldCanvas'),ray=new T.Raycaster(),keys=new Set()
  let tools,sky,base,days=[],index=0,elapsed=0,tween,drag,lastScroll=0,entering=false
  const houses=new Map()
  function size(){
    camera.aspect=innerWidth/innerHeight
    camera.fov=innerWidth<=680?60:49
    camera.updateProjectionMatrix()
  }
  function destination(i){
    const target=days[i].pos.clone()
    const distance=Math.max(14.2,7.25/(camera.aspect*Math.tan(camera.fov*Math.PI/360)))
    const eye=target.clone().add(V(2.45,distance*.34+1.55,distance))
    target.y+=innerWidth<680?1.12:.42
    return {p:eye,q:new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(eye,target,V(0,1,0)))}
  }
  function fly(dest,duration,arc=0,done=null){
    tween={from:camera.position.clone(),q:camera.quaternion.clone(),dest,age:0,duration:reduce?0:duration,arc,done}
  }
  function loadNear(center){
    // Recycle distant copies. Nothing here owns the GLB geometry or original texture maps.
    for(const [i,h] of houses)if(Math.abs(i-center)>2){h.props.dispose();h.dispose();h.label.remove();houses.delete(i)}
    for(let i=Math.max(0,center-2);i<=Math.min(days.length-1,center+2);i++){
      if(houses.has(i))continue
      const h=miniature(base,tools,days[i],world,albums)
      h.props=keepsakes(h.root,days[i],albums,tools)
      h.label=document.createElement('button');h.label.textContent=days[i].date
      h.label.className='moment-label';h.label.onclick=()=>i===index?enter():choose(i)
      $('starsigns').append(h.label)
      scene.add(h.root);houses.set(i,h)
    }
  }
  function display(){
    const day=days[index]
    $('focusDate').textContent=day.date
    $('epochTitle').textContent=day.title
    $('era').textContent=(day.sample?'示例　·　':'')+String(Math.floor(day.hour)).padStart(2,'0')+':'+String(Math.floor(day.hour*60)%60).padStart(2,'0')+'　'+(day.wet?'雨':'晴')
    $('earlier').disabled=index===0;$('later').disabled=index===days.length-1
    $('artifacts').replaceChildren()
    for(const kind of new Set(day.notes.map(n=>n.kind))){
      const items=day.notes.filter(n=>n.kind===kind)
      const b=document.createElement('button')
      b.innerHTML='<svg viewBox="0 0 24 24"><path d="'+glyphs[kind]+'"/></svg>'
      if(kind==='travel'&&items.some(n=>n.thumb||n.photo)){
        const img=new Image()
        img.src=albums.source(items.find(n=>n.thumb||n.photo))
        img.alt='';b.replaceChildren(img)
      }
      const name=kind==='music'&&items[0].name?items[0].name:labels[kind]
      const text=document.createElement('span');text.textContent=name+(items.length>1?' · '+items.length:'')
      b.append(text);b.title=labels[kind]+' · '+(items[0].text||name)
      b.onclick=()=>enter(kind);$('artifacts').append(b)
    }
    $('datesRail').replaceChildren()
    const count=innerWidth<650?3:5,start=Math.max(0,Math.min(days.length-count,index-Math.floor(count/2)))
    for(let i=start;i<Math.min(days.length,start+count);i++){
      const b=document.createElement('button');b.textContent=days[i].date
      b.setAttribute('aria-current',String(i===index))
      b.onclick=()=>choose(i);$('datesRail').append(b)
    }
    $('epochIndex').textContent=String(index+1).padStart(2,'0')+'　/　'+String(days.length).padStart(2,'0')
    $('chronoSeek').value=day.date.replaceAll('.','-')
    $('chronoSeek').min=days[0].date.replaceAll('.','-')
    $('chronoSeek').max=days.at(-1).date.replaceAll('.','-')
    $('chronicle').dataset.date=day.date
  }
  function choose(i){
    if(entering)return
    keys.clear()
    index=clamp(i,0,days.length-1)
    display()
    const dest=destination(index)
    const distance=dest.p.distanceTo(camera.position)
    fly(dest,Math.min(1.95,.67+distance*.026),Math.min(4,distance*.16))
  }
  function enter(kind){
    if(entering)return
    entering=true;keys.clear()
    const p=days[index].pos.clone().add(V(0,1.94,4.72))
    const q=new T.Quaternion().setFromEuler(new T.Euler(-.108,0,0))
    fly({p,q},1.07,.45,()=>{
      const d=days[index]
      stop()
      visit(d,kind)
    })
  }
  function stop(){
    tween=drag=null;entering=false;keys.clear()
    for(const h of houses.values()){h.props.dispose();h.dispose();h.label.remove()}
    houses.clear();$('chronicle').hidden=true;document.body.classList.remove('in-space')
    canvas.style.cursor='grab'
  }
  function exit(){stop();leave()}
  function start(moments,date){
    if(!tools){
      tools=instruments();sky=universe(scene,tools);base=template(world)
    }
    days=moments.map((d,i)=>({...d,pos:orbit(i)}));size()
    index=Math.max(0,days.findIndex(d=>d.date===date))
    $('chronicle').hidden=false;document.body.classList.add('in-space')
    const dest=destination(index)
    camera.position.copy(dest.p).add(V(-2,3,8))
    camera.quaternion.copy(dest.q)
    loadNear(index);display()
    fly(dest,1.23)
    $('locate').blur();document.activeElement?.blur()
  }
  function active(){return !$('chronicle').hidden}
  function frame(dt){
    elapsed+=reduce?0:dt
    if(tween){
      tween.age+=dt
      const {from,q,dest,duration,age,arc,done}=tween
      const t=duration?Math.min(1,age/duration):1,s=t*t*(3-2*t)
      camera.position.lerpVectors(from,dest.p,s)
      camera.position.z+=Math.sin(s*Math.PI)*arc
      camera.position.y+=Math.sin(s*Math.PI)*arc*.5
      camera.quaternion.slerpQuaternions(q,dest.q,s)
      if(t>=1){tween=null;if(done){done();return}}
    }else if(keys.size){
      const v=V(+keys.has('KeyD')-keys.has('KeyA'),0,+keys.has('KeyS')-keys.has('KeyW'))
      v.applyQuaternion(camera.quaternion);v.y+=+keys.has('KeyE')-keys.has('KeyQ')
      camera.position.addScaledVector(v.normalize(),dt*(keys.has('ShiftLeft')?15:6))
      const p=camera.position
      p.x=clamp(p.x,-9,days.at(-1).pos.x+9);p.z=clamp(p.z,-18,Math.max(36,destination(index).p.z+4));p.y=clamp(p.y,-12,20)
    }
    const near=clamp(Math.round(camera.position.x/11.8),0,days.length-1)
    loadNear(near)
    if(!tween&&near!==index){index=near;display()}
    camera.updateMatrixWorld();sky(camera,elapsed)
    for(const [i,h] of houses){
      h.props.tick(elapsed,i===index&&!entering,innerWidth)
      h.halo.rotation.y=.12*elapsed
      const p=days[i].pos.clone().add(V(0,4.99,-3.1)).project(camera)
      h.label.hidden=entering||(i!==index&&p.y>.64)||p.z>1||p.z< -1||Math.abs(p.x)>.91||Math.abs(p.y)>.78
      h.label.style.left=50+50*p.x+'%';h.label.style.top=50-50*p.y+'%'
      h.label.classList.toggle('chosen',i===index)
    }
    world.renderer.render(scene,camera)
  }
  function hit(e){
    ray.setFromCamera({x:2*e.clientX/innerWidth-1,y:1-2*e.clientY/innerHeight},camera)
    const displays=houses.get(index)?.props.objects.filter(o=>o.visible).flatMap(o=>o.children.filter(m=>m.isMesh))||[]
    const prop=ray.intersectObjects(displays,false)[0]
    if(prop)return prop.object.userData.artifact
    const targets=Array.from(houses.values(),h=>h.target)
    const first=ray.intersectObjects(targets,false)[0]?.object
    for(const [i,h] of houses)if(h.target===first)return i
  }
  function listen(type,fn){
    canvas.addEventListener(type,e=>{
      if(!active())return
      e.stopImmediatePropagation()
      if(!entering)fn(e)
    },{capture:true,passive:false})
  }
  listen('pointerdown',e=>{
    drag={x:e.clientX,y:e.clientY,id:e.pointerId,moved:false}
    canvas.setPointerCapture(e.pointerId)
  })
  listen('pointermove',e=>{
    if(!drag){canvas.style.cursor=hit(e)!=null?'pointer':'grab';return}
    if(e.pointerId!==drag.id)return
    const x=e.clientX-drag.x,y=e.clientY-drag.y
    if(!drag.moved&&Math.hypot(x,y)<4)return
    drag.moved=true;drag.x=e.clientX;drag.y=e.clientY;tween=null
    camera.rotation.y-=x*.004;camera.rotation.x=clamp(camera.rotation.x-y*.004,-1.5,1.5)
  })
  listen('pointerup',e=>{
    if(drag&&!drag.moved){
      const i=hit(e)
      if(typeof i==='string')enter(i)
      else if(i===index)enter()
      else if(i!=null)choose(i)
    }
    drag=null
  })
  listen('pointercancel',()=>drag=null)
  listen('wheel',e=>{
    e.preventDefault()
    if(performance.now()-lastScroll<470)return
    const step=Math.sign(Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY)
    if(step){lastScroll=performance.now();choose(index+step)}
  })
  window.addEventListener('keydown',e=>{
    if(!active())return
    e.stopImmediatePropagation()
    if(e.code==='Escape'){exit();return}
    if(e.target===$('chronoSeek')||entering)return
    if(e.code==='Enter'&&e.target.tagName!=='BUTTON')enter()
    if(e.code==='ArrowLeft'||e.code==='ArrowRight'){e.preventDefault();choose(index+(e.code==='ArrowRight'?1:-1))}
    if(['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','ShiftLeft'].includes(e.code)){tween=null;keys.add(e.code)}
  },true)
  window.addEventListener('keyup',e=>keys.delete(e.code))
  window.addEventListener('blur',()=>{keys.clear();drag=null})
  window.addEventListener('resize',()=>{if(active()&&!entering){size();choose(index)}})
  $('locate').onclick=()=>choose(index)
  $('depart').onclick=exit
  $('visit').onclick=()=>enter()
  $('earlier').onclick=()=>choose(index-1)
  $('later').onclick=()=>choose(index+1)
  $('chronoSeek').onclick=e=>{
    if(e.target.showPicker)try{e.preventDefault();e.target.showPicker()}catch{}
  }
  $('chronoSeek').onchange=e=>{
    if(!e.target.value)return
    const stamp=e.target.valueAsNumber
    let close=0,dist=Infinity
    days.forEach(({date},i)=>{
      const delta=Math.abs(Date.parse(date.replaceAll('.','-'))-stamp)
      if(delta<dist){dist=delta;close=i}
    })
    choose(close)
  }
  for(const b of document.querySelectorAll('#flyKeys button')){
    b.onpointerdown=e=>{if(!entering){b.setPointerCapture(e.pointerId);tween=null;keys.add(b.dataset.key)}}
    b.onpointerup=b.onlostpointercapture=()=>keys.delete(b.dataset.key)
  }
  return {active,start,frame}
}
