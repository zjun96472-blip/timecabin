import {doorstep} from './porch.js'
import {trackThroughDoor} from './walk-in.js'
import {cinema} from './cinema.js'
import {threshold} from './threshold.js'
import {littleLamp} from './little-lamp.js'
import * as T from './vendor/engine.js'
import {carpentry,buildLodge} from './timber.js'
import {meadow,horizon} from './valley.js'
const V=(...p)=>new T.Vector3(...p)
const clamp=T.MathUtils.clamp,lerp=T.MathUtils.lerp
const smooth=t=>t*t*(3-2*t)

function motes(scene,random){
  const geo=new T.BufferGeometry(),pos=[],attrs=[]
  for(let i=0;i<240;i++){
    pos.push(random()*20-10,random()**2*4.8+.16,random()*13+2.8)
    attrs.push(random()*6.28,random(),random())
  }
  const time={value:0},lighting={value:0}
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('a',new T.Float32BufferAttribute(attrs,3))
  const material=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{time,lighting},
    vertexShader:`uniform float time;uniform float lighting;attribute vec3 a;varying float v;
      void main(){
        vec3 p=position;
        float t=time*(.35+a.y*.56);
        p+=vec3(sin(a.x+t)*.45,.24*sin(t+a.z*5.),cos(a.x+t)*.41);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        v=(.34+.33*sin(t*2.2+a.x))*(.64+lighting)*smoothstep(1.,4.,-mv.z);
        gl_Position=projectionMatrix*mv;gl_PointSize=clamp((60.+a.z*116.)/(-mv.z),2.,39.);
      }`,
    fragmentShader:`varying float v; void main(){float r=length(gl_PointCoord-.5);
      gl_FragColor=vec4(vec3(1.,.72,.23),v*(exp(-r*8.)*.8+1.-smoothstep(.018,.087,r)));}`})
  scene.add(new T.Points(geo,material))
  return (t,s)=>{time.value=t;lighting.value=s}
}
export function exterior(reduce){
  const showcase=new URLSearchParams(location.search).get('view')==='house'
  const wrap=document.querySelector('#gate'),canvas=document.querySelector('#firstSky')
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'})
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(45,1,.06,310)
  scene.fog=new T.FogExp2(0x3c5883,.0165)
  let seed=45681
  const random=()=>{seed=(seed*16807)%2147483647;return seed/2147483647}
  const stars=horizon(scene,random),insects=motes(scene,random)
  const sunny=new URLSearchParams(location.search).has('sunny')||localStorage.getItem('cottage.outside.sunny')==='1'
  let daylight=sunny?1:0,kit=carpentry(scene,random)
  const door=buildLodge(scene,kit)
  const breeze=meadow(scene,kit)
  scene.add(new T.HemisphereLight(0xa8c9ff,0x463854,1.05))
  const key=new T.DirectionalLight(0xaccfff,2.2)
  key.position.set(-6,14,-5)
  key.castShadow=true;key.shadow.mapSize.set(1536,1536)
  Object.assign(key.shadow.camera,{left:-13,right:13,bottom:-13,top:13,near:.5,far:42})
  key.shadow.bias=-.00028;key.shadow.normalBias=.025;scene.add(key)
  function warm(x,y,z,power,range){
    const point=new T.PointLight(0xff9d49,power,range,1.8)
    point.position.set(x,y,z);scene.add(point);return point
  }
  const porch=warm(.5,2.2,4.05,19,7)
  const side=warm(4.4,1.95,.5,11,5.8)
  const top=warm(.05,5.53,3.95,7,4.1)
  const foot=warm(.36,1.45,6.45,12,7.6)
  const lantern=warm(-.63,1.31,9.1,7,4.9)
  const controllers=new AbortController()
  const listen=(o,e,f)=>o.addEventListener(e,f,{signal:controllers.signal})
  let frame,then=null,light=0,awake=false,started=false,enter=0,portrait=false,stop=false
  let angle=.48,pitch=-.004,shift=.21,up=0,radius=18.4,zoom=1,spin=0,tilt=0
  let elapsed=0
  listen(document,'visibilitychange',()=>{then=null})
  listen(window,'keydown',e=>{
    if(e.code==='KeyY'&&!e.repeat){daylight=daylight>.5?0:1;localStorage.setItem('cottage.outside.sunny',daylight>.5?'1':'0');stars.setDay(daylight);document.querySelector('#porchHint')?.replaceChildren(document.createTextNode(daylight>.5?'晴天已开启　·　按 Y 切换':'夜景已开启　·　按 Y 切换'))}
  })
  const motion=matchMedia('(prefers-reduced-motion: reduce)')
  // Reduced motion affects camera transitions only. The night scene always plays.
  listen(motion,'change',e=>{reduce=e.matches})
  const film=cinema(renderer,scene,camera)
  const push=threshold(canvas,camera,door,listen)
  let visitor,track,room,initialOpen=0,complete,outsideFov
  const spill=warm(-.46,1.14,3.39,0,3.8)
  function arrival(){return wrap.dataset.scene==='arrival'}
  function resize(){
    const w=innerWidth,h=innerHeight
    portrait=w/h<=.8||w<=680&&w<h
    renderer.setPixelRatio(Math.min(1.45,devicePixelRatio,Math.sqrt(2400000/(w*h))))
    renderer.setSize(w,h,false)
    camera.aspect=w/h
    camera.fov=portrait?T.MathUtils.clamp(47/(w/h),60,85):T.MathUtils.clamp(48*1.6/(w/h),41,60)
    outsideFov=camera.fov
    if(!started){up=portrait?-.19:0;shift=portrait?0:.213}
    camera.updateProjectionMatrix()
  }
  resize();listen(window,'resize',resize)
  const pointers=new Map()
  let pinch=0
  const gap=()=>{const [a,b]=Array.from(pointers.values());return Math.hypot(a.x-b.x,a.y-b.y)}
  listen(canvas,'pointerdown',e=>{
    if(enter||arrival()||visitor&&!wrap.classList.contains('gazing')||e.button!==0)return
    canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,e)
    if(pointers.size===2)pinch=gap()
  })
  listen(canvas,'pointermove',e=>{
    const p=pointers.get(e.pointerId)
    if(!p||enter||arrival())return
    pointers.set(e.pointerId,e)
    if(pointers.size===2){
      const dist=gap()
      zoom=clamp(zoom*pinch/Math.max(1,dist),.68,1.3);pinch=dist
    }else{
      spin-=(e.x-p.x)*.0065
      if(!wrap.classList.contains('gazing'))spin=clamp(spin,-1.52,1.21)
      tilt=clamp(tilt+(e.y-p.y)*.0033,-.14,.47)
    }
  })
  for(const event of ['pointerup','pointercancel','lostpointercapture'])listen(canvas,event,e=>pointers.delete(e.pointerId))
  listen(canvas,'wheel',e=>{if(!enter&&!arrival()){e.preventDefault();zoom=clamp(zoom+e.deltaY*.00075,.68,1.32)}})
  listen(canvas,'dblclick',()=>{spin=tilt=0;zoom=1})
  const look=V(0,4.85,1.36)
  let previous='',portraitLamp=null,unavailable=false,transition
  function render(now){
    if(stop)return
    frame=requestAnimationFrame(render)
    if(document.hidden)return
    // Keep wind, water and their shadows on the same display tick.
    // Ignore time spent offscreen and bound movement after a long frame.
    const dt=then===null?0:clamp((now-then)/1000,0,.05)
    then=now
    const gazing=wrap.classList.contains("gazing")
    const state=gazing?"sky":wrap.dataset.scene
    if(previous!==state){
      if(visitor&&!reduce&&(previous==='sky'||state==='sky')){
        transition={time:0,from:camera.position.clone(),rotation:camera.quaternion.clone(),shift,up}
      }
      if(previous==='sky'){
        if(visitor)angle=.265
        else angle=.47+Math.atan2(Math.sin(angle-.47),Math.cos(angle-.47))
      }
      pointers.clear();spin=tilt=0;zoom=1;previous=state
    }
    const first=gazing||state==='dusk'||(state==='keyForm'&&document.querySelector('#repeatLabel').hidden),close=state==='arrival'
    elapsed+=dt
    const t=elapsed
    if(!sunny){const h=(new Date().getHours()+new Date().getMinutes()/60+24)%24;daylight=clamp(Math.sin((h-6)*Math.PI/12),0,1)}
    stars.setDay(daylight)
    breeze.update(t)
    const approach=reduce?1:1-Math.exp(-dt*2.4)
    light=lerp(light,awake||wrap.dataset.scene!=='dusk'?1:.13,approach)
    started=true
    let f=0
    if(enter){
      const view=track(dt,outsideFov)
      f=view.phase;shift=view.shift;up=view.up
      push.update(dt,lerp(initialOpen,1,smooth(Math.min(1,5*f))))
      porch.intensity=20-smooth(f)*8
    }else{
      const overview=gazing&&showcase
      const target=overview?.53:gazing?.28:first?.47:close?.072:state==='naming'?.31:.265
      const a=target+spin
      angle=lerp(angle,a,approach)
      pitch=lerp(pitch,(overview?.16:gazing?-.132:first?-.004:close?.019:.046)+tilt,approach)
      radius=lerp(radius,close?(portrait?7.3:10.15):Math.max(10.8,(overview?17.5:first?18.4:14.9)*zoom)*(portrait?1.05:1),approach)
      shift=lerp(shift,gazing?0:portrait?(close?.08:0):innerWidth<950?.215:first?.212:.2,approach)
      up=lerp(up,overview?0:gazing?.106:portrait?(close?-.214:-.183):0,approach)
      const targetY=lerp(look.y,overview?4.14:gazing?6.7:first?4.85:close?1.87:3.21,approach)
      look.set(0,targetY,1.36)
      camera.position.set(radius*Math.sin(angle),Math.max(1.4,targetY+pitch*radius),1.36+Math.cos(angle)*radius)
      camera.lookAt(look)
      porch.intensity=5+light*15
    }
    const frameView=visitor?.update(dt,state,!!enter)
    if(frameView){
      shift=frameView.shift;up=frameView.up
      porch.intensity=6.3
    }
    if(transition&&!enter){
      transition.time+=dt
      const mix=smooth(Math.min(1,transition.time/1.5))
      camera.position.lerp(transition.from,1-mix)
      camera.quaternion.slerp(transition.rotation,1-mix)
      shift=lerp(transition.shift,shift,mix)
      up=lerp(transition.up,up,mix)
      if(mix===1)transition=null
    }
    camera.setViewOffset(innerWidth,innerHeight,-shift*innerWidth,-up*innerHeight,innerWidth,innerHeight)
    // Light the far windows with the same two lights when circling the lodge.
    const rear=clamp(-camera.position.z/5,0,1)
    side.position.x=gazing?4.4*clamp(camera.position.x/2,-1,1):4.4
    top.position.z=3.95*(1-2*rear)
    side.intensity=4+light*12;top.intensity=2.2+light*7.2
    foot.intensity=frameView?7:4.3+9*light;lantern.intensity=3+5*light
    kit.light(.29+.71*light,t);stars.update(t,camera,renderer);insects(t,light)
    if(!enter)push.update(dt,null)
    spill.intensity=push.fraction*5.4
    if(room&&(push.fraction>0||enter))room.draw(camera,now,f===1)
    // At this depth the aperture covers the entire viewport. Keep moving
    // in the study and retire the outdoor pass before crossing its mask.
    if(enter&&camera.position.z<1.58)wrap.classList.add('inside')
    else film.draw(camera.position.z,push.fraction,f)
    if(f===1&&complete){
      cancelAnimationFrame(frame)
      complete();complete=null
    }
    if(!enter&&!unavailable&&(state==='naming'||state==='arrival')){
      try{
        portraitLamp??=littleLamp(wrap,controllers.signal)
        portraitLamp.draw(state,dt,reduce)
      }catch(error){
        // The form and its fallback illustration still work if a second GL context is unavailable.
        unavailable=true
        console.warn('小灯无法启动立体显示',error)
      }
    }
  }
  render(performance.now())
  return {
    meet(guest,choose,audio){
      visitor=doorstep({scene,camera,canvas,door,listen,guest,choose,audio,reduce})
      return visitor
    },
    ignite(){awake=true},
    arm(action,entrance){room=entrance;push.arm(action)},
    async walk(){
      initialOpen=push.fraction
      spin=tilt=0;zoom=1
      canvas.style.pointerEvents='none'
      track=trackThroughDoor(camera,shift,up,room,reduce)
      enter=performance.now()
      wrap.classList.add('doorway')
      await new Promise(resolve=>{complete=resolve})
    },
    stop(){
      stop=true;controllers.abort();cancelAnimationFrame(frame)
      scene.traverse(o=>{
        o.geometry?.dispose()
        if(o.isInstancedMesh)o.dispose()
        o.material?.map?.dispose();o.material?.bumpMap?.dispose();o.material?.dispose();o.shadow?.dispose()
      })
      film.dispose()
      portraitLamp?.dispose();breeze.dispose();stars.dispose()
      renderer.dispose();renderer.forceContextLoss();canvas.width=canvas.height=1
    }
  }
}
