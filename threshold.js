import * as T from './vendor/engine.js'

// Only the authenticated arrival scene can arm the doorway.
export function threshold(canvas,camera,door,listen){
  const guide=document.getElementById('doorGuide')
  const hint=document.getElementById('pushHint')
  const ray=new T.Raycaster(),point=new T.Vector2(),knob=new T.Vector3()
  let action,drag,opening=0,target=0,committed=false
  function hit(e){
    point.set(2*e.clientX/innerWidth-1,1-2*e.clientY/innerHeight)
    ray.setFromCamera(point,camera)
    return ray.intersectObject(door,true).length>0
  }
  function commit(){
    if(!action||committed)return
    committed=true
    guide.hidden=true
    canvas.tabIndex=-1
    action()
  }
  function release(){
    if(!drag)return
    const {id}=drag
    drag=null
    if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id)
    if(!committed)target=0
    canvas.classList.remove('pushing')
    guide.classList.remove('pushing')
  }
  listen(canvas,'pointerdown',e=>{
    if(!action||committed||drag||!e.isPrimary||e.button!==0||!hit(e))return
    e.preventDefault()
    canvas.setPointerCapture(e.pointerId)
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,travel:0,start:opening}
    canvas.classList.add('pushing')
    guide.classList.add('pushing')
  })
  function move(e){
    const dx=drag.x-e.clientX,dy=drag.y-e.clientY
    drag.travel=Math.max(drag.travel,Math.hypot(dx,dy))
    const span=T.MathUtils.clamp(innerHeight*.21,96,196)
    target=opening=T.MathUtils.clamp(drag.start+Math.max(dy,dx)*.96/span,0,1)
  }
  listen(canvas,'pointermove',e=>{
    if(!action||committed)return
    if(!drag)canvas.classList.toggle('at-door',hit(e))
    else if(e.pointerId===drag.id)move(e)
  })
  listen(canvas,'pointerup',e=>{
    if(e.pointerId!==drag?.id)return
    move(e)
    const finish=opening>=.34||drag.travel<6
    release()
    if(finish)commit()
  })
  for(const type of ['pointercancel','lostpointercapture'])listen(canvas,type,e=>{
    if(e.pointerId===drag?.id)release()
  })
  listen(window,'blur',release)
  listen(document,'visibilitychange',()=>{if(document.hidden)release()})
  listen(canvas,'keydown',e=>{
    if(!action||drag||e.repeat||!['Enter',' ','f','F'].includes(e.key))return
    e.preventDefault();commit()
  })
  function pose(value){
    opening=value
    door.rotation.y=1.52*opening
    door.userData.opening.visible=opening>.001
    door.userData.knob.material.emissive.setRGB(.24+opening*.2,.086,.007)
  }
  return {
    get fraction(){return opening},
    arm(enter){
      action=enter
      hint.hidden=false
      guide.hidden=false
      canvas.removeAttribute('aria-hidden')
      canvas.setAttribute('role','button')
      canvas.setAttribute('aria-label','走到门前按 F 或回车推开屋门进入书房')
      canvas.tabIndex=0
      canvas.focus({preventScroll:true})
    },
    update(dt,progress){
      if(progress!=null){pose(progress);return}
      if(!action)return
      pose(T.MathUtils.lerp(opening,target,1-Math.exp(-dt*8)))
      if(committed)return
      door.userData.knob.getWorldPosition(knob).project(camera)
      guide.style.transform='translate3d('+((knob.x+1)*innerWidth*.5)+'px,'+((1-knob.y)*innerHeight*.5)+'px,0)'
      guide.style.opacity=String(Math.max(0,1-4*opening))
    }
  }
}
