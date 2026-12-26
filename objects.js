import * as T from './vendor/engine.js'
import {memoryData} from './memories.js'
const $=id=>document.getElementById(id)
function surface(w,h){
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
  return {ctx:canvas.getContext('2d'),map}
}

export function phonograph({model,picks},reduce,toast,remember){
  const disc=model.getObjectByName('Turntable'),arm=model.getObjectByName('Tonearm')
  const {ctx:c,map}=surface(1024,1024)
  const face=new T.Mesh(new T.CircleGeometry(.297,128),new T.MeshStandardMaterial({map,roughness:.31,metalness:.19}))
  face.rotation.x=-Math.PI/2;face.position.y=.0128
  face.userData.kind='music';face.receiveShadow=true
  disc.add(face);picks.push(face)
  // Cut fine grooves and an asymmetric type label so the rotation stays legible.
  c.translate(512,512)
  function circle(r,color,width=0){
    c.beginPath();c.arc(0,0,r,0,2*Math.PI)
    if(width){c.strokeStyle=color;c.lineWidth=width;c.stroke()}
    else{c.fillStyle=color;c.fill()}
  }
  circle(512,'#161521')
  for(let i=194;i<510;i+=3)circle(i,i%5?'#373446':'#16141c',1)
  const g=c.createConicGradient(0,0,0)
  for(const p of [0,.5]){
    g.addColorStop(p,'#c2e6ff00');g.addColorStop(p+.09,'#d4eeff46');g.addColorStop(p+.16,'#cbe3ff00')
  }
  c.fillStyle=g;c.fillRect(-512,-512,1024,1024)
  circle(186,'#bb4b31');circle(175,'#ffe19b',3);circle(159,'#ffe19b',1)
  c.textAlign='center';c.fillStyle='#ffe6af'
  c.font='bold 44px Georgia';c.fillText('NOCTURNE',0,-63)
  c.font='24px Georgia';c.fillText('33 ⅓   •   A',0,104)
  c.font='49px Georgia';c.fillText('✦',-117,18);c.fillText('☽',98,18)
  const label=new T.Mesh(new T.CircleGeometry(.108,96),face.material.clone())
  label.material.map=map.clone();label.material.map.repeat.setScalar(.364)
  label.material.map.offset.setScalar(.318);label.material.map.needsUpdate=true
  label.rotation.x=face.rotation.x;label.position.y=.0205;label.userData.kind='music'
  disc.add(label);picks.push(label)
  let running=!reduce,speed=running?1:0,url='',title=''
  const audio=new Audio()
  let currentFile,retries=0,lastPlayhead=0
  function progress(){
    if(audio.currentTime>0)lastPlayhead=audio.currentTime
    const bar=$('songProgress')
    if(!bar)return
    bar.hidden=!url||!Number.isFinite(audio.duration)||audio.duration<=0
    if(!bar.hidden){
      bar.max=audio.duration
      bar.value=audio.currentTime
    }
  }
  audio.ontimeupdate=audio.ondurationchange=progress
  function refresh(){
    if(!$('motor'))return
    progress()
    $('motor').setAttribute('aria-pressed',String(running))
    $('motor').textContent=running?'Ⅱ　暂停唱片':'▷　转动唱片'
    if(remember)$('rememberSong').hidden=!currentFile
    $('songName').textContent=title||'33 ⅓ RPM　·　黑胶唱片'
  }
  function toggle(){
    running=!running
    if(!running)audio.pause()
    else if(url)audio.play().catch(err=>{if(err.name!=='AbortError'){running=false;refresh();toast('无法播放该音频，请换一个文件')}})
    refresh()
  }
  function unload(){
    retries=lastPlayhead=0;audio.onloadedmetadata=null
    audio.pause();audio.removeAttribute('src');currentFile=null
    if(url.startsWith('blob:'))URL.revokeObjectURL(url)
    audio.load()
    url='';title='';running=false;refresh()
  }
  function load(file){
    unload()
    currentFile=file;title=file.name;url=URL.createObjectURL(file);audio.src=url
    toggle()
  }
  function loadLink(address,name){
    unload()
    title=name;url=address
    audio.crossOrigin='anonymous'
    audio.src=url
    toggle()
  }
  audio.onerror=()=>{
    if(!url.startsWith('/vault/media/'))return
    if(retries++>=1){
      running=false;refresh()
      toast('音乐暂时无法读取，请检查登录和云盘流量')
      return
    }
    const position=lastPlayhead
    audio.onloadedmetadata=()=>{
      audio.onloadedmetadata=null
      if(position&&Number.isFinite(audio.duration))audio.currentTime=Math.min(position,audio.duration)
      if(running)audio.play().catch(()=>{running=false;refresh()})
    }
    audio.src=url+'?renew='+Date.now()
    audio.load()
  }
  audio.onended=()=>{running=false;refresh()}
  function mount(box){
    box.innerHTML='<div id="songName"></div><div class="living-row"><button class="panel-action" id="motor"></button><button class="panel-action" id="chooseSong">选一首歌</button><input id="song" type="file" accept="audio/*" hidden></div><button id="rememberSong" class="panel-action" hidden>把这首歌留在这一天</button><small>选歌可试听，保存后可在时间里重听。</small>'
    if(!remember){
      const motor=$('motor')
      box.replaceChildren($('songName'),motor)
      motor.onclick=toggle
      refresh()
      return
    }
    const seek=document.createElement('input')
    seek.id='songProgress';seek.type='range';seek.min=0;seek.step=.1
    seek.setAttribute('aria-label','播放进度（秒）')
    seek.oninput=()=>{if(Number.isFinite(audio.duration))audio.currentTime=Number(seek.value)}
    $('songName').after(seek)
    $('rememberSong').onclick=()=>remember(currentFile)
    $('motor').onclick=toggle
    $('chooseSong').onclick=()=>$('song').click()
    $('song').onchange=e=>{
      const file=e.target.files[0]
      if(!file)return
      load(file)
    }
    refresh()
  }
  function tick(dt){
    const target=running?1:0
    if(!running&&!speed)return false
    speed=T.MathUtils.damp(speed,target,running?4:3,dt)
    if(Math.abs(target-speed)<.003)speed=target
    disc.rotation.y=(disc.rotation.y-speed*dt*Math.PI*10/9)%(Math.PI*2)
    arm.rotation.y=.28-.408*speed
    arm.position.y=1.57+.024*(1-speed)
    return true
  }
  tick(0)
  if(!running){arm.rotation.y=.28;arm.position.y=1.594}
  return {mount,tick,toggle,load,loadLink,unload}
}

const cols=52,rows=12,W=.416,H=.542
// Integrate unit tangents along the paper, keeping each strip's arc length fixed.
export function bend(geometry,t){
  const p=geometry.attributes.position
  const lift=Math.sin(Math.PI*t)
  for(let j=0;j<=rows;j++){
    const v=j/rows
    let x=0,y=0
    for(let i=0;i<=cols;i++){
      if(i){
        const u=(i-.5)/cols
        const a=.085+(Math.PI-.17)*t+lift*(.75-1.5*u+.21*(v-.5))
        x+=Math.cos(a)*W/cols;y+=Math.sin(a)*W/cols
      }
      p.setXYZ(j*(cols+1)+i,x,y,(v-.5)*H)
    }
  }
  p.needsUpdate=true;geometry.computeVertexNormals()
}
export function makeSpreads(notes,scoped=false){
  const list=[]
  const samples=['diary','travel','books','film','music'].map(k=>({...memoryData[k],sample:true}))
  for(const n of (scoped?notes:[...notes,...samples])){
    const lines=[]
    for(const para of (n.text??n.copy).split('\n')){
      let line='',width=0
      for(const ch of para){
        const w=/[ -~]/.test(ch) ? .63 : 1
        if(width+w>11){lines.push(line);width=0;line=''}
        line+=ch;width+=w
      }
      lines.push(line)
    }
    for(let i=0;i<lines.length;i+=20){
      const page=lines.slice(i,i+20)
      const split=Math.min(10,Math.ceil(page.length/2))
      list.push({n,left:page.slice(0,split),right:page.slice(split),part:i/20})
    }
  }
  return list
}
function ink(surface,spread,left,index){
  const {ctx:c,map}=surface,{n,part}=spread
  const grad=c.createLinearGradient(0,0,720,0)
  for(const [p,color] of [[0,'#b49369'],[.07,'#f4e3be'],[.5,'#fff2d1'],[1,'#f9eaca']])
    grad.addColorStop(left?1-p:p,color)
  c.fillStyle=grad;c.fillRect(0,0,720,940)
  c.strokeStyle='#a5746999';c.lineWidth=1.6
  for(let i=0;i<11;i++){
    c.beginPath();c.moveTo(66,164+61*i);c.lineTo(655,164+61*i);c.stroke()
  }
  c.fillStyle='#843d27';c.font='bold 38px KaiTi, STKaiti, serif'
  c.fillText(left?n.date+(n.sample?'   ·   示例':''):part?'续页':n.name||'时光小屋   ✧',72,116,565)
  c.fillStyle='#291b18';c.font='bold 49px KaiTi, STKaiti, serif'
  ;(left?spread.left:spread.right).forEach((line,i)=>c.fillText(line,76,215+i*61,565))
  c.fillStyle='#93492e';c.font='italic 29px Georgia'
  c.fillText('—  '+(index*2+(left?1:2))+'  —',310,862)
  map.needsUpdate=true
}
export function journal({model,picks},notes,reduce,sound){
  let spreads=makeSpreads(notes),index=0,turn=null,dirty=true
  const root=model.getObjectByName('diary')
  function leaf(back=false){
    const geo=new T.PlaneGeometry(W,H,cols,rows)
    const paper=surface(720,940)
    if(back){
      const uv=geo.attributes.uv
      for(let i=0;i<uv.count;i++)uv.setX(i,1-uv.getX(i))
    }
    const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({map:paper.map,envMapIntensity:.085,color:0xd9d1c7,side:back?T.BackSide:T.FrontSide,roughness:.87}))
    mesh.position.set(.046,1.003,.063)
    mesh.userData.kind='diary';mesh.frustumCulled=false;mesh.receiveShadow=true
    root.add(mesh)
    return {mesh,paper,geo}
  }
  const left=leaf(true),right=leaf(),front=leaf(),back=leaf(true)
  for(const l of [left,right]){
    l.mesh.userData.page=l===left?-1:1;picks.push(l.mesh)
    bend(l.geo,l===left?1:0)
  }
  for(const l of [front,back]){l.mesh.visible=false;l.mesh.position.y+=.0015}
  function paint(l,i){ink(l.paper,spreads[i],l===left||l===back,i)}
  function refresh(){
    if(!$('spread'))return
    $('spread').textContent=(index+1)+' / '+spreads.length
    $('prevLeaf').disabled=!!turn||index===0
    $('nextLeaf').disabled=!!turn||index===spreads.length-1
    const {n,part}=spreads[index]
    $('paperDate').textContent=(n.sample?'示例　':'')+n.date+(part?'　·　续页':'')
    $('paperHeading').textContent=n.name||'我的日记'
    $('notes').textContent=n.text??n.copy
  }
  function finish(i){
    turn=null;index=i
    front.mesh.visible=back.mesh.visible=false
    paint(left,i);paint(right,i);refresh();dirty=true
  }
  function flip(dir){
    const to=index+dir
    if(turn||!spreads[to])return
    if(reduce)return finish(to)
    sound.flip()
    turn={dir,to,elapsed:0}
    paint(front,Math.min(index,to));paint(back,Math.max(index,to))
    paint(dir>0?right:left,to)
    front.mesh.visible=back.mesh.visible=true
    refresh()
  }
  function tick(dt){
    if(!turn){const changed=dirty;dirty=false;return changed}
    turn.elapsed+=dt
    const t=Math.min(1,turn.elapsed/1.08)
    if(t===1){finish(turn.to);return true}
    const r=t*t*(3-2*t)
    for(const l of [front,back])bend(l.geo,turn.dir>0?r:1-r)
    return true
  }
  function mount(box){
    box.innerHTML='<div class="living-row book-nav"><button id="prevLeaf">‹　上一页</button><output id="spread"></output><button id="nextLeaf">下一页　›</button></div><div class="panel-rule"></div><span class="panel-date" id="paperDate"></span><h3 id="paperHeading"></h3><p id="notes"></p>'
    $('prevLeaf').onclick=()=>flip(-1);$('nextLeaf').onclick=()=>flip(1);refresh()
  }
  finish(0)
  return {mount,flip,tick,reset(notes,day){spreads=makeSpreads(day&&!notes.length?[{date:day,text:"这一天还没有写日记。"}]:notes,!!day);finish(0)}}
}
