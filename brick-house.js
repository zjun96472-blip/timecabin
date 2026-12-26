import * as T from './vendor/engine.js'
import {bricks} from './brick-kit.js'

const pi=Math.PI
const biscuit=0xffdfa0,ivory=0xfff1ce,honey=0xffa21b,ink=0x142534,green=0x008b78
const red=0xc43623,clay=0xe3562b,wine=0x8e221f,sea=0x075973,navy=0x073249
const brick=[red,red,clay,0xd23b1c,0xc93220,0xb92f1a,0xe55527]
const blue=[0x0a617a,0x07506b,sea,0x106983,sea,0x085673]
const base=[0x625c63,0x887570,0x504953,0x766b68]
const pick=(list,i)=>list[Math.abs(i)%list.length]

// All elevations use a local +Z facing outwards, including the far gable.
function masonry(b,k){
  const {block,peg,pin,local}=b
  function course(left,right,y,z,row,list,h=.374,depth=.34){
    let i=0
    while(right-left>.01){
      const width=Math.min(right-left,i===0&&row%2?.72:1.42)
      const span=right-left-width<.42?right-left:width
      block(pick(list,3*row+i*5),left+span/2,y,z,span-.009,h,depth)
      left+=span;i++
    }
  }
  function blooms(w){
    block(green,0,.864,.242,w+.08,.283,.42)
    block(navy,0,.738,.24,w+.13,.08,.44)
    block(0x089480,0,1,.24,w+.16,.08,.47)
    const count=Math.round(w/.29)
    for(let j=0;j<count;j++){
      const x=(j-(count-1)/2)*.293,y=1.175+.09*Math.cos(j*2.35)
      pin(green,x,.87,.446,.079,.047)
      peg(0x2f8629,x,1,.273,.029,y-1)
      for(const s of [-1,1])peg(s===1?0x75b629:0x2c892c,x+s*.045,1.041,.28,.048,.13,.28,-s*.97)
      for(let i=0;i<5;i++){
        const a=i*2*pi/5
        pin(pick([honey,0xff4046,ivory,0xff9752],j),x+.064*Math.sin(a),y+.064*Math.cos(a),.306,.052,.064)
      }
      pin(j%2?biscuit:honey,x,y,.365,.043,.033)
    }
  }
  function sash(x,w){
    local(x,0,0,0,()=>{
      for(const s of [-1,1]){
        block(biscuit,s*w/2,1.9,.097,.135,1.78,.207)
        block(ivory,0,1.9+s*.896,.115,w+.16,.139,.239)
        block(honey,s*w/2,2.83,.171,.161,.16,.165)
        pin(biscuit,s*w/2,2.83,.25,.051,.033)
      }
      block(biscuit,0,1.98,.133,w,.069,.126)
      for(const i of w>1.5?[-1,1]:[0])block(biscuit,i*w/6,1.89,.138,.077,1.72,.12)
      block(navy,0,2.95,.07,w+.33,.13,.34)
      for(let i=-2;i<=2;i++)peg(sea,i*w*.21,3.009,.124,.078,.051)
      blooms(w)
    })
  }
  function glazing(x,z,w,turn){
    k.box(k.glass,x,1.901,z,w,1.8,.04,0,turn)
    k.glow(x+.24*Math.sin(turn),1.9,z+.24*Math.cos(turn),w*2,.27)
  }
  for(const s of [-1,1]){
    const front=s===1,angle=front?0:pi
    const windows=front?[[-2.38,1.04],[1.81,1.84]]:[[-1.69,1.85],[1.69,1.85]]
    local(0,0,s*3.055,angle,()=>{
      for(let row=0;row<10;row++){
        const y=.278+row*.38
        const left=front&&row>0&&row<7?-1.36:3.55
        const palette=row===0?base:row===8?[biscuit]:brick
        course(-3.55,left,y,-.161,row,palette)
        if(left<0)course(.078,3.55,y,-.161,row,palette)
      }
      for(let j=0;j<9;j++){
        const w=3.53-j*.39
        course(-w,w,4.078+.38*j,-.161,j,brick)
      }
      for(const [x,w] of windows)sash(x,w)
      for(const p of [-1,1]){
        for(let i=0;i<8;i++){
          const c=i%2?wine:0x9e2118
          block(c,p*3.391,.646+i*.38,.029,.338,.375,.237)
          pin(c,p*3.391,.646+i*.38,.144)
        }
        for(let i=0;i<4;i++){
          const x=p*(1.2+i*.38)
          block(honey,x,4.3,.046,.378,.239,.198)
          pin(biscuit,x,4.3,.143,.076,.043)
        }
      }
      // Studded porthole and a contrasting keystone.
      pin(navy,0,5.36,.01,1.055,.112)
      pin(honey,0,5.36,.116,.949,.096)
      pin(biscuit,0,5.36,.206,.844,.065)
      for(let i=0;i<12;i++){
        const a=i*pi/6
        pin(i%3===0?honey:ivory,.93*Math.cos(a),5.36+.93*Math.sin(a),.198,.071,.064)
      }
      for(const a of [0,pi/2])block(biscuit,0,5.36,.33,.09,1.52,.113,0,0,a)
      pin(honey,0,5.36,.388,.122,.073)
      block(honey,0,6.66,.045,.357,.357,.165,0,0,pi/4)
      pin(ivory,0,6.66,.126,.091,.065)
    })
    for(const [x,w] of windows)glazing(x*s,s*3.098,w,angle)
    k.add(k.cylinder,k.glass,0,5.36,s*3.341,.724,.042,.724,pi/2)
    k.glow(0,5.36,s*3.55,3.85,.47)
    local(s*3.55,0,0,s*pi/2,()=>{
      for(let row=0;row<10;row++){
        course(-2.72,2.72,.278+.38*row,-.177,row,row===0?base:row===8?[biscuit]:brick)
      }
      for(const x of [-1.34,1.34])sash(x,1.56)
      for(let i=-7;i<=7;i++)pin(navy,i*.37,3.689,-.011,.105,.076)
    })
    for(const z of [-1.34,1.34])glazing(s*3.59,z,1.56,s*pi/2)
  }
}

function roof({block,peg,pin}){
  // Each cap bridges the seam of the row beneath. Leave the outboard
  // half of the tread exposed for the single full-length row of studs.
  for(const s of [-1,1]){
    for(let j=0;j<10;j++){
      const x=s*(3.8-.39*j),y=3.712+j*.38
      const w=j===9?.578:.762
      const mid=j===9?s*.292:x
      const edge=s*(3.974-.39*j)
      for(let tile=0;tile<6;tile++){
        const z=(tile-2.5)*1.14,c=pick(blue,j+tile*2)
        block(c,mid,y,z,w,.377,1.134)
        for(let i=-1;i<=1;i++)peg(c,edge,y+.185,z+i*.38,.119,.086)
      }
      for(const p of [-1,1]){
        block(navy,mid,y,p*3.484,w,.38,.146)
        block(biscuit,mid,y,p*3.609,w,.36,.124)
        pin(j%3===0?honey:ivory,edge,y,p*3.666,.108,.069,p)
        peg(biscuit,edge,y+.175,p*3.548,.094,.067)
      }
    }
  }
  for(let i=0;i<10;i++){
    const z=(i-4.5)*.72
    block(navy,0,7.422,z,.421,.205,.717)
    for(const t of [-1,1])peg(sea,0,7.521,z+t*.18,.114,.081)
  }
  for(let j=0;j<9;j++){
    const y=5.19+j*.32
    for(const s of [-1,1]){
      const c=pick([wine,red,0xaa3122,0xef7042],j+s)
      block(c,2.37+(j%2?s*.244:0),y,-1.35+(j%2?0:s*.244),j%2?.484:.974,.317,j%2?.974:.484)
    }
  }
  block(ink,2.37,7.963,-1.35,1.18,.184,1.18)
  for(const s of [-1,1]){
    block(0x7b8182,2.37+s*.403,8.15,-1.35,.38,.21,1.18)
    block(0x7b8182,2.37,8.15,-1.35+s*.403,.414,.21,.38)
    for(let i=-1;i<=1;i++)peg(0x92959b,2.37+s*.403,8.25,-1.35+i*.403,.117,.089)
    peg(0x92959b,2.37,8.25,-1.35+s*.403,.117,.089)
  }
}

function veranda({block,peg,pin},k){
  const deck=0xc17339
  for(let i=0;i<10;i++){
    const x=(i-4.5)*.738
    block(pick(base,i),x,.074,3.783,.734,.483,1.949)
    for(let j=0;j<5;j++){
      const z=3.151+j*.367
      block((i+j)%3?deck:0xd78140,x,.383,z,.734,.144,.364)
      if(Math.abs(x+.65)>1.6&&j>1)for(const s of [-1,1])peg(deck,x+s*.184,.453,z)
    }
  }
  for(let i=0;i<3;i++){
    const y=.423-i*.134,z=4.92+i*.34
    for(const s of [-1,1]){
      block(0x953629,-.65+s*.695,y-.285,z,1.382,.396,.337)
      block(biscuit,-.65+s*.695,y-.048,z,1.385,.096,.344)
      peg(honey,-.65+s*1.218,y-.004,z,.092,.058)
    }
  }
  for(const x of [-3.318,-2.065,.79,3.318]){
    for(let i=0;i<7;i++){
      const c=i===0||i===6?navy:green
      block(c,x,.64+.362*i,4.55,.37,.36,.39)
      pin(c,x,.64+.362*i,4.74,.105,.068)
    }
    for(const y of [.849,2.664])block(honey,x,y,4.55,.424,.102,.426)
    block(biscuit,x,2.966,4.55,.544,.174,.54)
  }
  for(const [x,w] of [[-2.69,1.22],[2.05,2.49]]){
    const n=w>2?6:3
    for(let i=1;i<n;i++)block(ivory,x-w/2+w*i/n,.91,4.55,.143,.817,.177)
    for(const y of [.56,1.317])block(biscuit,x,y,4.55,w,.159,.245)
    for(let i=1;i<n;i++)peg(biscuit,x-w/2+w*i/n,1.392,4.55,.084,.063)
  }
  for(let j=0;j<6;j++){
    const z=4.947-j*.385,y=3.122+j*.135
    for(let i=0;i<10;i++){
      const x=(i-4.5)*.766,c=i===0||i===9?biscuit:pick(blue,i+2*j)
      block(c,x,y,z,.762,.254,.451)
      for(const s of [-1,1])peg(c,x+s*.19,y+.123,z+.042,.113,.074)
    }
  }
  for(let i=-9;i<=9;i++){
    const x=i*.387
    block(navy,x,2.963,4.874,.384,.215,.413)
    pin(i%2?sea:honey,x,2.966,5.071,.079,.05)
    const y=2.826-.152*Math.abs(Math.sin((i+9)*pi/6))
    peg(ink,x,y,4.891,.024,2.89-y)
    k.add(k.cylinder,k.flame,x,y-.043,4.891,.055,.117,.055)
    if(i%3===0)k.glow(x,y-.044,4.987,.66,.69)
  }
  for(const x of [-2.715,2.235]){
    k.lamp(x,2.423,4.585,.92)
    peg(ink,x,2.687,4.585,.034,.408)
  }
  // The bell occupies the right jamb. Keep its pull and the keyhole clear.
  for(const x of [-1.499,.181]){
    for(let i=0;i<6;i++)block(biscuit,x,.653+i*.392,3.104,.241,.387,.224)
    for(const y of [.593,2.687])pin(honey,x,y,3.211,.08,.047)
  }
  block(biscuit,-.65,2.87,3.115,1.948,.189,.24)
  block(green,-.65,3.015,3.116,2.03,.14,.328)
  for(let j=-2;j<=2;j++)pin(green,-.65+.38*j,3.015,3.274,.064,.04)
  for(const x of [-1.46,.172])block(wine,x,1.619,2.354,.19,2.345,1.546)
  block(deck,-.65,.42,2.36,1.5,.08,1.53)
  block(wine,-.65,2.83,2.36,1.5,.108,1.53)
}

export function brickHouse(scene,k){
  const kit=bricks(scene)
  masonry(kit,k)
  roof(kit)
  veranda(kit,k)
  kit.finish()
}


// Separate batches on the hinge keep picking, the key and the push gesture
// on the same moving leaf. Coordinates here are relative to its left edge.
export function brickDoor(hinge,k){
  const {block,pin,finish}=bricks(hinge)
  block(navy,.722,1.167,-.052,1.44,2.331,.132)
  for(const x of [.128,1.314]){
    block(green,x,1.169,.048,.241,2.307,.111)
    for(let j=0;j<6;j++){
      if(x>1&&[1,2].includes(j))continue
      pin(0x009582,x,.198+.382*j,.101,.083,.045)
    }
  }
  for(let j=0;j<3;j++){
    const y=.196+j*.374
    block(green,.723,y,.047,.941,.369,.108)
    for(const s of [-1,0,1])pin(green,.721+s*.312,y,.097,.094,.049)
  }
  block(green,.722,2.226,.051,.94,.199,.11)
  const pane=new T.Mesh(new T.BoxGeometry(.892,.79,.057),k.glass)
  pane.position.set(.72,1.654,.056);hinge.add(pane)
  for(const s of [-1,1]){
    block(biscuit,.72+s*.456,1.65,.096,.088,.904,.098)
    block(biscuit,.72,1.65+s*.438,.096,.974,.087,.097)
  }
  block(biscuit,.72,1.65,.099,.054,.818,.075)
  block(biscuit,.72,1.65,.099,.842,.052,.076)
  block(honey,.72,1.17,.092,1.025,.085,.137)
  block(honey,.72,.577,.147,.626,.203,.052)
  block(ink,.72,.573,.18,.506,.089,.023)
  block(0xffb431,.72,.646,.205,.575,.054,.099,.29)
  for(const y of [.29,1.952]){
    block(navy,.116,y,.145,.221,.101,.06)
    pin(honey,.135,y,.174,.031,.02)
  }
  finish()
}

