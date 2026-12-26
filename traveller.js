import * as T from './vendor/engine.js'

import {portrait,haberdashery} from './outfit.js'
const V=(...p)=>new T.Vector3(...p)
const up=V(0,1,0)
export function group(parent,x=0,y=0,z=0){
  const g=new T.Group()
  parent.add(g);g.position.set(x,y,z)
  return g
}
export function craft(){
  const sphere=new T.SphereGeometry(1,28,18),small=new T.SphereGeometry(1,12,8),cube=new T.BoxGeometry()
  function paint(color,roughness=.77,metalness=0,emissive=0){
    return new T.MeshStandardMaterial({color,roughness,metalness,emissive})
  }
  function mesh(p,geo,m,x,y,z,w=1,h=1,d=1){
    const o=new T.Mesh(geo,m)
    p.add(o);o.position.set(x,y,z);o.scale.set(w,h,d)
    o.castShadow=true
    return o
  }
  const oval=(p,m,x,y,z,w,h=w,d=w)=>mesh(p,Math.max(w,h,d)<.055?small:sphere,m,x,y,z,w,h,d)
  const box=(p,m,x,y,z,w,h,d)=>mesh(p,cube,m,x,y,z,w,h,d)
  function ring(p,m,x,y,z,r,t){
    return mesh(p,new T.TorusGeometry(r,t,10,36),m,x,y,z)
  }
  function profile(p,m,x,y,z,rows,depth=1){
    return mesh(p,new T.LatheGeometry(rows.map(([r,h])=>new T.Vector2(r,h)),36),m,x,y,z,1,1,depth)
  }
  function cord(p,m,r,points){
    const curve=new T.CatmullRomCurve3(points.map(a=>V(...a)))
    return mesh(p,new T.TubeGeometry(curve,24,r,8),m,0,0,0)
  }
  return {paint,mesh,oval,box,ring,profile,cord}
}

// The character faces -Z. Limbs are posed in metres, with the right wrist
// constrained to the actual world-space prop during contact.
export function traveller(parent,kit){
  const {paint,mesh,oval,box,ring,profile,cord}=kit
  const coat=paint(0x1a6275,.8,0,0x041519),seam=paint(0x0c2d39),edge=paint(0x467886)
  const scarf=paint(0xe14319),wool=paint(0xf69a4b),rust=paint(0x872418)
  const hair=paint(0x271b1c,.61),skin=paint(0xffbd88,.84,0,0x260d05)
  const leather=paint(0x733319,.58),strap=paint(0x411f17,.56),flap=paint(0xa14f24,.64)
  const brass=paint(0xefaf53,.28,.48,0x341903),dark=paint(0x181822),pants=paint(0x26303c)
  const root=group(parent),body=group(root),head=group(body,0,1.507,-.026)
  root.name='归人'
  const blink=portrait(head,kit,hair,skin,brass,dark)
  profile(body,coat,0,0,0,[[0,.562],[.272,.562],[.284,.58],[.238,.812],[.233,.97],[.253,1.136],[.219,1.192],[.119,1.24],[0,1.25]],.72)
  for(const [y,r] of [[.586,.284],[.61,.28],[.87,.24]]){
    profile(body,y===.61?edge:seam,0,y,0,[[r,0],[r,.009]],.73)
  }
  for(const s of [-1,1]){
    box(body,seam,.17*s,.786,-.132,.118,.035,.025).rotation.z=s*.3
    box(body,leather,s*.2,1.172,0,.086,.03,.195).rotation.z=-s*.34
    for(let i=0;i<3;i++)oval(body,brass,.075*s,.74+.155*i,-.173,.016)
  }
  // Leather shoulder strap, piping, flap, twin buckle tongues and a star stud.
  cord(body,strap,.033,[[-.175,1.16,-.078],[-.175,1.216,.015],[-.158,1.174,.136],[-.028,1.056,.177],[.18,.86,.161],[.226,.8,.072]])
  cord(body,flap,.005,[[-.17,1.195,.111],[-.122,1.142,.187],[-.011,1.046,.209],[.177,.87,.191]])
  const bag=group(body,.142,.748,.202)
  bag.rotation.z=-.143;bag.rotation.y=.24
  function panel(m,y,z,w,h,d,r){
    const shape=new T.Shape()
    shape.moveTo(-w/2+r,0);shape.lineTo(w/2-r,0);shape.quadraticCurveTo(w/2,0,w/2,r)
    shape.lineTo(w/2,h-r);shape.quadraticCurveTo(w/2,h,w/2-r,h);shape.lineTo(-w/2+r,h)
    shape.quadraticCurveTo(-w/2,h,-w/2,h-r);shape.lineTo(-w/2,r);shape.quadraticCurveTo(-w/2,0,-w/2+r,0)
    mesh(bag,new T.ExtrudeGeometry(shape,{depth:d,bevelThickness:.008,bevelSize:.008,bevelSegments:3}),m,0,y,z)
  }
  panel(strap,-.131,-.068,.358,.266,.11,.04)
  panel(leather,-.125,.048,.347,.248,.018,.045)
  panel(flap,.002,.069,.357,.135,.018,.042)
  for(const s of [-1,1]){
    box(bag,strap,s*.12,.004,.101,.038,.244,.016)
    box(bag,brass,s*.12,-.018,.11,.054,.045,.009)
    box(bag,leather,s*.12,-.018,.117,.034,.024,.008)
    oval(bag,brass,s*.12,.073,.112,.007)
  }
  ring(bag,brass,0,.066,.096,.031,.004)
  for(let i=0;i<2;i++)oval(bag,brass,0,.066,.097,.008,.027,.005).rotation.z=i*Math.PI/2
  const tail=group(body,-.145,1.26,.144)
  for(let i=0;i<2;i++){
    const end=group(tail,-.037*i,.018*i,.046*i)
    end.rotation.z=-.12-.27*i;end.rotation.x=-.13
    const l=.4-.092*i
    oval(end,i?scarf:rust,0,-l*.46,0,.077,l*.55,.033)
    for(const a of [.074,.097])box(end,wool,0,a-l,.025,.114,.01,.013)
    for(let j=-3;j<4;j++)oval(end,scarf,j*.015,-l+.017,0,.008,.048,.011)
  }
  for(let i=0;i<3;i++){
    const wrap=ring(body,i===0?rust:scarf,0,1.202+i*.046,0,.206-.009*i,.056)
    wrap.rotation.x=1.57+.1*i;wrap.rotation.y=.15-i*.14;wrap.scale.y=.85
  }
  const arms=[],legs=[]
  function bone(mat,thickness){
    return mesh(root,new T.CapsuleGeometry(1,2,6,16),mat,0,0,0,thickness,1,thickness)
  }
  for(const s of [-1,1]){
    const hand=group(root)
    oval(hand,strap,0,0,0,.062,.078,.062)
    oval(hand,leather,-s*.043,.012,-.031,.032,.048,.035)
    const cuff=group(root)
    profile(cuff,seam,0,0,0,[[.061,-.034],[.078,-.027],[.079,.04],[.06,.044]])
    oval(cuff,brass,.075*s,0,0,.01)
    arms.push({s,upper:bone(coat,.09),lower:bone(coat,.078),hand,cuff})
    const boot=group(root)
    oval(boot,dark,0,.034,-.04,.093,.034,.159)
    oval(boot,strap,0,.078,-.045,.091,.067,.154)
    profile(boot,leather,0,0,0,[[.083,.069],[.083,.206],[.094,.21],[.094,.24],[.065,.243]])
    ring(boot,strap,0,.142,0,.084,.012).rotation.x=Math.PI/2
    legs.push({s,thigh:bone(pants,.097),shin:bone(pants,.079),boot})
  }
  haberdashery(kit,{body,bag,tail,legs,arms,coat,seam,edge,brass,strap,leather,flap,scarf,wool})
  // Soft contact shadow stays on the boards, independent of moonlight.
  for(let i=1;i<=6;i++){
    const mat=new T.MeshBasicMaterial({color:0x1a0804,transparent:true,opacity:.12,depthWrite:false})
    const disk=mesh(root,new T.CircleGeometry(1,40),mat,0,.003,.016,.117+i*.06,.105+i*.035,1)
    disk.rotation.x=-Math.PI/2;disk.castShadow=false
  }
  function span(o,a,b){
    o.position.lerpVectors(a,b,.5)
    o.scale.y=(a.distanceTo(b)+.072)/4
    o.quaternion.setFromUnitVectors(up,b.clone().sub(a).normalize())
  }
  function pose(t,phase,stride,reach,goal,turn,ground){
    blink(t)
    const swing=Math.sin(phase)*stride
    const bob=.03*Math.abs(swing)+.005*Math.sin(t*2.21)
    body.position.y=bob
    head.rotation.y=(ground?0:-.21)-.07*Math.sin(t*1.22)-turn*.31
    head.rotation.x=(ground?.025:-.075)+.029*Math.sin(t*1.47)-turn*.11
    body.rotation.z=.029*swing
    tail.rotation.z=.032*Math.sin(t*2)+.12*swing
    bag.rotation.z=-.143-.062*swing
    bag.position.y=.748+.022*Math.abs(swing)
    body.rotation.y=.076*swing
    tail.rotation.x=-.138-.08*Math.sin(t*2)-.23*stride
    root.updateWorldMatrix(true,false)
    for(const {s,thigh,shin,boot} of legs){
      const lift=Math.max(0,-s*Math.cos(phase))*stride
      const travel=s*.21*stride*Math.asin(Math.sin(phase))*2/Math.PI
      boot.position.set(s*.123,.109*lift,travel)
      if(ground){
        const foot=boot.position.clone().applyMatrix4(root.matrixWorld)
        boot.position.y+=ground(foot.x,foot.z)-root.position.y
      }
      boot.rotation.x=lift*-.19
      const knee=V(.126*s,.387+boot.position.y*.48,.46*travel-.125*lift-.028)
      span(thigh,V(.122*s,.704+bob,0),knee)
      span(shin,knee,boot.position.clone().add(V(0,.176,0)))
    }
    for(const {s,upper,lower,hand,cuff} of arms){
      const shoulder=V(.228*s,1.12+bob,-s*swing*.025)
      const wrist=V(s*.325,.615+bob+.038*Math.abs(swing),-.068-s*.169*swing)
      if(s===1&&reach)wrist.lerp(root.worldToLocal(goal.clone()),reach)
      const axis=wrist.clone().sub(shoulder)
      const bend=Math.sqrt(Math.max(.001,.294**2-axis.lengthSq()/4))
      axis.normalize()
      const pole=V(s*.45,-.76,.82)
      pole.addScaledVector(axis,-axis.dot(pole)).normalize()
      const elbow=shoulder.clone().lerp(wrist,.5).addScaledVector(pole,bend)
      span(upper,shoulder,elbow);span(lower,elbow,wrist)
      cuff.position.lerpVectors(wrist,elbow,.25);cuff.quaternion.copy(lower.quaternion)
      hand.position.copy(wrist)
    }
  }
  return {root,pose,bag,head}
}
