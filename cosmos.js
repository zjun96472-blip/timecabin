import * as T from './vendor/engine.js'
const V=(...p)=>new T.Vector3(...p)
const tau=Math.PI*2
export function orbit(i){
  return V(i*11.8,1.27*Math.sin(i*1.72+.32),1.68*Math.cos(i*1.45+.4))
}
function glowMap(){
  const c=document.createElement('canvas');c.width=c.height=128
  const ctx=c.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64)
  for(const [p,v] of [[0,1],[.06,.94],[.18,.36],[.45,.12],[1,0]])g.addColorStop(p,'rgba(255,255,255,'+v+')')
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128)
  return new T.CanvasTexture(c)
}
export function instruments(){
  const glow=glowMap(),block=new T.BoxGeometry(),bead=new T.SphereGeometry(1,16,12)
  const mats=new Map()
  function material(color,alpha){
    const key=color+':'+alpha
    if(!mats.has(key))mats.set(key,new T.MeshBasicMaterial({color,opacity:alpha,transparent:alpha<1,depthWrite:alpha===1,toneMapped:false}))
    return mats.get(key)
  }
  function shape(root,geo,m,x,y,z,w,h,d){
    const o=new T.Mesh(geo,m);o.position.set(x,y,z);o.scale.set(w,h,d);root.add(o);return o
  }
  function box(root,col,x,y,z,w,h,d){return shape(root,block,material(col,1),x,y,z,w,h,d)}
  function star(root,x,y,z,color,size){
    const s=new T.Sprite(new T.SpriteMaterial({map:glow,color,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}))
    s.position.set(x,y,z);s.scale.setScalar(size);root.add(s)
    shape(root,bead,material(color,1),x,y,z,.035,.035,.035)
    return s
  }
  function lines(root,array,color,opacity=1){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(array,3))
    const o=new T.LineSegments(g,new T.LineBasicMaterial({color,opacity,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}))
    root.add(o);return o
  }
  function ring(root,x,y,z,r,color,opacity,ticks=0){
    const p=[]
    function add(a,b){p.push(x+Math.cos(a)*b,y,z+Math.sin(a)*b)}
    for(let i=0;i<256;i++){add(i*tau/256,r);add((i+1)*tau/256,r)}
    for(let i=0;i<ticks;i++){
      add(i*tau/ticks,r);add(i*tau/ticks,r-(i%12===0?.3:i%3===0?.14:.06))
    }
    return lines(root,p,color,opacity)
  }
  return {box,star,lines,ring,glow}
}
export function universe(scene,tools){
  // Sky rays follow camera rotation, while the stars and brass lattice have true parallax.
  const sky=new T.Mesh(new T.SphereGeometry(135,40,25),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      varying vec3 dir;
      float h(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+33.33);return fract((p.x+p.y)*p.z);}
      float n(vec3 p){
        vec3 i=floor(p),v=fract(p);v=v*v*(3.-2.*v);
        vec3 o=vec3(1.,0.,0.);
        return mix(mix(mix(h(i),h(i+o.xyy),v.x),mix(h(i+o.yxy),h(i+o.xxy),v.x),v.y),
          mix(mix(h(i+o.yyx),h(i+o.xyx),v.x),mix(h(i+o.yxx),h(i+1.),v.x),v.y),v.z);
      }
      float f(vec3 p){
        float s=0.,a=.54;
        for(int i=0;i<6;i++){s+=n(p)*a;p=p*2.12+vec3(.8,3.7,1.);a*=.5;}
        return s;
      }
      void main(){
        vec3 d=normalize(dir);
        float warp=f(d*3.3+5.4);
        float fine=f(d*8.7+warp*2.7);
        float t=abs(d.y+.24*d.x+.15+.54*(warp-.52));
        float mist=exp(-3.2*t)*smoothstep(.24,.79,fine);
        vec3 col=vec3(.015,.026,.069)+vec3(.026,.043,.08)*warp;
        col+=mix(vec3(.055,.28,.36),vec3(.34,.165,.43),smoothstep(-.52,.72,d.x))*mist;
        col+=vec3(.35,.29,.23)*exp(-21.*t)*pow(fine,3.);
        col+=.016*(h(vec3(gl_FragCoord.xy,1.))-.5);
        gl_FragColor=vec4(col,1.);
      }`
  }))
  sky.renderOrder=-10;scene.add(sky)
  const space=new T.Group();scene.add(space)
  let seed=113
  const random=()=>((seed=seed*16807%2147483647)/2147483647)
  const stars=[],colors=[]
  for(let i=0;i<17500;i++){
    const x=random()*172-86,z=random()*144-89,y=(random()-.5)*(i%2?85:27)-x*.16
    stars.push(x,y,z)
    const tint=new T.Color([0x95e5ff,0xffcd8c,0xe1d9ff,0xfff4ec][i%4]).multiplyScalar(.13+random()**4*1.5)
    colors.push(...tint.toArray())
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(stars,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const points=new T.Points(g,new T.PointsMaterial({size:.125,transparent:true,opacity:.8,depthWrite:false,blending:T.AdditiveBlending,vertexColors:true,map:tools.glow,toneMapped:false}))
  space.add(points)
  const grid=[],filaments=[]
  for(let i=-7;i<=7;i++)for(let j=-5;j<=5;j++){
    const x=i*11.8+5.9,y=j*9.5-3.3,z=-17-i*10.6
    grid.push(x,y,-80,x,y,33)
    if(z>4)continue
    grid.push(-96,y,z,96,y,z)
    for(let k=0;k<6;k++){
      const s=random()*.64
      filaments.push(-96,y+s,z,96,y+s,z,x+s,y,-91,x+s,y,27)
    }
    if(i>=0)grid.push(j*11.8+5.9,-55,z,j*11.8+5.9,55,z)
    if(i<4&&j%2===0)tools.star(space,j*11.8+5.9,y*.45,z,0xffd08d,3.5)
  }
  tools.lines(space,grid,0xffce90,.143);tools.lines(space,filaments,0xfcad6b,.023)
  for(let i=0;i<94;i++){
    const s=tools.star(space,random()*104-52,random()*45-22,-8-random()*58,i%3?0xffd598:0x8ddfff,random()*2.6+.52)
    s.material.opacity=.5+random()*.5
  }
  const orbits=new T.Group();space.add(orbits)
  for(let i=0;i<8;i++)tools.ring(orbits,0,-6,0,23+i*i*.4,0xffd692,.132,i%3?0:360)
  orbits.rotation.z=-.16
  return (camera,t)=>{
    sky.position.copy(camera.position)
    space.position.x=106.2*Math.floor((camera.position.x+50)/106.2)
    points.rotation.y=.008*Math.sin(t*.14)
  }
}

// The room meshes share the original GLB geometry. Shade in the coordinate system of a single cabin.
export function template(world){
  const root=new T.Group()
  world.model.updateMatrixWorld(true)
  for(const part of world.model.children){
    if(['West','East','South','Reading','Outside'].includes(part.name))continue
    part.traverse(o=>{
      if(!o.isMesh||!o.visible||!o.name)return
      if(part.name==='Building'&&!['navy','ochre','carpet'].includes(o.material.name))return
      const mesh=new T.Mesh(o.geometry,o.material)
      mesh.name=o.name
      if(['MinuteHand','HourHand'].includes(o.parent.name))mesh.userData.hand=o.parent.name
      o.matrixWorld.decompose(mesh.position,mesh.quaternion,mesh.scale)
      root.add(mesh)
    })
  }
  return root
}
function lightMaterial(m,moment){
  const material=new T.MeshBasicMaterial({map:m.map,color:m.color,side:m.side})
  const lamp=['globe','linen','mint','lens'].includes(m.name)
  const light=new T.Color(moment.hue)
  if(moment.hour>=16&&moment.hour<=18.5)light.set(0xff9664)
  const day=Math.max(0,Math.sin((moment.hour-6)*Math.PI/12))*(moment.wet?.65:1)
  material.onBeforeCompile=shader=>{
    shader.uniforms.tint={value:light}
    shader.uniforms.day={value:day}
    shader.uniforms.power={value:lamp?2.8:0}
    shader.vertexShader='varying vec3 localP,localN;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      localP=mat3(modelMatrix)*position+modelMatrix[3].xyz;
      localN=mat3(modelMatrix)*normal;
    `)
    shader.fragmentShader=`varying vec3 localP,localN;
      uniform vec3 tint;
      uniform float day,power;
      uniform vec3 origin;
      float bulb(vec3 p,vec3 n,vec3 l){
        vec3 v=l-p;
        return (.085+.84*max(0.,dot(n,normalize(v))))/(.27+dot(v,v));
      }
    `+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 p=localP-origin;
      vec3 normalRoom=normalize(localN);
      float lam=bulb(p,normalRoom,vec3(-2.,1.62,1.66))
        +bulb(p,normalRoom,vec3(-2.5,1.9,-2.2))
        +bulb(p,normalRoom,vec3(2.85,2.9,-1.88))
        +bulb(p,normalRoom,vec3(3.,2.33,.4))
        +bulb(p,normalRoom,vec3(-3.,2.55,0.));
      float edge=.45+.55*max(0.,dot(normalRoom,normalize(vec3(.25,1.,.45))));
      vec3 key=vec3(.97,.52,.24)*lam*(1.-.35*day);
      key+=tint*bulb(p,normalRoom,vec3(0.,2.8,-2.1))*3.5;
      key+=edge*(vec3(.15,.14,.17)+day*.38+tint*.18);
      outgoingLight*=key+power*(1.-day*.8);
      outgoingLight*=.76+.24*smoothstep(.0,.52,p.y);
      #include <opaque_fragment>
    `)
    shader.uniforms.origin={value:moment.pos}
  }
  return material
}

export function miniature(base,tools,moment,world,albums){
  const {box,ring,star,lines}=tools
  const root=base.clone(),materials=new Map(),textures=[]
  root.position.copy(moment.pos)
  const photos=moment.notes.filter(n=>n.thumb||n.photo)
  let alive=true
  for(const o of root.children){
    const m=o.material
    if(o.userData.hand)o.rotation.z=-moment.hour*Math.PI*(o.userData.hand==='HourHand'?1/6:2)
    if(!materials.has(m))materials.set(m,lightMaterial(m,moment))
    o.material=materials.get(m)
    if(o.name.startsWith('travel_view')){
      o.material.map=albums.originals[Number(o.name.slice(11))-1]
      const photo=photos[Number(o.name.slice(11))-1]
      if(photo){
        const image=new Image()
        image.onload=()=>{
          if(!alive)return
          const map=new T.Texture(image);map.flipY=false;map.colorSpace=T.SRGBColorSpace
          map.needsUpdate=true;textures.push(map);o.material.map=map
        }
        image.src=albums.source(photo)
      }
    }
  }
  const gold=0xc68c45,navy=0x15162a
  box(root,navy,0,-.25,-.36,9.05,.46,6.94)
  box(root,0x75432c,0,-.07,-.36,8.92,.13,6.9)
  const boards=new T.Mesh(new T.BoxGeometry(8.86,.023,6.7),new T.MeshBasicMaterial({map:world.model.getObjectByName('Building_oak').material.map,color:0xb59380}))
  boards.position.set(0,-.014,-.38)
  const uv=boards.geometry.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*5,uv.getY(i)*7)
  root.add(boards)
  const carpetShade=[]
  for(const [x,z,w,d] of [[-1.35,1.77,3.6,2],[2.16,1.4,2.7,2.5],[3.4,-.57,2.2,4.4],[-3.55,-.42,2.2,4.4],[0,-2.91,9.6,1.8]]){
    const shade=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:tools.glow,color:0x040208,opacity:.93,transparent:true,depthWrite:false}))
    shade.position.set(x,.034,z);shade.rotation.x=-Math.PI/2;root.add(shade);carpetShade.push(shade)
  }
  for(const y of [-.09,-.37]){
    box(root,gold,0,y,-.36,9.075,.025,6.96)
  }
  for(const side of [-1,1]){
    box(root,0x472319,side*4.39,1.99,-3.43,.18,4.18,.27)
    box(root,gold,side*4.39,2,-3.26,.032,4.22,.035)
    box(root,0x381f1e,side*4.39,.136,-.22,.16,.27,6.52)
    box(root,gold,side*4.39,.28,-.22,.18,.021,6.55)
    for(let i=0;i<10;i++)box(root,gold,side*4.39,.34,-3.1+i*.67,.066,.13,.066)
    box(root,gold,side*4.39,.41,-.22,.05,.018,6.55)
    for(const z of [-3.4,3.03])star(root,side*4.46,-.22,z,0xffbf6a,1.17)
    for(const [x,y,z] of [[2.37,1.55,-2.73],[3.23,1.96,-.1]])star(root,x*side,y,z,0xff9a4a,1.46)
  }
  box(root,0x442519,0,4.14,-3.45,9.05,.19,.41)
  box(root,gold,0,4.22,-3.24,9.05,.022,.035)
  const panorama=world.model.getObjectByName('Outside').children[0].material
  const elevation=Math.sin((moment.hour-6)*Math.PI/12)
  const uniforms={...panorama.uniforms,hour:{value:moment.hour},sun:{value:T.MathUtils.smoothstep(elevation,-.16,.39)},
    dusk:{value:1-T.MathUtils.smoothstep(Math.abs(elevation),.02,.33)},rain:{value:+moment.wet},clock:{value:moment.hour}}
  const sky=new T.Mesh(new T.PlaneGeometry(3.32,2.95),new T.ShaderMaterial({
    uniforms,
    vertexShader:`varying vec3 world;void main(){world=vec3(position.x*1.21,position.y*1.27+2.35,0.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:panorama.fragmentShader.replace('vec4(sky,1.)','vec4(pow(sky,vec3(.4545)),1.)')
  }))
  sky.position.set(0,2.35,-3.6);root.add(sky)
  for(const radius of [4.92,5.14,5.34])ring(root,0,-.75,0,radius,gold,.56,radius===5.14?144:0)
  ring(root,0,-.83,0,3.72,moment.hue,.69)
  const path=[]
  for(let i=0;i<56;i++){
    const a=i*tau/56
    path.push(4.85*Math.cos(a),-.83,4.85*Math.sin(a),4.86*Math.cos(a),-1.04-1.7*(.5+.5*Math.cos(4*a)),4.86*Math.sin(a))
  }
  lines(root,path,0xeeb569,.19)
  const halo=new T.Group();root.add(halo)
  for(let i=0;i<6;i++){
    const a=i*tau/6
    star(halo,Math.cos(a)*5.14,-.75,Math.sin(a)*5.14,moment.hue,.97)
  }
  const target=new T.Mesh(new T.BoxGeometry(9.08,4.84,6.98),new T.MeshBasicMaterial({visible:false,side:T.DoubleSide}))
  target.position.set(0,1.88,-.36);root.add(target)
  return {root,target,halo,dispose(){
    alive=false
    textures.forEach(t=>t.dispose());materials.forEach(m=>m.dispose())
    for(const o of root.children)if(o.isLineSegments){o.geometry.dispose();o.material.dispose()}
    root.traverse(o=>{if(o.isSprite)o.material.dispose()})
    for(const o of [sky,target,boards,...carpetShade]){o.geometry.dispose();o.material.dispose()}
    root.removeFromParent()
  }}
}
