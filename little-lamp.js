import * as T from './vendor/engine.js'

// A portrait camera keeps the lamp at the same size when the valley camera moves.
export function littleLamp(gate,signal){
  const canvas=document.createElement('canvas')
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
  renderer.setSize(400,400,false)
  renderer.setClearColor(0,0)
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1.68,1.68,1.68,-1.68,.1,16)
  camera.position.set(0,.83,7);camera.lookAt(0,0,0)
  const body=new T.Group()
  scene.add(body)
  const metal=(color,shine)=>new T.MeshPhongMaterial({color,specular:shine,shininess:32})
  const brass=metal(0xcf843a,0xffedba),edge=metal(0xffc267,0xfff5e2)
  const enamel=metal(0x163344,0x829caa),dark=metal(0x4b261c,0xd38854)
  const white=new T.MeshBasicMaterial({color:0xffefa5})
  const v=(x,y,z)=>new T.Vector3(x,y,z)
  function piece(geo,m,x=0,y=0,z=0,parent=body){
    const o=new T.Mesh(geo,m);o.position.set(x,y,z);parent.add(o);return o
  }
  function lathe(m,points){
    return piece(new T.LatheGeometry(points.map(([r,y])=>new T.Vector2(r,y)),64),m)
  }
  function bead(m,x,y,z,r){
    return piece(new T.SphereGeometry(r,14,10),m,x,y,z)
  }
  function arc(m,pts,r){
    return piece(new T.TubeGeometry(new T.CatmullRomCurve3(pts),36,r,10,false),m)
  }
  function trim(r,y,w,m=edge){
    const o=piece(new T.TorusGeometry(r,w,10,64),m,0,y)
    o.rotation.x=Math.PI/2
  }
  const glow={value:1},blink={value:1}
  // Paint the face in curved glass coordinates, with a warm inner core and cool edge reflections.
  const glass=new T.ShaderMaterial({
    uniforms:{glow,blink},
    vertexShader:`varying vec3 p,N;
      void main(){p=position;N=normalMatrix*normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`uniform float glow,blink; varying vec3 p,N;
      float spot(vec2 q,vec2 r){float d=length(q/r);float w=max(.02,fwidth(d)*.55);return 1.-smoothstep(1.-w,1.+w,d);}
      void main(){
        vec3 n=normalize(N);
        vec2 s=vec2(p.x,p.y+.11);
        float r=clamp(length(s*vec2(1.24,1.58)),0.,1.);
        vec3 c=mix(vec3(1.,.982,.765),vec3(1.,.751,.274),smoothstep(.07,.9,r));
        c=mix(c,vec3(.90,.347,.061),.76*smoothstep(.70,1.02,r));
        c*=glow;
        c+=vec3(.36,.44,.49)*pow(1.-max(0.,n.z),2.);
        c+=vec3(.6,.63,.68)*pow(max(0.,dot(n,normalize(vec3(-.7,.41,.55)))),30.);
        c+=vec3(.34,.46,.63)*pow(max(0.,dot(n,normalize(vec3(.94,.22,.25)))),32.);
        if(p.z>0.){
          vec2 eye=vec2(abs(s.x)-.249,s.y-.038);
          vec2 cheek=(vec2(abs(s.x)-.385,s.y+.088))*vec2(7.,12.);
          c=mix(c,vec3(1.,.36,.17),.71*exp(-dot(cheek,cheek)));
          vec3 ink=vec3(.233,.111,.067);
          c=mix(c,ink,spot(eye,vec2(.049,.01+.076*blink)));
          c+=vec3(.98,.87,.66)*blink*spot(eye-vec2(.009,.035),vec2(.013,.016));
          vec2 lip=vec2(max(0.,abs(s.x)-.084),s.y+.116-5.9*pow(min(.084,abs(s.x)),2.));
          c=mix(c,ink,spot(lip,vec2(.015,.018)));
        }
        gl_FragColor=vec4(c,1.);
      }`
  })
  lathe(glass,[[.42,-.736],[.55,-.675],[.647,-.56],[.715,-.42],[.745,-.23],[.74,-.052],[.696,.15],[.62,.36],[.56,.485]])
  // Rolled foot, vented enamel crown and a wire carrying handle.
  lathe(enamel,[[0,-1.015],[.5,-1.015],[.629,-.974],[.639,-.91],[.577,-.859],[.536,-.75],[.61,-.698],[.591,-.653],[0,-.65]])
  trim(.62,-.94,.034,brass);trim(.575,-.855,.018);trim(.59,-.683,.041)
  trim(.541,-.776,.011,brass)
  lathe(brass,[[0,.398],[.66,.398],[.781,.442],[.808,.483],[.805,.526],[0,.526]])
  lathe(enamel,[[.803,.52],[.779,.561],[.659,.606],[.481,.724],[.388,.818],[.36,.873],[0,.879]])
  trim(.791,.528,.023);trim(.581,.66,.013,brass);trim(.39,.82,.024,brass)
  lathe(brass,[[.349,.819],[.343,.986],[.377,.988],[.374,1.022],[.27,1.085],[.16,1.1],[.086,1.153],[0,1.16]])
  trim(.364,1.009,.025)
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8
    const vent=bead(dark,.345*Math.sin(a),.921,.345*Math.cos(a),.044)
    vent.rotation.y=a;vent.scale.set(.57,1.19,.29)
  }
  for(const side of [-1,1]){
    const line=arc(brass,[v(.48*side,-.84,0),v(.835*side,-.58,0),v(.894*side,-.18,0),v(.824*side,.29,0),v(.66*side,.561,0)],.054)
    line.position.z=.025
    bead(brass,.847*side,.286,.051,.119)
    bead(edge,.847*side,.286,.147,.057)
    arc(edge,[v(.49*side,-.67,.37),v(.616*side,-.39,.427),v(.637*side,-.06,.393),v(.549*side,.417,.321)],.018)
  }
  arc(brass,[v(-.827,.274,-.03),v(-.817,.916,-.07),v(-.546,1.349,-.08),v(0,1.54,-.08),v(.546,1.349,-.08),v(.817,.916,-.07),v(.827,.274,-.03)],.038)
  arc(enamel,[v(-.32,1.48,-.08),v(0,1.54,-.08),v(.32,1.48,-.08)],.069)
  for(const s of [-1,1])bead(edge,.323*s,1.483,-.08,.072)
  const jewel=piece(new T.OctahedronGeometry(.105),white,0,-.814,.608)
  jewel.scale.set(.62,1,.68)
  const light=(color,power,x,y,z)=>{
    const l=new T.DirectionalLight(color,power);l.position.set(x,y,z);scene.add(l)
  }
  scene.add(new T.HemisphereLight(0xffefcf,0xc47743,1.25))
  light(0xffedd1,2.1,-3,4,3);light(0x87cbff,2.25,4,2,-3)
  const wick=new T.PointLight(0xffb333,1.28,3,1.6)
  wick.position.set(.06,-.07,.36);body.add(wick)
  let host=null,now=0,nod=-4,turn=0,tilt=0
  const name=gate.querySelector('#petName')
  const hello=gate.querySelector('#naming .lamp-sign')
  hello.addEventListener('click',()=>{nod=now},{signal})
  name.addEventListener('input',()=>{if(now-nod>.56)nod=now},{signal})
  hello.addEventListener('pointermove',e=>{
    const r=hello.getBoundingClientRect()
    turn=(e.clientX-r.left)/r.width-.5;tilt=(e.clientY-r.top)/r.height-.5
  },{signal})
  hello.addEventListener('pointerleave',()=>{turn=tilt=0},{signal})
  return {
    draw(stage,dt,reduce){
      if(stage!=='naming'&&stage!=='arrival')return
      const target=stage==='naming'?hello:gate.querySelector('#arrival .lamp-sign')
      if(host!==target){
        host=target;host.append(canvas);now=0;nod=-4;turn=tilt=0
      }
      now+=dt
      const a=now-nod,reply=a<.64?Math.sin(a/.64*Math.PI)**2:0
      const flutter=Math.sin(now*1.86)+.28*Math.sin(now*4.7)
      const focus=document.activeElement===name
      const mix=1-Math.exp(-dt*10)
      body.position.y=-.24+(reduce?0:.056*flutter+.074*reply)
      body.rotation.z=reduce?-.042:-.051+.038*Math.sin(now*1.65)+.089*reply
      body.rotation.y+=((reduce?.1:.12+.62*turn+.077*Math.sin(now*1.22))-body.rotation.y)*mix
      body.rotation.x+=((reduce?reply*.085:tilt*.43+(focus?.13:0)+reply*.24)-body.rotation.x)*mix
      blink.value=1-.986*Math.exp(-Math.pow(((now+1.51)%4.38-2.19)/.075,2))
      glow.value=1+.039*flutter+.13*reply+(focus?.034:0)
      wick.intensity=1.28*glow.value
      renderer.render(scene,camera)
      if(!host.classList.contains('lit'))host.classList.add('lit')
    },
    dispose(){
      body.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
      renderer.dispose();renderer.forceContextLoss();canvas.remove()
    }
  }
}
