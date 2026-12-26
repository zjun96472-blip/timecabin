import * as T from './vendor/engine.js'
import {palette,profiles,instances} from './alpine-data.js'

// Seamless octave noise. The same relief drives the diffuse and bump maps.
function surface(wood){
  const size=512,pixels=new Uint8Array(size*size*4)
  let seed=11813
  const rnd=()=>((seed=(seed*16807)%2147483647)/2147483647)
  const lattice=Float32Array.from({length:65536},()=>rnd()-.5)
  function n(u,v,w,h){
    u*=w;v*=h
    const x=Math.floor(u),y=Math.floor(v)
    u-=x;v-=y;u=u*u*(3-2*u);v=v*v*(3-2*v)
    const a=x&(w-1),b=(x+1)&(w-1),c=(y&(h-1))*256,d=((y+1)&(h-1))*256
    return (lattice[c+a]*(1-u)+lattice[c+b]*u)*(1-v)+(lattice[d+a]*(1-u)+lattice[d+b]*u)*v
  }
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const u=i/size,v=j/size,k=(j*size+i)*4
    const coarse=n(u,v,4,4),mid=n(u,v,16,16)
    let tone
    if(wood){
      const r=Math.hypot((u-.41)*2.65,v-.57)
      const knot=Math.exp(-r*r*32)
      const a=v+.059*coarse+.005*mid+.06*knot*Math.sin(14*(v-.57))
      const rings=Math.sin(a*188.496+4*n(u,a,4,32)+knot*5)
      tone=207+32*coarse+54*n(u,a,8,128)+43*n(u,a,32,256)+12*rings-30*Math.pow(Math.max(0,rings),9)-knot*42
    }else{
      const strata=n(u+.047*mid,v+.04*coarse,32,64)
      tone=203+53*coarse+43*mid+39*strata+45*n(u,v,128,128)-26*Math.exp(-Math.abs(strata)*36)
    }
    const c=Math.min(255,tone+(rnd()-.5)*26)
    pixels[k]=pixels[k+1]=pixels[k+2]=c;pixels[k+3]=255
  }
  const map=new T.DataTexture(pixels,size,size)
  map.wrapS=map.wrapT=T.RepeatWrapping;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
  map.generateMipmaps=true;map.anisotropy=4;map.needsUpdate=true
  return map
}
export function alpineLodge(scene,kit){
  const wood=surface(true),stone=surface(false)
  const groups=[
    [['walnut','cedar','oak','heartwood'],{map:wood,bumpMap:wood,bumpScale:.028,roughness:.74}],
    [['granite','mortar','shale','clay','spruce'],{map:stone,bumpMap:stone,bumpScale:.07,roughness:.94}],
    [['slate'],{map:stone,bumpMap:stone,bumpScale:.036,roughness:.64}],
    [['copper','lead','iron'],{metalness:.38,roughness:.47}],
    [['bulb'],null]
  ]
  // Bake the transforms once, so all shingles, planks and fittings take five draws.
  for(const [names,props] of groups){
    const parts=instances.filter(row=>names.includes(row[1]))
    let count=0,indices=0
    for(const [id] of parts){count+=profiles[id][0].length/3;indices+=profiles[id][3].length}
    const pos=new Float32Array(count*3),nor=new Float32Array(count*3),col=new Float32Array(count*3)
    const uv=new Float32Array(count*2),index=new (count>65535?Uint32Array:Uint16Array)(indices)
    let base=0,cursor=0
    for(const [id,key,shade,a,b,c,x,d,e,f,y,g,h,i,z] of parts){
      const [coords,normals,tex,faces]=profiles[id]
      const color=new T.Color('#'+palette[key]).multiplyScalar(shade)
      const uoff=(base%113)/113,voff=(base%229)/229
      for(let k=0;k<coords.length;k+=3){
        const p=base*3+k,t=(base+k/3)*2
        const X=coords[k],Y=coords[k+1],Z=coords[k+2]
        const nx=normals[k],ny=normals[k+1],nz=normals[k+2]
        pos[p]=a*X+b*Y+c*Z+x;pos[p+1]=d*X+e*Y+f*Z+y;pos[p+2]=g*X+h*Y+i*Z+z
        nor[p]=a*nx+b*ny+c*nz;nor[p+1]=d*nx+e*ny+f*nz;nor[p+2]=g*nx+h*ny+i*nz
        uv[t]=tex[k/3*2]+uoff;uv[t+1]=tex[k/3*2+1]+voff
        color.toArray(col,p)
      }
      for(const idx of faces)index[cursor++]=idx+base
      base+=coords.length/3
      if(!props)kit.glow(x,y,z+.04,.54,.61)
    }
    const geo=new T.BufferGeometry()
    for(const [name,array,dim] of [['position',pos,3],['normal',nor,3],['color',col,3],['uv',uv,2]])
      geo.setAttribute(name,new T.BufferAttribute(array,dim))
    geo.setIndex(new T.BufferAttribute(index,1))
    const mesh=new T.Mesh(geo,props?new T.MeshStandardMaterial({...props,vertexColors:true}):kit.flame)
    mesh.castShadow=mesh.receiveShadow=!!props
    // Cut through the solid core, clapboards and rails at the front jamb.
    if(names[0]==='walnut'){
      mesh.material.onBeforeCompile=shader=>{
        shader.vertexShader='varying vec3 cabinPos;\n'+shader.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\n cabinPos=position;')
        shader.fragmentShader='varying vec3 cabinPos;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',
          '#include <clipping_planes_fragment>\n if(cabinPos.z>2.68 && cabinPos.z<3.10 && abs(cabinPos.x+.65)<.702 && cabinPos.y>.457 && cabinPos.y<2.778)discard;')
      }
    }
    mesh.name='Alpine / '+names[0];scene.add(mesh)
  }
  kit.stone.map=kit.stone.bumpMap=stone;kit.stone.bumpScale=.056
}

