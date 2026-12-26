import {guest} from './tour.js'
import * as T from './vendor/engine.js'

const red='#a23d26',ink='#342825',ivory='#fff0ce',gold='#ebba68'
const week='日一二三四五六'
function pen(c){
  function text(s,x,y,size,color,align='center',width=890,weight=500){
    c.fillStyle=color
    c.font=weight+' '+size+'px Georgia,"Songti SC","Microsoft YaHei",serif'
    c.textAlign=align;c.textBaseline='middle'
    c.fillText(s,x,y,width)
  }
  function dot(x,y,r,color){
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()
  }
  function line(x,y,u,v,color,w=2){
    c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
  }
  return {text,dot,line}
}
function landscape(c,h,night){
  const {dot,line}=pen(c)
  const sky=c.createLinearGradient(0,0,0,h)
  sky.addColorStop(0,night?'#122d3b':'#65232a')
  sky.addColorStop(1,night?'#548c88':'#f0ad67')
  c.fillStyle=sky;c.fillRect(0,0,960,h)
  dot(night?562:747,h*.48,77,'#ffda83')
  if(night)dot(592,h*.43,68,'#244958')
  for(let i=0;i<36;i++)dot((139*i+11)%960,(i*71+59)%(h*.53),i%4+1,'#ffebbc99')
  const colors=night?['#326565','#20444c','#102d37']:['#ae5134','#742931','#391e28']
  colors.forEach((color,i)=>{
    c.fillStyle=color;c.beginPath();c.moveTo(0,h)
    for(let x=0;x<=960;x+=3){
      const t=x+150*i
      const y=h*(.66+.11*i+.076*Math.sin(t/72)+.047*Math.sin(t/31)+.018*Math.sin(t/7)+.008*Math.sin(t*.83))
      c.lineTo(x,y)
    }
    c.lineTo(960,h);c.fill()
  })
  for(let i=0;i<42;i++){
    const x=960-i*11,hill=45+Math.sin(i*1.89)*24+Math.sin(i*.3)*23+(x-520)*.31
    line(x,h,x,h-hill,colors[2],3)
    for(let j=0;j<5;j++){
      const y=h-hill+j*hill*.16,w=hill*(.06+j*.019)
      c.beginPath();c.moveTo(x,y);c.lineTo(x-w,y+hill*.39);c.lineTo(x+w,y+hill*.39);c.fill()
    }
  }
}
function calendar(c,date){
  const {text,line,dot}=pen(c)
  const y=date.getFullYear(),m=date.getMonth(),d=date.getDate()
  const first=new Date(y,m,1).getDay(),count=new Date(y,m+1,0).getDate()
  const paper=c.createLinearGradient(0,400,0,1440)
  paper.addColorStop(0,'#f2d3a1');paper.addColorStop(.16,'#fff1d5');paper.addColorStop(1,'#eed6ac')
  c.fillStyle=paper;c.fillRect(0,0,960,1440)
  landscape(c,420,false)
  text(String(m+1).padStart(2,'0'),64,218,202,ivory,'left',270,600)
  text('月',338,259,58,ivory)
  text(y+' 年',67,359,43,ivory,'left')
  text('星期'+week[date.getDay()],892,359,41,ivory,'right')
  const x=i=>111+(i%7)*123
  for(let i=0;i<7;i++)text(week[i],x(i),505,45,i===0||i===6?red:ink)
  line(54,561,906,561,'#aa713e',3)
  const rows=Math.ceil((count+first)/7),step=745/rows
  for(let j=1;j<rows;j++)line(54,561+j*step,906,561+j*step,'#bc91684d')
  for(let i=0;i<count;i++){
    const slot=i+first,a=x(slot),b=561+(Math.floor(slot/7)+.5)*step
    if(i+1===d){
      dot(a,b,53,red);dot(a,b,49,'#ecc183');dot(a,b,46,red)
    }
    text(i+1,a,b+2,57,i+1===d?ivory:slot%7===0||slot%7===6?red:ink,'center',106,600)
  }
  line(64,1370,325,1370,'#af8255');line(635,1370,896,1370,'#af8255')
  text('时 光 小 屋',480,1370,37,'#88512f')
}
function symbol(c,code,x,y){
  const {dot,line}=pen(c)
  c.save();c.translate(x,y);c.lineCap='round'
  if(code<=2){
    if(code)c.translate(-14,-14)
    for(let i=0;i<8;i++){c.rotate(Math.PI/4);line(0,34,0,47,gold,6)}
    dot(0,0,25,gold)
    if(code)c.translate(14,14)
  }
  if(code){
    c.fillStyle='#d2e5dd'
    c.beginPath();c.moveTo(-26,12);c.bezierCurveTo(-61,8,-50,-28,-26,-26)
    c.bezierCurveTo(-23,-62,27,-60,28,-22);c.bezierCurveTo(57,-23,56,12,29,12);c.fill()
  }
  if(code===45||code===48){
    for(let a=0;a<2;a++)line(-31,25+a*14,31,25+a*14,'#c9dbd3',5)
  }else if(code>=95){
    c.fillStyle=gold;c.fill(new Path2D('M-3 4 L-17 36 L-3 36 L-8 57 L21 23 L6 23 L16 4Z'))
  }else if(code>=51){
    for(const dx of [-24,0,24]){
      if([71,73,75,77,85,86].includes(code))dot(dx,dx?28:42,6,ivory)
      else line(dx,24,dx-8,44,'#93d7ff',7)
    }
  }
  c.restore()
}
const deviceDate=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
export function outlook(value,now){
  if(!value||now.getTime()-value.at>3600000)return []
  let today=deviceDate(now)
  if(value.zone)try{
    today=new Intl.DateTimeFormat('sv-SE',{timeZone:value.zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(now)
  }catch{}
  return value.days.filter(d=>d.date>=today).slice(0,5).map(d=>{
    const date=new Date(d.date+'T12:00:00')
    return {...d,weekday:d.date===today?'今天':'周'+week[date.getDay()],short:(date.getMonth()+1)+'/'+date.getDate()}
  })
}
function forecast(c,value,now,past){
  const {text,line}=pen(c)
  const days=outlook(value,now)
  c.fillStyle='#102d37';c.fillRect(0,0,960,1440)
  landscape(c,days.length?356:750,true)
  text('天气预报',67,144,84,ivory,'left',530,600)
  text(value?.place||'时 光 小 屋',66,273,56,gold,'left',824)
  if(Number.isFinite(value?.temperature)&&now-value.at<=3600000)text(Math.round(value.temperature)+'°C',890,144,73,ivory,'right',255)
  if(days.length){
    text('日期',130,409,35,gold);text('天气',467,409,35,gold)
    text('最低 / 最高 °C',755,409,35,gold)
    days.forEach((d,i)=>{
      const y=542+i*169
      line(56,y-83,904,y-83,i?'#86a79466':'#cfac70',i?2:3)
      text(d.weekday,130,y-23,48,i?ivory:gold)
      text(d.short,130,y+35,42,'#abcdc5')
      symbol(c,d.code,309,y)
      text(d.label,473,y,52,ivory,'center',181)
      text(d.lo+'°',714,y,56,'#a5d9eb','right',121)
      text('/',750,y,47,'#86a794')
      text(d.hi+'°',786,y,56,gold,'left',120)
    })
    line(56,1304,904,1304,'#cfac70',3)
    text(new Date(value.at).toTimeString().slice(0,5)+' 更新',65,1368,36,ivory,'left')
    text('Open-Meteo',895,1368,39,gold,'right')
  }else{
    text(past?'往日光景':value?'暂无预报':'未同步天气',480,900,67,ivory)
    line(305,998,655,998,gold)
    text(past?'回到现在查看预报':value?'等待下一次更新':'点击右上角时间',480,1100,44,ivory)
    if(!value&&!past)text(guest?'选择城市查看预报':'允许定位或选择城市',480,1193,44,gold)
  }
}

// Mount over the existing prints in the study. The paper is a live canvas
// on a separate plane, so no geometry or textures are allocated per frame.
export function wallAlmanac({scene,picks,model}){
  const wood=model.getObjectByName('West').children.find(m=>m.material?.name==='walnut')?.material
    ||new T.MeshStandardMaterial({color:0x722e1d})
  const metal=new T.MeshStandardMaterial({color:0xe4af60,metalness:.81,roughness:.32})
  const edges=new T.MeshStandardMaterial({color:0xe3c294})
  const box=new T.BoxGeometry(),ring=new T.TorusGeometry(.035,.007,8,24)
  const views={}
  function mount(kind,side){
    const group=new T.Group()
    const z=side===1 ? .83 : -.30
    group.position.set(side*4.19,2.78,z)
    group.rotation.y=-side*Math.PI/2
    scene.add(group)
    views[kind]=[[side*2.4,2.78,z],[side*4.12,2.78,z]]
    function add(geometry,material,x,y,z){
      const mesh=new T.Mesh(geometry,material)
      mesh.position.set(x,y,z);mesh.userData.kind=kind
      group.add(mesh);picks.push(mesh)
      return mesh
    }
    function block(mat,x,y,z,w,h,d){
      add(box,mat,x,y,z).scale.set(w,h,d)
    }
    block(wood,0,0,0,1.05,1.62,.075)
    for(const s of [-1,1]){
      block(wood,s*.5,0,.05,.06,1.62,.06)
      block(wood,0,s*.78,.05,1,.06,.06)
      block(metal,s*.465,0,.058,.012,1.5,.018)
      block(metal,0,s*.745,.058,.94,.012,.018)
    }
    const paper=kind==='calendar'
    block(paper?edges:metal,0,0,.046,.91,1.366,.016)
    if(paper){
      for(const x of [-.34,-.24,.24,.34])add(ring,metal,x,.689,.06).rotation.y=Math.PI/2
    }else{
      for(const y of [-.715,.715])block(metal,0,y,.064,.026,.026,.012)
    }
    const canvas=document.createElement('canvas')
    canvas.width=960;canvas.height=1440
    const map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
    const material=new T.MeshStandardMaterial({map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.55,roughness:.91,color:0x968579})
    add(new T.PlaneGeometry(.90,1.35),material,0,0,.055)
    return (...args)=>{
      ;(paper?calendar:forecast)(canvas.getContext('2d'),...args)
      map.needsUpdate=true
    }
  }
  const paintMonth=mount('calendar',-1),paintWeather=mount('forecast',1)
  let lastKey='',lastDay='',lastReport,lastMinute
  return {views,tick(day,value){
    const minute=Math.floor(Date.now()/60000)
    if(lastMinute===minute&&lastDay===day?.date&&lastReport===value)return false
    const switched=lastDay!==day?.date
    lastMinute=minute;lastDay=day?.date
    const now=new Date(),date=lastDay?new Date(lastDay.replaceAll('.','-')+'T12:00:00'):now
    const key=deviceDate(date)
    const changed=key!==lastKey||lastReport!==value||switched||!!value
    if(key!==lastKey)paintMonth(date)
    if(changed)paintWeather(value,now,!!lastDay)
    lastKey=key;lastReport=value
    return changed
  }}
}
