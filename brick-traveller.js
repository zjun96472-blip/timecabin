
import * as T from './vendor/engine.js'
import {group} from './traveller.js'
import {tailor} from './outfit.js'

const V=(...p)=>new T.Vector3(...p)
const {PI,sin,cos}=Math
const {lerp,smootherstep}=T.MathUtils
const down=V(0,-1,0)

// Give each rigid part a small edge fillet to pick up highlights.
function blockGeometry(w,h,d,r,taper=0){
  const g=new T.BoxGeometry(1,1,1,7,7,7)
  const core=V(w,h,d).multiplyScalar(.5).addScalar(-r)
  const {position,normal}=g.attributes
  const p=V(),n=V()
  for(let i=0;i<position.count;i++){
    p.fromBufferAttribute(position,i).multiplyScalar(2)
    for(const k of ['x','y','z']){
      n[k]=Math.sign(p[k])*Math.max(0,(7*Math.abs(p[k])-1.00001)/6)
      p[k]=Math.sign(p[k])*core[k]
    }
    n.normalize()
    p.addScaledVector(n,r)
    const slope=1-taper*(p.y/h+.5)
    n.y+=n.x*p.x*taper/(slope*h)
    n.x/=slope;n.normalize()
    position.setXYZ(i,p.x*slope,p.y,p.z)
    normal.setXYZ(i,n.x,n.y,n.z)
  }
  return g
}
function grip(){
  const jaw=new T.Shape()
  const a=-.264*PI,b=1.264*PI
  jaw.absarc(0,0,.093,a,b,false)
  jaw.absarc(0,0,.046,b,a,true)
  jaw.closePath()
  const g=new T.ExtrudeGeometry(jaw,{depth:.085,bevelThickness:.006,bevelSize:.006,bevelSegments:3,curveSegments:30})
  return g.translate(0,0,-.0425)
}
function mouldedHair(head,kit,hair){
  // Continuous cap with the hairline low at the nape, lifted above the face.
  const verts=[],uv=[],tri=[]
  const rows=24,cols=96
  for(let j=0;j<=rows;j++){
    for(let i=0;i<=cols;i++){
      const a=i*2*PI/cols,u=j/rows
      const front=smootherstep(-cos(a),-.05,.79)
      const side=.036*Math.exp(-((cos(a)+.13)**2)/.022)
      const edge=.123+.199*front-side+.017*sin(4*a+.65)
      // Hold the radius outside the vertical sides until we clear the
      // cylinder shoulder. Close the crown over the connector stud.
      const cap=Math.max(0,(u-.5)*2),arch=cap*PI*.5,theta=a+.39*u
      const crest=.008*cos(a*11+.75*sin(a*3))
      const radius=(.294+crest+.021*sin(PI*u)-.024*(1-smootherstep(u,0,.09)))*cos(arch)
      const y=lerp(edge,.409,Math.min(1,u*2))+.165*sin(arch)
      verts.push(radius*sin(theta)+.019*cap,y,radius*cos(theta))
      uv.push(i/cols,u)
      if(i<cols&&j<rows){
        const k=j*(cols+1)+i
        tri.push(k,k+1,k+cols+1,k+1,k+cols+2,k+cols+1)
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(verts,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(tri);geo.computeVertexNormals()
  kit.mesh(head,geo,hair,0,0,0)
  kit.profile(head,hair,0,.36,0,[[.26,0],[.273,.059],[.21,.112],[0,.121]])
  for(let i=-2;i<3;i++){
    const lobe=kit.oval(head,hair,i*.085,.433-.014*i*i,-.208+.02*i*i,.086,.098,.143)
    lobe.rotation.set(.47,.12-i*.25,-.83)
  }
  for(const s of [-1,1])kit.oval(head,hair,s*.253,.26,-.074,.047,.132,.085).rotation.x=.2
}
function face(head,kit,{sun,ink,hair,white,blush}){
  const {profile,oval,cord}=kit
  profile(head,sun,0,0,0,[[0,0],[.217,0],[.235,.006],[.262,.032],[.268,.048],
    [.268,.405],[.262,.425],[.233,.451],[.216,.454],[0,.454]])
  profile(head,sun,0,.45,0,[[.133,0],[.133,.072],[.127,.08],[.101,.08],[.101,.041],[0,.041]])
  const eyes=[]
  const onFace=(x,y)=>[x,y,-Math.sqrt(.27**2-x*x)]
  for(const s of [-1,1]){
    const x=.102*s,eye=group(head,...onFace(x,.203))
    eye.rotation.y=-s*.39
    oval(eye,ink,0,0,0,.022,.034,.005)
    oval(eye,white,-.006,.012,-.005,.007,.008,.0025)
    eyes.push(eye)
    const rim=[]
    for(let j=0;j<=40;j++)rim.push(onFace(x+.077*cos(j*PI/20),.204+.076*sin(j*PI/20)))
    cord(head,ink,.008,rim)
    cord(head,ink,.008,[onFace(s*.178,.21),onFace(s*.214,.23),onFace(s*.249,.246)])
    cord(head,ink,.008,[onFace(.063*s,.289),onFace(.106*s,.305),onFace(.144*s,.296)])
    for(let f=0;f<3;f++)oval(head,blush,...onFace(s*(.134+f*.021),.113+.014*(f%2)),.007,.007,.003).rotation.y=-s*.6
  }
  cord(head,ink,.008,[onFace(-.025,.208),onFace(0,.217),onFace(.025,.208)])
  cord(head,ink,.009,[onFace(-.062,.114),onFace(-.031,.093),onFace(.008,.088),onFace(.047,.097),onFace(.071,.121)])
  mouldedHair(head,kit,hair)
  tailor(head)
  return t=>{
    const blink=1-.96*Math.max(0,1-Math.abs(t%4.86-3.78)/.097)
    for(const eye of eyes)eye.scale.y=blink
  }
}
function uniform(body,kit,p,block){
  const {profile,ring,oval,cord}=kit
  const {teal,night,red,orange,brass,honey,leather,coffee,cream}=p
  block(body,teal,0,.954,0,.655,.558,.371,.029,.213)
  // Printed details sit just above the front of the jacket.
  block(body,night,0,.946,-.188,.018,.509,.008,.003)
  for(const s of [-1,1]){
    block(body,night,.177*s,.804,-.189,.177,.108,.009,.004)
    block(body,teal,.177*s,.801,-.195,.159,.088,.008,.003)
    block(body,night,.177*s,.841,-.201,.18,.021,.008,.003)
    oval(body,brass,s*.177,.817,-.206,.012,.012,.004)
    for(let i=0;i<3;i++)block(body,coffee,.045*s,.876+i*.096,-.194,.073,.028,.009,.004)
    block(body,coffee,.05,.97,s*.202,.102,.781,.025,.012).rotation.z=.757
    block(body,leather,.05,.97,s*.217,.077,.778,.012,.005).rotation.z=.757
  }
  for(let i=0;i<3;i++)block(body,honey,0,.876+i*.096,-.202,.099,.02,.014,.006)
  ring(body,cream,.18,1.082,-.193,.047,.006)
  for(let i=0;i<2;i++)oval(body,honey,.18,1.082,-.195,.008,.038,.005).rotation.z=i*PI/2
  const buckle=group(body,-.108,1.137,-.229)
  buckle.rotation.z=.757
  block(buckle,brass,0,0,0,.122,.085,.019,.009)
  block(buckle,leather,0,0,-.012,.08,.046,.01,.004)
  profile(body,red,0,1.176,0,[[0,0],[.277,0],[.311,.014],[.316,.039],[.31,.094],[.281,.11],[0,.11]],.87)
  const fold=ring(body,orange,0,1.251,0,.277,.035)
  fold.scale.y=.86;fold.rotation.x=1.48;fold.rotation.y=-.12
  const knot=group(body,-.211,1.205,.191)
  block(knot,red,0,0,0,.147,.137,.147,.041).rotation.z=.37
  for(const [i,l] of [.371,.25].entries()){
    const flag=group(knot,0,0,.02+i*.036)
    flag.rotation.set(-.09,0,-.07-i*.52)
    block(flag,i?orange:red,0,-l/2,0,.125,l,.052,.016)
    for(const y of [.041,.071])block(flag,honey,0,y-l,.026,.119,.013,.006,.002)
    tailor(flag)
  }
  const bag=group(body,.132,.802,.268)
  bag.rotation.z=-.114
  block(bag,coffee,0,0,0,.422,.31,.144,.036)
  block(bag,leather,0,-.012,.064,.398,.263,.05,.023)
  block(bag,leather,0,.081,.089,.412,.146,.05,.024)
  block(bag,coffee,0,.011,.115,.382,.016,.016,.006)
  for(const s of [-1,1]){
    block(bag,coffee,s*.135,.011,.112,.045,.252,.025,.008)
    block(bag,brass,s*.135,-.012,.128,.073,.056,.016,.007)
    block(bag,coffee,s*.135,-.012,.137,.047,.029,.007,.003)
    oval(bag,honey,s*.135,.078,.126,.012,.012,.007)
  }
  oval(bag,night,0,.058,.116,.059,.059,.01)
  ring(bag,brass,0,.058,.128,.057,.006)
  for(let i=0;i<4;i++)oval(bag,i%2?brass:honey,0,.058,.13,.008,i%2?.026:.044,.004).rotation.z=i*PI/4
  cord(bag,coffee,.016,[[.179,.029,0],[.235,.049,.023],[.25,.031,.054],[.229,-.01,.065]])
  tailor(body);tailor(bag)
  return bag
}

function limbs(root,kit,p,block){
  const {oval,ring,mesh,profile}=kit
  const {teal,night,ink,navy,sun,brass}=p
  const arms=[],legs=[],clip=grip()
  const hip=group(root)
  block(hip,navy,0,.618,0,.649,.116,.35,.017)
  block(hip,night,0,.682,0,.653,.032,.371,.011)
  block(hip,brass,0,.637,-.182,.119,.071,.016,.009)
  block(hip,ink,0,.637,-.19,.074,.037,.011,.004)
  for(const s of [-1,1]){
    const leg=group(root,s*.161,.535,0)
    block(leg,navy,0,-.239,0,.304,.472,.299,.019)
    mesh(leg,new T.CylinderGeometry(.149,.149,.304,36),navy,0,-.027,0).rotation.z=PI/2
    block(leg,night,0,-.446,-.051,.305,.178,.406,.019)
    block(leg,night,0,-.322,0,.306,.129,.306,.014)
    block(leg,ink,0,-.507,-.052,.307,.053,.408,.012)
    for(const y of [-.128,-.384]){
      ring(leg,navy,0,y,.15,.079,.009)
      oval(leg,ink,0,y,.151,.076,.076,.003)
      ring(leg,night,0,y,.153,.067,.006)
    }
    tailor(leg)
    legs.push({s,leg})
    const top=group(root),lower=group(root),hand=group(root)
    // The shoulder and cuff have the same small radius changes as moulded parts.
    profile(top,teal,0,0,0,[[0,-.246],[.089,-.244],[.112,-.218],[.117,-.025],[.114,.023],[.093,.078],[.046,.111],[0,.116]])
    oval(lower,teal,0,0,0,.112,.111,.11)
    profile(lower,teal,0,0,0,[[0,-.218],[.083,-.216],[.097,-.207],[.109,-.028],[.107,0]])
    profile(lower,night,0,0,0,[[.088,-.22],[.1,-.213],[.101,-.174],[.096,-.17]])
    ring(lower,brass,0,-.184,0,.099,.006).rotation.x=PI/2
    profile(lower,sun,0,0,0,[[.061,-.28],[.062,-.202]])
    mesh(hand,clip,sun,0,0,0)
    tailor(lower)
    arms.push({s,top,lower,hand})
  }
  return {arms,legs,hip}
}

export function brickTraveller(parent,kit){
  const {paint,mesh}=kit
  const p={
    sun:paint(0xffce23,.34,.03,0x422300),ink:paint(0x1e1011,.5),blush:paint(0xb64b17),
    hair:paint(0x37201a,.315),white:paint(0xfffbef,.36,0,0x807561),
    teal:paint(0x087b86,.315,0,0x031417),night:paint(0x112b40,.38,0,0x03060d),
    navy:paint(0x254663,.34,0,0x050a10),red:paint(0xc42812,.33,0,0x280300),
    orange:paint(0xee421c,.34),cream:paint(0xffdfad,.4),brass:paint(0xe8a443,.26,.31,0x4a2103),
    honey:paint(0xffc766,.28,0,0x502101),leather:paint(0xa95727,.35),coffee:paint(0x532614,.34)
  }
  const block=(part,m,x,y,z,w,h,d,r,taper)=>mesh(part,blockGeometry(w,h,d,r,taper),m,x,y,z)
  const root=group(parent),body=group(root),head=group(body,0,1.278,0)
  root.name='星钥旅行者'
  const blink=face(head,kit,p)
  const bag=uniform(body,kit,p,block)
  const {arms,legs,hip}=limbs(root,kit,p,block)
  for(const {s,leg} of legs)leg.name=s===1?'right-leg':'left-leg'
  for(const {s,hand} of arms)hand.name=s===1?'right-clip':'left-clip'
  for(let i=1;i<=5;i++){
    const mat=new T.MeshBasicMaterial({color:0x130503,transparent:true,opacity:.145,depthWrite:false})
    const disk=mesh(root,new T.CircleGeometry(1,40),mat,0,.006,-.02,.208+i*.06,.14+i*.034,1)
    disk.rotation.x=-PI/2;disk.castShadow=false
  }
  const axis=V(),pole=V(),target=V(),joint=V(),foot=V()
  let lastTime
  function pose(t,phase,stride,reach,goal,turn,ground){
    blink(t)
    root.updateWorldMatrix(true,false)
    const swing=sin(phase)*stride
    // Straight legs pivot at the hips. Solve the lowest heel or toe first,
    // then lift both hips together to avoid pushing either sole into the step.
    let height=-Infinity
    for(const {s,leg} of legs){
      const a=-s*stride*Math.asin(.38*(Math.asin(sin(phase))*2/PI))
      leg.rotation.x=a
      for(const toe of [-.239,.137]){
        foot.set(leg.position.x,0,toe*cos(a)-.535*sin(a)).applyMatrix4(root.matrixWorld)
        const y=ground?ground(foot.x,foot.z)-root.position.y:0
        height=Math.max(height,y+.535*cos(a)+toe*sin(a))
      }
    }
    const rise=height-.535
    for(const {leg} of legs)leg.position.y=height
    hip.position.y=rise
    body.position.y=rise
    body.rotation.y=.061*swing
    const glance=turn*smootherstep(cos(t*.82-1.56),.32,1)
    const yaw=(ground?0:-.2)-.048*sin(t*1.25)-turn*.54-glance*.79
    const dt=lastTime===undefined||t===0?1:Math.max(0,t-lastTime)
    head.rotation.y=lerp(head.rotation.y,yaw,1-Math.exp(-dt*12))
    lastTime=t
    head.rotation.z=.014*sin(t*1.61)+.015*swing
    bag.rotation.z=-.114-.032*swing
    for(const {s,top,lower,hand} of arms){
      const shoulder=top.position.set(s*.381,1.104+rise,-s*swing*.025)
      const a=.26+s*.68*swing
      target.set(s*.445,1.104+rise-.535*cos(a),-.535*sin(a))
      if(s===1&&reach)target.lerp(root.worldToLocal(goal.clone()),reach)
      axis.subVectors(target,shoulder)
      const length=axis.length()
      axis.normalize()
      // Constrain the clip centre, not the outer edge of the wrist. When the
      // arm reaches back to the satchel the hinge folds away from the coat.
      const u=.25,l=.305
      const along=(length*length+u*u-l*l)/(2*Math.max(.001,length))
      const bend=Math.sqrt(Math.max(0,u*u-along*along))
      pole.set(s*(.42+reach*.7),-.35,.83)
      pole.addScaledVector(axis,-axis.dot(pole)).normalize()
      joint.copy(shoulder).addScaledVector(axis,along).addScaledVector(pole,bend)
      lower.position.copy(joint)
      top.quaternion.setFromUnitVectors(down,axis.subVectors(joint,shoulder).normalize())
      lower.quaternion.setFromUnitVectors(down,axis.subVectors(target,joint).normalize())
      hand.position.copy(target)
      hand.quaternion.copy(lower.quaternion)
      hand.rotateY(s*.35*(1-reach))
    }
  }
  return {root,pose,bag,head}
}
