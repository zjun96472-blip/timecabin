import * as T from './vendor/engine.js'
import {brickStudy} from './brick-study.js'

export async function makeWorld(canvas) {
  const renderer = new T.WebGLRenderer({canvas, antialias:true, powerPreference:'high-performance'})
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.1
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate=false
  renderer.shadowMap.needsUpdate=true
  const scene=new T.Scene()
  scene.background=new T.Color(0x172038)
  const camera=new T.PerspectiveCamera(54,innerWidth/innerHeight,.035,50)
  camera.rotation.order='YXZ'
  const V=(...p)=>new T.Vector3(...p)
  const home=()=>{camera.position.set(0,1.94,4.72);camera.lookAt(0,1.29,-1.25)}
  home()
  const model=(await new T.GLTFLoader().loadAsync('./assets/study.glb?v=3',event=>{
    const total=event.total||25495252
    window.dispatchEvent(new CustomEvent('cabin-progress',{detail:Math.min(event.loaded/total,.995)}))
  })).scene
  scene.add(model)
  const groups=['books','travel','diary','film','music']
  const picks=[],lights={}
  const pmrem=new T.PMREMGenerator(renderer)
  const room=new T.RoomEnvironment()
  scene.environment=pmrem.fromScene(room,.04).texture
  room.dispose();pmrem.dispose()
  for (const kind of groups) {
    const root=model.getObjectByName(kind)
    if(!root)throw Error(kind+' 模型缺失')
    root.traverse(o=>{if(o.isMesh)o.userData.kind=kind})
  }
  let sky
  model.traverse(o=>{
    if(!o.isMesh)return
    const m=o.material
    if(m.map)m.map.anisotropy=8
    if(m.name==='view0'){sky=m;picks.push(o);return}
    if(['walnut','oak','rose','carpet','wall'].includes(m.name)){
      m.bumpMap=m.map;m.bumpScale=m.name==='wall'?.0006:.0016
    }
    if(['brass','silver'].includes(m.name))m.envMapIntensity=.82
    else m.envMapIntensity=.116
    o.castShadow=!['globe','linen','lens','mint'].includes(m.name)
    o.receiveShadow=true
    picks.push(o)
  })
  brickStudy(model)
  const fill=new T.HemisphereLight(0xb6caff,0xd6a586,.32)
  scene.add(fill)
  function lamp(x,y,z,i,d,c=0xffab5d){
    let l=new T.PointLight(c,i,d,2)
    l.position.set(x,y,z);scene.add(l);return l
  }
  function spot(p,q,intensity,c,angle,shadows=true){
    let l=new T.SpotLight(c,intensity,13,angle,.81,2)
    l.position.set(...p);l.target.position.set(...q)
    l.castShadow=shadows
    l.shadow.autoUpdate=false;l.shadow.needsUpdate=true
    l.shadow.mapSize.set(2048,2048)
    l.shadow.camera.near=.08;l.shadow.bias=-.00024;l.shadow.normalBias=.009
    scene.add(l,l.target)
    return l
  }
  const moon=spot([.28,3.26,-3.04],[-1.1,.02,1.4],39,0x72adff,1.12)
  const blue=lamp(0,2.08,-2.61,4.1,4.8,0x77b6ff)
  spot([-.85,3.9,1.58],[-1.2,.6,.17],13,0xffc181,1.3)
  spot([2.34,3.62,-1.43],[3,1.53,-3],6.7,0xffb064,1.05)
  lights.diary=lamp(-1.99,1.355,1.76,0.58,2.7,0xffca72)
  lights.books=lamp(2.56,2.63,-1.82,1.19,3.1)
  lights.travel=lamp(-2.335,1.5,-2.706,1.85,3.45)
  lights.music=lamp(2.95,1.81,-1.105,1.26,3.1)
  lights.film=lamp(-2.53,2.2,-.82,1.76,3.6)
  lamp(3.44,1.49,1.971,4.9,4.1)
  for(const s of [-1,1]){
    lamp(s*3.83,2.52,2.24,2.9,3.36)
    lamp(s*2.56,1.67,4.26,2.6,4.9)
    lamp(s*2.53,3.37,-2.22,1.37,2.54)
  }
  const base=Object.fromEntries(groups.map(k=>[k,lights[k].intensity]))
  const composer=new T.EffectComposer(renderer)
  const ao=new T.N8AOPass(scene,camera,innerWidth,innerHeight)
  Object.assign(ao.configuration,{gammaCorrection:false,aoRadius:.43,distanceFalloff:.63,intensity:4.1,halfRes:true,aoSamples:16,denoiseSamples:8})
  composer.addPass(ao)
  const bloom=new T.UnrealBloomPass(new T.Vector2(innerWidth,innerHeight),.21,.48,1.05)
  composer.addPass(bloom)
  composer.addPass(new T.OutputPass())
  const fxaa=new T.ShaderPass(T.FXAAShader)
  composer.addPass(fxaa)
  const roomFov=()=>T.MathUtils.clamp(2*Math.atan(1.28*innerHeight/innerWidth)*180/Math.PI,58,78)
  function resize(){
    const w=innerWidth,h=innerHeight,d=Math.min(devicePixelRatio,1.6)
    renderer.setPixelRatio(d);renderer.setSize(w,h)
    composer.setPixelRatio(d);composer.setSize(w,h)
    fxaa.material.uniforms.resolution.value.set(1/(w*d),1/(h*d))
    camera.aspect=w/h;camera.fov=roomFov()
    camera.updateProjectionMatrix()
  }
  resize();addEventListener('resize',resize)
  return {fill,model,scene,camera,renderer,composer,picks,home,roomFov,sky,lights,base,moon,blue,bloom}
}
