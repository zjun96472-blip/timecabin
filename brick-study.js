import {bricks} from './brick-kit.js'

const petrol=0x11607b,navy=0x10354b,teal=0x008273,gold=0xffaa21
const cream=0xffdea0,red=0xbc341c,amber=0xdc7834
const floor=[0xc88144,0xd29253,0xc87837,0xd48943]
const wall=[0x317384,0x276876,0x2b6a7c,0x276579,0x2c6574]

// Preserve the study's named pickable meshes and printed artwork. Separate
// finishes where the glTF shared a timber material across unrelated objects.
function finishes(model){
  const cache=new Map()
  model.traverse(o=>{
    if(!o.isMesh)return
    const name=o.material.name
    const [group]=o.name.split('_')
    const paint={
      Building:{walnut:navy,rose:petrol},
      Window:{walnut:teal,oak:cream,brown:cream,rose:petrol},
      books:{walnut:teal,rose:cream,brown:navy},
      travel:{walnut:petrol,rose:cream,brown:0x964223},
      film:{walnut:petrol,rose:red,brown:navy},
      music:{walnut:teal,rose:amber,brown:navy},
      diary:{walnut:petrol,rose:red,brown:navy},
      Chair:{leather:0xc3331b,brown:navy}
    }[group]??{walnut:navy,rose:0xd56226,brown:0x934622}
    const tint=paint[name]
    if(!tint)return
    const key=tint+'-'+name
    if(!cache.has(key)){
      const m=o.material.clone()
      m.map=m.bumpMap=null
      m.color.setHex(tint)
      m.metalness=.02;m.roughness=.35;m.envMapIntensity=.25
      cache.set(key,m)
    }
    o.material=cache.get(key)
  })
}

export function brickStudy(model){
  finishes(model)
  const {block,peg,pin,finish}=bricks(model)
  for(let i=0;i<20;i++){
    const z=(i-9.5)*.44+.83
    for(let j=0;j<10;j++){
      const x=(j-4.5)*.88
      block(floor[(i*5+j*3)%4],x,-.042,z,.874,.096,.434)
      if(Math.abs(x)>3.8||z>4.29)for(const s of [-1,1])peg(0xc47b3a,x+.22*s,.004,z,.125,.052)
    }
  }
  // The entrance sequence hides South until the camera clears the threshold.
  // Parent its brickwork to that same node, including the inside of the door.
  ;['North','West','East','South'].forEach((name,face)=>{
    const {block,pin,finish}=bricks(model.getObjectByName(name))
    for(let row=0;row<9;row++){
      const count=row%2?11:10
      for(let i=0;i<count;i++){
        const half=count===11&&(i===0||i===10)
        const u=(i-(count-1)/2)*.88+(half?(i===0?.22:-.22):0)
        if(face===0&&Math.abs(u)<1.8)continue
        block(wall[(row*3+i*2)%wall.length],u,1.178+.31*row,.043,half?.434:.874,.304,.081)
      }
    }
    for(let i=-11;i<=11;i++){
      block(petrol,i*.383,3.914,.162,.379,.208,.171)
      pin(i%4?teal:gold,i*.383,3.914,.246,.077,.054)
    }
    for(const u of [-4.25,-2.05,2.05,4.25]){
      for(let j=0;j<9;j++){
        if(face===0&&Math.abs(u)<3)continue
        block(navy,u,.28+j*.414,.145,.235,.409,.168)
        pin(j%3===0?gold:petrol,u,.28+j*.414,.224,.073,.044)
      }
    }
    // The interior face of the entry door.
    if(face===3){
      for(const side of [-1,1]){
        block(teal,side*.361,1.363,.245,.683,2.442,.063)
        for(let j=0;j<7;j++){
          if(j===3&&side>0)continue
          pin(teal,side*.539,.291+j*.354,.277,.089,.047)
        }
      }
      block(gold,0,1.2,.285,.705,.2,.073)
      block(navy,0,1.2,.326,.58,.065,.035)
    }
    finish()
  })
  // Segmented arch follows the original semicircle without covering the sky.
  for(let j=0;j<17;j++){
    const a=(j+.5)*Math.PI/17
    const x=1.581*Math.cos(a),y=2.08+1.581*Math.sin(a)
    block(j===8?gold:cream,x,y,-3.242,.181,.269,.122,0,0,a)
    pin(j===8?teal:gold,x,y,-3.185,.058,.031)
  }
  for(let i=-5;i<=5;i++){
    block(teal,i*.263,.417,-2.416,.258,.24,.112)
    pin(teal,i*.263,.417,-2.365,.082,.048)
  }
  for(const [id,y,z,w,color] of [['books',3.319,.342,2.26,teal],['travel',3.102,.142,2.14,petrol],['film',1.441,.381,2.22,red],['music',1.172,.417,2.19,teal],['diary',.848,.523,2.107,red]]){
    const group=model.getObjectByName(id)
    const trim=bricks(group)
    for(let j=0;j<8;j++){
      const x=(j-3.5)*w/8
      trim.block(color,x,y,z,w/8-.004,.133,.062)
      trim.pin(color,x,y,z+.026,.049,.031)
    }
    trim.finish()
  }
  finish()
}
