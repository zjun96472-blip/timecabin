import * as T from './vendor/engine.js'

// A single media object per collection, held just in front of its room.
export function keepsakes(root,moment,albums,tools){
  const objects=[],maps=[],materials=[],geometries=[]
  let alive=true
  function piece(parent,g,color,map){
    const m=new T.MeshBasicMaterial({color,map:map||null,toneMapped:false})
    materials.push(m);geometries.push(g)
    const o=new T.Mesh(g,m)
    parent.add(o)
    return o
  }
  const kinds=['diary','music','travel','film','books'].filter(k=>moment.notes.some(n=>n.kind===k))
  function paper(kind,item){
    const canvas=document.createElement('canvas')
    canvas.width=512;canvas.height=592
    const c=canvas.getContext('2d'),photo=kind==='travel'&&albums.source(item),film=kind==='film'
    const texture=new T.CanvasTexture(canvas)
    texture.anisotropy=8;texture.colorSpace=T.SRGBColorSpace;maps.push(texture)
    c.fillStyle=film?'#26232b':'#ffebc5';c.fillRect(0,0,512,592)
    c.fillStyle=film?'#ffe5ba':'#673916'
    c.font='italic 34px Georgia'
    if(photo){
      c.fillText(moment.date,32,549)
      c.font='bold 30px KaiTi,serif';c.fillText('✧',444,549)
      const img=new Image()
      img.onload=()=>{
        if(!alive)return
        const s=Math.max(464/img.width,460/img.height)
        c.beginPath();c.rect(24,24,464,460);c.clip()
        c.drawImage(img,256-img.width*s/2,254-img.height*s/2,img.width*s,img.height*s)
        texture.needsUpdate=true
      }
      img.src=photo
    }else{
      c.fillText(moment.date,47,84)
      c.font='bold 40px KaiTi,serif'
      const content=Array.from((item.name?item.name+'  ':'')+(item.text||''))
      for(let i=0;i<7;i++){
        c.fillText(content.slice(i*10,i*10+10).join(''),48,162+i*57,418)
        c.fillStyle=film?'#ffe8c981':'#b6956e';c.fillRect(43,175+i*57,425,2)
        c.fillStyle=film?'#ffe7ca':'#45281f'
      }
      if(film)for(let i=0;i<15;i++)for(const x of [8,484])c.fillRect(x,i*40+7,18,23)
      c.fillStyle='#ba5231';c.fillRect(396,0,37,92)
    }
    return texture
  }
  function vinyl(group){
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=768
    const ctx=canvas.getContext('2d')
    ctx.translate(384,384)
    function circle(radius,color,width=0){
      ctx.beginPath();ctx.arc(0,0,radius,0,Math.PI*2)
      if(width){ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke()}
      else{ctx.fillStyle=color;ctx.fill()}
    }
    circle(390,'#111222')
    for(let i=150;i<=381;i+=5)circle(i,'#565266',2)
    const shine=ctx.createConicGradient(.2,0,0)
    for(const p of [0,.5]){
      shine.addColorStop(p,'#c1e9ff00');shine.addColorStop(p+.072,'#ebefff80');shine.addColorStop(p+.19,'#d9eaff00')
    }
    ctx.fillStyle=shine;ctx.fillRect(-384,-384,768,768)
    circle(379,'#ffdc96',8);circle(139,'#b34327');circle(123,'#ffc883',6)
    ctx.textAlign='center';ctx.font='bold 27px Georgia';ctx.fillStyle='#ffdd9e';ctx.fillText('NOCTURNE',0,-47)
    ctx.fillText('✦',0,81);circle(17,'#ffd195')
    const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;maps.push(texture)
    const o=piece(group,new T.CylinderGeometry(.965,.965,.067,80),0x201622)
    o.rotation.x=Math.PI/2
    const disc=piece(group,new T.CircleGeometry(.97,80),0xffffff,texture)
    disc.position.z=.035;group.userData.disc=disc
  }
  const locations=[[-4.59,1.51,3.86],[5.26,2.26,3.15],[-4.48,3.92,2.57],[4.9,4.41,2.3],[.2,4.43,1.2]]
  kinds.forEach((kind,i)=>{
    const notes=moment.notes.filter(n=>n.kind===kind)
    const item=notes.find(n=>n.thumb||n.photo)||notes[0]
    const k=kind==='music'?1:kind==='travel'?2:kind==='diary'?0:kind==='books'&&kinds.includes('diary')?4:kind==='film'&&kinds.includes('music')?3:kind==='film'?1:0
    const o=new T.Group(),[x,y,z]=locations[k]
    o.position.set(x,y,z)
    o.userData={kind,y}
    o.rotation.set(-.21,x<0?.49:-.18,x<0?.135:-.13)
    if(kind==='music')vinyl(o)
    else{
      const board=piece(o,new T.BoxGeometry(1.44,1.667,.051),0xdcb77c)
      if(kind==='books')board.scale.z=3.8
      const face=piece(o,new T.PlaneGeometry(1.435,1.662),0xffffff,paper(kind,item))
      face.position.z=.026*board.scale.z
    }
    const glow=new T.SpriteMaterial({map:tools.glow,color:0xffb55a,depthWrite:false,blending:T.AdditiveBlending,opacity:.72,toneMapped:false})
    materials.push(glow)
    const sprite=new T.Sprite(glow)
    sprite.position.z=-.19;sprite.scale.setScalar(3.62);o.add(sprite)
    for(const mesh of o.children)if(mesh.isMesh)mesh.userData.artifact=kind
    root.add(o);objects.push(o)
  })
  return {
    objects,
    tick(t,selected,width){
      for(const [i,o] of objects.entries()){
        o.visible=selected&&width>740
        if(!o.visible)continue
        o.position.y=o.userData.y+.073*Math.sin(t*1.03+i*2.14)
        if(o.userData.disc)o.userData.disc.rotation.z=-t*.32
      }
    },
    dispose(){
      alive=false
      for(const disposable of [...geometries,...maps,...materials])disposable.dispose()
      objects.forEach(o=>o.removeFromParent())
    }
  }
}
