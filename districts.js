// The raw fix never leaves the browser. Load all regions together so the
// requested asset name cannot identify the visitor's city.
const regions=async()=> (await import('./assets/districts.js')).default
function scan(rings,y,x=0){
  const cuts=[]
  let distance=Infinity
  const factor=Math.cos(y*Math.PI/1800000)
  for(const path of rings){
    let i=0,a,b
    function delta(){
      let n=0,shift=0,c
      do{c=path.charCodeAt(i++)-63;n|=(c&31)<<shift;shift+=5}while(c>=32)
      return n&1?~(n>>1):n>>1
    }
    a=delta();b=delta()
    while(i<path.length){
      const u=a+delta(),v=b+delta()
      if((b>y)!==(v>y))cuts.push(a+(u-a)*(y-b)/(v-b))
      const dx=(u-a)*factor,dy=v-b,px=(x-a)*factor,py=y-b
      const t=Math.max(0,Math.min(1,(px*dx+py*dy)/(dx*dx+dy*dy||1)))
      distance=Math.min(distance,Math.hypot(px-dx*t,py-dy*t))
      a=u;b=v
    }
  }
  return {cuts,distance:distance*11.1}
}
function label([,,,,city,county]){
  return city&&city!==county?city+' · '+county:county
}
export async function districtAt({latitude,longitude,accuracy}){
  const x=longitude*1e4,y=latitude*1e4
  if(x<730000||x>1360000||y<30000||y>540000)return
  for(const row of await regions()){
    const [west,south,east,north,,,rings]=row
    if(x<west||x>east||y<south||y>north)continue
    const {cuts,distance}=scan(rings,y,x)
    if(cuts.filter(v=>v>x).length%2){
      return label(row)+(distance<(accuracy||0)+100||accuracy>3000?' 附近':'')
    }
  }
}
// Choose a point within a named district, even when the bbox centre is outside.
export async function districtChoices(query){
  const key=query.replace(/[\s·]/g,'')
  const choices=[]
  for(const row of await regions()){
    const [,south,,north,city,county,rings]=row
    if(![county,city+county,city?.replace(/市$/,'')+county].includes(key))continue
    let span=0,point
    for(const t of [.5,.3,.7]){
      const y=south+(north-south)*t
      const {cuts}=scan(rings,y)
      cuts.sort((a,b)=>a-b)
      for(let i=1;i<cuts.length;i+=2){
        const width=cuts[i]-cuts[i-1]
        if(width>span){
          span=width
          point={longitude:(cuts[i]+cuts[i-1])/20000,latitude:y/10000,name:label(row)}
        }
      }
    }
    if(point)choices.push(point)
  }
  return choices
}
