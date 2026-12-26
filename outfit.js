import * as T from './vendor/engine.js'

// Stitching and hair stay rigid relative to the part they are sewn onto.
// Pack them per joint/material so a row of stitches costs a single draw.
export function tailor(part){
  const buckets=new Map()
  for(const o of part.children){
    if(!o.isMesh)continue
    if(!buckets.has(o.material))buckets.set(o.material,[])
    buckets.get(o.material).push(o)
  }
  for(const [mat,items] of buckets){
    if(items.length<2)continue
    const pos=[],norm=[],uv=[],tri=[]
    for(const o of items){
      o.updateMatrix()
      const g=o.geometry.clone().applyMatrix4(o.matrix),a=g.attributes
      const base=pos.length/3
      for(const [source,out] of [[a.position,pos],[a.normal,norm],[a.uv,uv]]){
        for(const n of source.array)out.push(n)
      }
      for(let j=0;j<(g.index?.count??a.position.count);j++)tri.push(base+(g.index?g.index.getX(j):j))
      g.dispose()
      part.remove(o)
    }
    const g=new T.BufferGeometry()
    for(const [key,values,n] of [['position',pos,3],['normal',norm,3],['uv',uv,2]])
      g.setAttribute(key,new T.Float32BufferAttribute(values,n))
    g.setIndex(tri)
    const batch=new T.Mesh(g,mat);batch.castShadow=true;part.add(batch)
  }
}
export function weave(...materials){
  const n=128,data=new Uint8Array(n*n*4)
  let seed=429
  for(let i=0;i<n*n;i++){
    seed=seed*16807%2147483647
    const row=Math.floor(i/n),x=i%n
    const thread=Math.cos((x+row)*Math.PI/2)*9+Math.cos(row*Math.PI)*4
    data.fill(Math.round(222+thread+18*seed/2147483647),4*i,4*i+3)
    data[4*i+3]=255
  }
  const cloth=new T.DataTexture(data,n,n)
  cloth.wrapS=cloth.wrapT=T.RepeatWrapping
  cloth.magFilter=T.LinearFilter;cloth.minFilter=T.LinearMipmapLinearFilter
  cloth.generateMipmaps=true;cloth.repeat.set(3,1.75);cloth.needsUpdate=true
  for(const m of materials)m.map=cloth
}

// Sweep elliptical sections along a curved centreline for tapered, layered locks.
function curl(kit,head,m,points,width,thick){
  const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
  const geo=new T.BufferGeometry(),pos=[],uv=[],index=[]
  const radial=new T.Vector3(),across=new T.Vector3(),normal=new T.Vector3()
  for(let i=0;i<=14;i++){
    const u=i/14,p=curve.getPointAt(u),t=curve.getTangentAt(u)
    radial.set(p.x,p.y-.065,p.z)
    across.crossVectors(radial,t).normalize()
    normal.crossVectors(t,across).normalize()
    const k=Math.pow(Math.sin(Math.PI*(.1+.897*u)),.54)*(1.13-.48*u)
    for(let j=0;j<12;j++){
      const a=Math.PI*j/6
      const q=p.clone().addScaledVector(across,width*k*Math.cos(a)).addScaledVector(normal,thick*k*Math.sin(a))
      pos.push(q.x,q.y,q.z);uv.push(j/12,u)
      const l=i*12+j,r=i*12+(j+1)%12
      if(i)index.push(l-12,r-12,l,r-12,r,l)
    }
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(index);geo.computeVertexNormals()
  kit.mesh(head,geo,m,0,0,0)
}
export function portrait(head,kit,hair,skin,brass,dark){
  const {paint,oval,ring,cord}=kit
  const chestnut=paint(0x522c21,.63),brown=paint(0x38201a,.59),rose=paint(0xcf7049)
  const ivory=paint(0xfff0c1,.24,0,0x6f573c),rim=paint(0x6c3d23,.32,.29)
  const eyes=[]
  oval(head,skin,0,.004,-.024,.221,.231,.213)
  oval(head,skin,0,-.046,-.233,.025,.021,.024)
  for(const s of [-1,1]){
    oval(head,skin,s*.218,-.028,.012,.043,.063,.038)
    oval(head,rose,s*.238,-.03,-.01,.018,.037,.02)
    const eye=new T.Group();eye.position.set(s*.088,-.006,-.222);head.add(eye);eyes.push(eye)
    oval(eye,brown,0,0,0,.022,.032,.012)
    oval(eye,dark,0,.004,-.007,.018,.024,.01)
    oval(eye,ivory,-.006,.014,-.016,.006)
    oval(eye,ivory,.008,-.009,-.016,.003)
    oval(head,rose,s*.138,-.057,-.184,.031,.015,.007).rotation.y=-s*.65
    cord(head,hair,.008,[[.052*s,.053,-.224],[.09*s,.067,-.209],[.129*s,.056,-.185]])
    ring(head,rim,s*.093,-.004,-.242,.071,.006).rotation.y=-s*.23
    ring(head,brass,s*.093,-.004,-.246,.07,.0022).rotation.y=-s*.23
    cord(head,rim,.005,[[s*.159,.004,-.225],[s*.197,.009,-.166],[s*.219,.018,0]])
    oval(head,brass,s*.163,.005,-.225,.009)
  }
  cord(head,brass,.004,[[-.023,0,-.255],[0,.009,-.258],[.023,0,-.255]])
  cord(head,brown,.004,[[-.038,-.09,-.215],[-.005,-.1,-.215],[.022,-.096,-.215],[.039,-.085,-.216]])
  oval(head,hair,0,.103,.015,.249,.217,.238)
  oval(head,hair,0,.016,.101,.219,.173,.151)
  for(let layer=0;layer<2;layer++){
    const n=layer?15:19
    for(let i=0;i<n;i++){
      const a=(i/(n-1)-.5)*3.74+layer*.096
      const point=(angle,r,h)=>[r*Math.sin(angle),h,r*Math.cos(angle)+.014]
      const end=(layer?-.042:-.158)+.047*Math.sin(a)**2+.024*Math.cos(8*a+layer)
      const points=[point(a-.59,.078,.273),point(a-.32,.194,.217),point(a-.16,.245,.109),
        point(a,.238,lerpHeight(end)),point(a+.15,.214,end)]
      curl(kit,head,[brown,hair,brown,chestnut,hair][(i+layer*2)%5],points,layer?.062:.057,layer?.033:.029)
    }
  }
  function lerpHeight(y){return .045+.52*y}
  for(let i=-4;i<=4;i++){
    const x=i*.049,h=.063+.047*Math.cos(i*1.8)
    const z=-.245+.092*(i/4)**2
    curl(kit,head,i%3===0?chestnut:brown,[[.094,.268,.036],[x*.6+.08,.296,-.06],[x+.037,.216,z*.86],[x,.147,z],[x-.041,h,z*.96]],.073,.033)
  }
  curl(kit,head,brown,[[.12,.235,.055],[.048,.327,.038],[-.046,.357,.025],[-.124,.331,.016]],.039,.019)
  tailor(head)
  return t=>{
    const wink=t%4.65
    for(const eye of eyes)eye.scale.y=1-.96*Math.max(0,1-Math.abs(wink-3.9)/.093)
  }
}

export function haberdashery(kit,{body,bag,tail,legs,arms,coat,seam,edge,brass,strap,leather,flap,scarf,wool}){
  const {paint,oval,box,ring,cord,profile}=kit
  const linen=paint(0xe5bd7f),auburn=paint(0x813820),thread=paint(0xd39152)
  weave(coat,edge,scarf,flap,leather)
  // Padded hood with a gathered lining, welt edges and little toggles.
  oval(body,coat,0,1.085,.152,.218,.16,.118)
  cord(body,edge,.009,[[-.211,1.081,.182],[-.157,.989,.195],[0,.959,.218],[.16,.995,.19],[.208,1.081,.181]])
  cord(body,seam,.005,[[0,1.205,.234],[0,1.137,.264],[0,1.075,.271],[0,.962,.229]])
  cord(body,leather,.025,[[-.187,1.191,-.113],[-.121,1.063,-.169],[0,.936,-.21],[.108,.818,-.172],[.239,.737,-.045],[.239,.735,.136]])
  cord(body,leather,.027,[[-.156,1.224,.08],[-.123,1.16,.213],[-.031,1.064,.273],[.054,.988,.24],[.117,.94,.168],[.19,.875,.154]])
  cord(body,thread,.003,[[-.163,1.224,.08],[-.13,1.16,.236],[-.044,1.064,.297],[.041,.988,.264],[.104,.94,.193],[.19,.875,.177]])
  cord(body,edge,.009,[[0,.586,-.203],[0,.812,-.175],[0,1.1,-.187],[0,1.185,-.153]])
  for(const s of [-1,1]){
    cord(body,seam,.009,[[.135*s,.603,-.18],[.116*s,.87,-.151],[.134*s,1.13,-.164]])
    cord(body,linen,.007,[[.18*s,1.19,-.108],[.168*s,1.091,-.134],[.177*s,1.021,-.141]])
    oval(body,brass,.177*s,1.018,-.14,.011,.027,.012)
    for(let i=0;i<3;i++){
      oval(body,strap,.078*s,.743+.154*i,-.173,.034,.024,.011)
      oval(body,brass,.078*s,.743+.154*i,-.184,.012)
      box(body,leather,.041*s,.743+.154*i,-.178,.061,.012,.012)
    }
    // Antique piping and saddle stitches on the leather flap.
    for(let i=0;i<6;i++)box(bag,thread,.162*s,.03+i*.015,.097,.003,.009,.003)
    box(bag,brass,s*.12,-.014,.127,.004,.027,.006)
    oval(bag,brass,s*.12,-.083,.115,.007)
    for(let i=0;i<4;i++)oval(bag,strap,s*.12,-.097+i*.014,.115,.0036)
  }
  for(let j=0;j<17;j++)box(bag,linen,(j-8)*.018,.013,.098,.011,.003,.003)
  cord(bag,thread,.003,[[-.163,.012,.087],[-.16,-.089,.078],[-.137,-.116,.075],[.135,-.116,.075],[.16,-.092,.078],[.166,.012,.085]])
  oval(bag,seam,0,.065,.1,.043,.043,.006)
  ring(bag,brass,0,.065,.107,.044,.005)
  for(let i=0;i<4;i++){
    const star=oval(bag,i%2?thread:brass,0,.065,.109,.006,i%2?.024:.036,.004)
    star.rotation.z=i*Math.PI/4
  }
  // Ribbed scarf tails and gold edging.
  for(const end of tail.children){
    const length=end===tail.children[0]?.4:.308
    for(let j=-3;j<=3;j++){
      const x=j*.014
      cord(end,auburn,.0026,[[x,-.04,.023],[x,-length*.49,.034-.0009*j*j],[x,-length+.074,.024]])
    }
    for(const y of [.064,.106])box(end,linen,0,y-length,.028,.107,.004,.007)
    tailor(end)
  }
  for(const {boot,s} of legs){
    const welt=ring(boot,thread,0,.049,-.04,.088,.005)
    welt.scale.y=1.68
    welt.rotation.x=Math.PI/2
    profile(boot,linen,0,0,0,[[.078,.228],[.095,.236],[.095,.267],[.079,.27]])
    ring(boot,strap,0,.219,0,.092,.007).rotation.x=1.571
    box(boot,strap,0,.169,.085,.032,.142,.012)
    oval(boot,brass,0,.19,.095,.009)
    box(boot,brass,s*.086,.145,.006,.012,.04,.045)
    for(let j=0;j<3;j++){
      for(const sign of [-1,1]){
        const y=.114+.031*j
        cord(boot,thread,.004,[[sign*.05,y,-.078],[0,y+.009,-.106+j*.01],[-sign*.05,y+.02,-.077]])
        oval(boot,brass,sign*.05,y,-.076,.006)
      }
    }
    tailor(boot)
  }
  for(const {s,cuff,hand} of arms){
    for(const y of [-.016,.024])ring(cuff,thread,0,y,0,.079,.0035).rotation.x=1.571
    for(let j=0;j<4;j++)oval(hand,leather,.015*s,-.032,-.042+j*.027,.046,.042,.017)
    cord(hand,thread,.003,[[s*.055,.024,-.024],[s*.061,.03,0],[s*.049,.014,.036]])
    tailor(cuff);tailor(hand)
  }
  tailor(bag);tailor(body)
}
