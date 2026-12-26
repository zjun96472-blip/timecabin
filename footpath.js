import * as T from './vendor/engine.js'
import {terrainY,pathX} from './valley.js'

const {clamp,lerp,smootherstep:smooth}=T.MathUtils
const binds=new Set(['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'])
// Board and tread heights from the veranda mesh. Sample each boot separately
// so the leading foot can land one step above the other.
export function surface(x,z){
  const stone=terrainY(x,z)+.081
  return lerp(.455-.032*smooth(z,4.71,4.82)-.134*smooth(z,5.02,5.15)-.134*smooth(z,5.36,5.49),
    stone,smooth(z,5.68,5.82))
}
function center(z){return lerp(-.65,pathX(z),smooth(z,5.17,5.94))}
function bounds(x,z){
  const c=center(z)
  // Stay inside the two posts and away from the path lanterns.
  return clamp(x,c-.91,c+.88)
}
export function footpath(canvas,listen,enabled,stand,moveToAction){
  const point=stand.clone(),keys=new Set(),stick=new T.Vector2(),velocity=new T.Vector2()
  const target=new T.Vector2(),direction=new T.Vector2()
  const pad=document.getElementById('walkPad')
  let heading=-.29,phase=0,stride=0,walking=false,pending='',goal=null
  function endDrag(){
    stick.set(0,0)
    pad.hidden=true
  }
  function stop(){
    endDrag();keys.clear();velocity.set(0,0);stride=0;pending='';goal=null
  }
  function home(){
    stop();point.copy(stand);heading=-.29;phase=0;walking=false
  }
  function manual(){pending='';goal=null}
  listen(canvas.closest('#gate'),'keydown',e=>{
    if(!enabled()||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||e.target.closest?.('input,textarea,select,[contenteditable]'))return
    if(e.code==='Escape'){stop();return}
    if(!binds.has(e.code))return
    e.preventDefault()
    if(e.repeat)return
    manual();keys.add(e.code)
  })
  listen(window,'keyup',e=>keys.delete(e.code))
  listen(window,'blur',stop)
  listen(document,'visibilitychange',stop)
  function drag(origin,e){
    manual()
    const dx=e.clientX-origin.x,dy=e.clientY-origin.y
    const d=Math.hypot(dx,dy)
    stick.set(dx,dy).multiplyScalar(clamp((d-7)/48,0,1)/Math.max(d,1))
    if(d>7||!pad.hidden){
      pad.hidden=false
      pad.style.transform='translate('+origin.x+'px,'+origin.y+'px)'
      pad.firstElementChild.style.transform='translate('+(stick.x*30)+'px,'+(stick.y*30)+'px)'
    }
  }
  function aim(ray){
    const p=new T.Vector3(),plane=new T.Plane(new T.Vector3(0,1,0),-point.y)
    if(!ray.intersectPlane(plane,p))return
    for(let i=0;i<2;i++){
      plane.constant=-surface(p.x,clamp(p.z,3.84,10.43))
      if(!ray.intersectPlane(plane,p))return
    }
    if(p.z<3.53||p.z>11||Math.abs(p.x-center(p.z))>1.38)return
    const z=clamp(p.z,3.84,10.43)
    stop();goal=new T.Vector2(bounds(p.x,z),z)
  }
  function summon(kind){
    if(!walking)return false
    stop();pending=kind;goal=new T.Vector2(stand.x,stand.z)
    return true
  }
  const down=(a,b)=>Number(keys.has(a)||keys.has(b))
  function update(dt){
    const px=point.x,pz=point.z
    if(goal){
      const dz=goal.y-point.z
      const lookZ=point.z+clamp(dz,-.49,.49)
      const lookX=lerp(goal.x,center(lookZ),smooth(Math.abs(dz),.36,1.3))
      direction.set(lookX-point.x,lookZ-point.z).clampLength(0,.38).multiplyScalar(1/.38)
      if(Math.hypot(dz,goal.x-point.x)<.05){
        direction.set(0,0);velocity.set(0,0)
        if(pending){
          const action=pending
          home();moveToAction(action)
          return
        }
        goal=null
      }
    }else{
      direction.set(down('KeyD','ArrowRight')-down('KeyA','ArrowLeft'),down('KeyS','ArrowDown')-down('KeyW','ArrowUp'))
      direction.add(stick).clampLength(0,1)
    }
    target.copy(direction).multiplyScalar(pending?2.15:1.61)
    velocity.lerp(target,1-Math.exp(-dt*16))
    if(velocity.lengthSq()<.0001)velocity.set(0,0)
    const parts=Math.max(1,Math.ceil(dt*60)),step=dt/parts
    for(let i=0;i<parts;i++){
      point.z=clamp(point.z+step*velocity.y,3.84,10.43)
      point.x=bounds(point.x+step*velocity.x,point.z)
    }
    const dx=point.x-px,dz=point.z-pz,dist=Math.hypot(dx,dz)
    point.y=surface(point.x,point.z)
    if(dist>.00003){
      walking=true
      // Keep the character facing along the trail when an edge guides a step.
      const delta=Math.atan2(-dx,-dz)-heading
      heading+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-15*dt))
      phase+=dist*Math.PI/.42
    }
    stride=lerp(stride,clamp(dist/Math.max(dt,.001)/1.3,0,1),1-Math.exp(-18*dt))
    if(pending&&point.distanceTo(stand)<.29){
      heading+=Math.atan2(Math.sin(-.29-heading),Math.cos(-.29-heading))*(1-Math.exp(-15*dt))
    }
  }
  return {update,drag,aim,summon,stop,endDrag,point,
    get pending(){return pending},get walking(){return walking},
    get heading(){return heading},get phase(){return phase},get stride(){return stride}}
}
