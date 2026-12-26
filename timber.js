import {brickHouse,brickDoor} from './brick-house.js'
import * as T from './vendor/engine.js'
const V=(...p)=>new T.Vector3(...p),pi=Math.PI
export function carpentry(scene,random){
  const groups=new Map(),cube=new T.BoxGeometry(),rock=new T.DodecahedronGeometry(1,1)
  const cylinder=new T.CylinderGeometry(1,1,1,16)
  const dummy=new T.Object3D(),glows=[]
  function add(geo,mat,x,y,z,w,h,d,rx=0,ry=0,rz=0,l=1){
    const id=geo.id+':'+mat.id
    if(!groups.has(id))groups.set(id,{geo,mat,data:[]})
    dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz);dummy.scale.set(w,h,d);dummy.updateMatrix()
    groups.get(id).data.push([dummy.matrix.clone(),l])
  }
  const box=(m,...args)=>add(cube,m,...args)
  function beam(m,start,end,w,d=w){
    const a=V(...start),b=V(...end),p=a.clone().lerp(b,.5)
    const rot=new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),b.clone().sub(a).normalize()))
    box(m,...p.toArray(),w,a.distanceTo(b),d,rot.x,rot.y,rot.z)
  }
  function grain(vertical=false){
    const img=document.createElement('canvas')
    img.width=img.height=256
    const g=img.getContext('2d')
    g.fillStyle='#d1c7b7';g.fillRect(0,0,256,256)
    if(vertical){g.translate(256,0);g.rotate(pi/2)}
    for(let i=0;i<1000;i++){
      const x=random()*320-100,y=random()*255
      g.strokeStyle=random()<.47?'#351b0c30':'#ffead82b';g.lineWidth=random()*.96
      g.beginPath();g.moveTo(x,y);g.bezierCurveTo(x+40,y-2,x+68,y+3,x+random()*154,y);g.stroke()
    }
    const texture=new T.CanvasTexture(img);texture.anisotropy=4
    return texture
  }
  const horizontal=grain(),upright=grain(true)
  const mat=(color,map,roughness=.82)=>new T.MeshStandardMaterial({color,map:map||null,roughness})
  const wood=mat(0x77482c,upright),oak=mat(0xb57441,horizontal),trim=mat(0x503124,upright)
  const bark=mat(0x66331e,horizontal),gable=mat(0x945435,upright),slate=mat(0x3e515e,horizontal),stone=mat(0x827c74)
  const iron=mat(0x202330,null,.46),metal=mat(0xcc8b47,null,.35)
  function panes(){
    const c=document.createElement('canvas');c.width=128;c.height=256
    const g=c.getContext('2d')
    const grad=g.createLinearGradient(0,0,28,256)
    grad.addColorStop(0,'#9c440f');grad.addColorStop(.59,'#ffc168');grad.addColorStop(1,'#ff8429')
    g.fillStyle=grad;g.fillRect(0,0,128,256)
    for(let side=0;side<2;side++){
      g.save();if(side){g.translate(128,0);g.scale(-1,1)}
      for(let i=0;i<7;i++){
        g.fillStyle='#5d2c191f';g.beginPath();g.moveTo(0,0);g.lineTo(38-4*i,0)
        g.quadraticCurveTo(8,121,14-i*2,256);g.lineTo(0,256);g.closePath();g.fill()
      }
      g.restore()
    }
    for(let i=0;i<18;i++){g.fillStyle='#4a1e1555';g.fillRect(i*7,236+random()*17,6,30)}
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
    return new T.MeshBasicMaterial({map,color:0xffffff,toneMapped:false})
  }
  const glass=panes(),flame=new T.MeshBasicMaterial({color:0xffdb86,toneMapped:false})
  const tex=document.createElement('canvas');tex.width=tex.height=128
  const g=tex.getContext('2d'),grad=g.createRadialGradient(64,64,0,64,64,64)
  for(const [n,c] of [[0,'#fff0bb'],[.1,'#ffd06e9a'],[.32,'#ff9f484a'],[.62,'#d9672218'],[1,'#9a400500']])grad.addColorStop(n,c)
  g.fillStyle=grad;g.fillRect(0,0,128,128)
  const map=new T.CanvasTexture(tex)
  function glow(x,y,z,size,opacity){
    const sm=new T.SpriteMaterial({map,transparent:true,opacity,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false})
    const sprite=new T.Sprite(sm)
    sprite.position.set(x,y,z);sprite.scale.setScalar(size);scene.add(sprite);glows.push({sm,opacity,phase:random()*6})
  }
  function lamp(x,y,z,k=1){
    box(flame,x,y,z,.205*k,.36*k,.205*k)
    for(let s of [-1,1]){
      box(iron,x,y+s*.198*k,z,.31*k,.055*k,.31*k)
      for(let t of [-1,1])box(iron,x+s*.112*k,y,z+t*.112*k,.024*k,.38*k,.024*k)
    }
    add(newRoof,iron,x,y+.28*k,z,.238*k,.14*k,.238*k,0,pi/4)
    add(cylinder,metal,x,y+.37*k,z,.03*k,.09*k,.03*k)
    glow(x,y,z+.14*k,k*2.35,.82)
  }
  const newRoof=new T.ConeGeometry(1,1,4)
  function flush(){
    for(const {geo,mat,data} of groups.values()){
      const mesh=new T.InstancedMesh(geo,mat,data.length)
      data.forEach(([m,l],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,new T.Color(l,l,l))})
      mesh.castShadow=mesh.receiveShadow=!mat.isMeshBasicMaterial
      scene.add(mesh)
    }
    groups.clear()
  }
  for(let i=0;i<rock.attributes.position.count;i++){
    const p=rock.attributes.position,v=V().fromBufferAttribute(p,i)
    v.multiplyScalar(1+.09*Math.sin(7*v.x+5*v.y)*Math.cos(v.z*6+v.x));p.setXYZ(i,v.x,v.y,v.z)
  }
  rock.computeVertexNormals()
  const kit={add,box,beam,lamp,glow,rock,cylinder,random,wood,oak,trim,bark,gable,slate,stone,metal,iron,glass,flame,flush}
  kit.light=(v,t)=>{
    glass.color.setRGB(.39+2.05*v,.31+1.72*v,.28+1.39*v)
    flame.color.setRGB(1.63+3.6*v,.91+2.37*v,.4+.96*v)
    for(const {sm,opacity,phase} of glows)sm.opacity=opacity*(.1+.15*v)*(.94+.06*Math.sin(phase+t*2.3))
  }
  return kit
}
export function buildLodge(scene,k){
  brickHouse(scene,k)
  const hinge=new T.Group();hinge.position.set(-1.365,.445,3.163);scene.add(hinge)
  brickDoor(hinge,k)
  // The live study renders underneath this transparent opening, behind the moving leaf.
  const opening=new T.Mesh(new T.PlaneGeometry(6.4,3.64),new T.ShaderMaterial({
    vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'void main(){gl_FragColor=vec4(0.);}',blending:T.NoBlending,toneMapped:false
  }))
  opening.position.set(0,1.94,1.39)
  opening.visible=false
  scene.add(opening)
  hinge.userData.opening=opening
  const trim=new T.MeshStandardMaterial({color:0x113344,roughness:.36})
  const brass=new T.MeshStandardMaterial({color:0xf3ad51,metalness:.57,roughness:.27,emissive:0x492002})
  function round(x,y,z,r,depth,mat){
    const m=new T.Mesh(new T.CylinderGeometry(r,r,depth,32),mat)
    m.rotation.x=pi/2;m.position.set(x,y,z);hinge.add(m)
  }
  round(1.224,1.016,.163,.112,.044,trim)
  round(1.224,1.016,.19,.087,.025,brass)
  round(1.224,1.016,.235,.042,.08,brass)
  const knob=new T.Mesh(new T.SphereGeometry(.081,32,18),brass)
  knob.position.set(1.224,1.016,.303);hinge.add(knob);hinge.userData.knob=knob
  return hinge
}
