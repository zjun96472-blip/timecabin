import * as T from './vendor/engine.js'

// A single flat face between two narrow moulded edges. The dark bevel under
// each course gives the joints depth even away from the porch lights.
function mould(){
  const geo=new T.BoxGeometry(1,1,1,3,3,3)
  const {position:p,normal:n}=geo.attributes
  const v=new T.Vector3(),dir=v.clone(),colors=[]
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i)
    for(const k of ['x','y','z']){
      const edge=Math.abs(v[k])>.4
      dir[k]=edge?Math.sign(v[k]):0
      v[k]=Math.sign(v[k])*.455
    }
    dir.normalize()
    v.addScaledVector(dir,.045)
    p.setXYZ(i,v.x,v.y,v.z)
    n.setXYZ(i,dir.x,dir.y,dir.z)
    const shade=v.y<-.44?.78:1
    colors.push(shade,shade,shade)
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  return geo
}
function button(){
  const shape=[[1.04,0],[1,.16],[1,.83],[.97,.95],[.9,1],[0,1]]
  const geo=new T.LatheGeometry(shape.map(([r,y])=>new T.Vector2(r,y)),16)
  const colors=[]
  for(let i=0;i<geo.attributes.position.count;i++){
    const y=geo.attributes.position.getY(i)
    const shade=y<.1?.38:y<.2?.68:1
    colors.push(shade,shade,shade)
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  return geo
}
export function bricks(parent){
  const cube=mould(),stud=button()
  const plastic=new T.MeshStandardMaterial({vertexColors:true,roughness:.34,metalness:.025,envMapIntensity:.32})
  const batches=new Map(),dummy=new T.Object3D()
  let frame=new T.Matrix4()
  function local(x,y,z,rotation,draw){
    const prev=frame
    frame=prev.clone().multiply(new T.Matrix4().makeRotationY(rotation).setPosition(x,y,z))
    draw()
    frame=prev
  }
  function place(geo,c,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    if(!batches.has(geo))batches.set(geo,[])
    dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz);dummy.scale.set(w,h,d)
    dummy.updateMatrix()
    batches.get(geo).push([frame.clone().multiply(dummy.matrix),new T.Color(c)])
  }
  const block=(...args)=>place(cube,...args)
  function peg(c,x,y,z,r=.106,h=.073,rx=0,rz=0){
    place(stud,c,x,y,z,r,h,r,rx,0,rz)
  }
  const pin=(c,x,y,z,r=.101,h=.064,side=1)=>peg(c,x,y,z,r,h,side*Math.PI/2)
  function finish(){
    for(const [geo,entries] of batches){
      const mesh=new T.InstancedMesh(geo,plastic,entries.length)
      entries.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)})
      mesh.castShadow=mesh.receiveShadow=true
      mesh.name=geo===cube?'积木砖':'连接凸点'
      parent.add(mesh)
    }
    batches.clear()
  }
  return {local,block,peg,pin,finish}
}
