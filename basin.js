import * as T from './vendor/engine.js'
import {basin} from './alpine-data.js'
const tau=Math.PI*2,water=-3.9
export function watershed(scene,atmosphere){
  const [segments,rows,str]=basin,cols=rows+1
  const bytes=Uint8Array.from(atob(str),c=>c.charCodeAt(0))
  const field=new DataView(bytes.buffer)
  const points=new Float32Array(segments*cols*3),indices=new Uint32Array(segments*rows*6)
  let offset=0
  for(let i=0;i<segments;i++){
    const a=tau*i/segments
    const coast=field.getUint16(offset,true)/500;offset+=2
    for(let j=0;j<=rows;j++){
      const r=coast-3+(174-coast)*Math.pow(j/rows,1.24)
      const y=field.getUint16(offset,true)/1000-8;offset+=2
      const k=i*cols+j,next=((i+1)%segments)*cols+j
      points[3*k]=r*Math.sin(a);points[3*k+1]=y;points[3*k+2]=-r*Math.cos(a)
      if(j)indices.set([k-1,next-1,next,k-1,next,k],6*(i*rows+j-1))
    }
  }
  const terrain=new T.BufferGeometry()
  terrain.setAttribute('position',new T.BufferAttribute(points,3))
  terrain.setIndex(new T.BufferAttribute(indices,1));terrain.computeVertexNormals()
  const range=new T.Mesh(terrain,new T.ShaderMaterial({
    vertexShader:`varying vec3 world,N;
      void main(){world=position;N=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      varying vec3 world,N;
      ${atmosphere}
      void main(){
        if(world.y< -4.05)discard;
        float radius=length(world.xz), height=world.y+3.9;
        vec3 normal=normalize(N);
        vec2 rock=vec2(world.x-.68*world.z+.34*height,height+.18*world.x+.24*world.z);
        float fault=nebula(rock*.29+.12*world.xz);
        float crags=nebula(vec2(rock.x*1.63,rock.y*.74)+vec2(fault*3.,fault));
        float stria=n(world.xz*2.1+rock.y*3.);
        float diffuse=clamp(dot(normal,normalize(vec3(-.78,.45,-.39))),0.,1.);
        float cold=smoothstep(82.,142.,radius);
        vec3 rockCol=mix(vec3(.055,.105,.157),vec3(.198,.267,.391),diffuse);
        rockCol*=.59+.57*crags+.22*stria;
        float snowline=14.8+4.7*(fault-.5)+1.65*sin(.12*world.z);
        float shelf=normal.y+1.13*(crags-.5)+.33*(stria-.5);
        float snow=smoothstep(snowline-4.,snowline+4.,height)*smoothstep(.24,.76,shelf+.016*(height-19.));
        vec3 ice=mix(vec3(.276,.371,.518),vec3(.646,.769,.887),diffuse)*(.81+.33*crags);
        vec3 base=mix(rockCol,ice,snow);
        float alpine=smoothstep(5.,14.,height+4.*(crags-.55));
        vec3 pine=mix(vec3(.024,.072,.09),vec3(.071,.151,.177),diffuse)*(.49+fault*.48+.42*stria);
        base=mix(pine,base,alpine);
        float shore=1.-smoothstep(.12,.96,height);
        base=mix(base,vec3(.125,.173,.204)*(.39+.58*stria+.4*diffuse),shore);
        float mist=exp(-abs(height-4.-3.*fault)*.29)*smoothstep(52.,102.,radius);
        float haze=clamp(.025+smoothstep(41.,157.,radius)*.48+mist*.42,0.,.71);
        vec3 air=mix(vec3(.22,.313,.439),vec3(.333,.442,.607),cold);
        gl_FragColor=vec4(mix(base,air,haze),1.);
      }`
  }))
  // A second camera sees only this static catchment, never the cabin or the UI.
  scene.add(range);range.layers.enable(1)
  let seed=417
  const rnd=()=>((seed=seed*16807%2147483647)/2147483647)
  const xyz=[],colors=[],crowns=[]
  for(let i=0;i<15500;i++){
    const a=Math.floor(rnd()*segments),k=Math.floor(6+rnd()**1.44*35)
    const spread=rnd(),l=rnd()*(1-spread)
    const base=(a*cols+k)*3,next=(((a+1)%segments)*cols+k)*3
    const at=d=>points[base+d]*(1-spread-l)+points[next+d]*spread+points[base+d+3]*l
    const x=at(0),y=at(1)-.13,z=at(2)
    const density=.68+.23*Math.sin(x*.45+z*.2)+.19*Math.cos(z*.62-x*.19)
    if(y<water+.16||y>6.4||rnd()>density)continue
    const h=(.39+rnd()**2*1.69)*(.69+.44*density),w=h*(.12+.108*rnd())
    const shade=(.4+.6*rnd())*(.86+.23*Math.sin(x*.17))+.3*k/41
    const cs=Math.cos(tau*a/segments),sn=Math.sin(tau*a/segments)
    for(let j=0;j<4;j++){
      const top=h*(.426+j*.194),lo=h*(j*.21-.054),dx=cs*w*(1-.203*j),dz=sn*w*(1-.203*j)
      xyz.push(x-dx,y+lo,z-dz,x+dx,y+lo,z+dz,x,y+top,z)
      colors.push(shade*.53,shade*.77,shade*.93)
      crowns.push(-1,0,1,0,0,1)
    }
  }
  const forest=new T.BufferGeometry()
  forest.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  forest.setAttribute('shade',new T.Float32BufferAttribute(colors,1))
  forest.setAttribute('crown',new T.Float32BufferAttribute(crowns,2))
  const wood=new T.Mesh(forest,new T.ShaderMaterial({
    side:T.DoubleSide,vertexShader:`attribute float shade;attribute vec2 crown;varying vec3 col;varying vec2 tip;
      void main(){
        tip=crown;
        col=mix(vec3(.018,.047,.072),vec3(.076,.145,.172),shade);
        col=mix(col,vec3(.23,.321,.456),smoothstep(41.,101.,length(position.xz))*.74);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,fragmentShader:`varying vec3 col;varying vec2 tip;
      void main(){
        float r=abs(tip.x);
        float barb=sin(26.*(tip.y+.49*r)+38.*col.g);
        if(r>(1.-tip.y)*(.8+.16*barb)||tip.y<.095*(1.-r))discard;
        gl_FragColor=vec4(col*(.94+barb*.063),1.);
      }`
  }))
  range.material.userData.displayRGB=wood.material.userData.displayRGB=true
  scene.add(wood);wood.layers.enable(1)
  const rt=new T.WebGLRenderTarget(960,540,{depthBuffer:true,stencilBuffer:false})
  const mirror=new T.PerspectiveCamera(),reflect=new T.Matrix4().makeScale(1,-1,1)
  reflect.setPosition(0,2*water,0)
  const flip=new T.Matrix4().makeScale(1,-1,1),project=new T.Matrix4()
  mirror.matrixAutoUpdate=false;mirror.layers.set(1)
  const last=new T.Matrix4(),lastProj=new T.Matrix4()
  let initialized=false
  function update(renderer,camera){
    camera.updateMatrixWorld()
    if(initialized&&camera.matrixWorld.elements.every((v,i)=>Math.abs(last.elements[i]-v)<.0008)
        &&camera.projectionMatrix.elements.every((v,i)=>Math.abs(lastProj.elements[i]-v)<.00004))return
    last.copy(camera.matrixWorld);lastProj.copy(camera.projectionMatrix)
    mirror.matrix.multiplyMatrices(reflect,last).multiply(flip)
    mirror.projectionMatrix.copy(lastProj);mirror.projectionMatrix.elements[9]*=-1
    mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert()
    mirror.updateMatrixWorld(true)
    project.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
    const target=renderer.getRenderTarget(),shadows=renderer.shadowMap.enabled
    try{
      renderer.shadowMap.enabled=false
      renderer.setRenderTarget(rt)
      renderer.render(scene,mirror)
      initialized=true
    }finally{
      renderer.setRenderTarget(target);renderer.shadowMap.enabled=shadows
    }
  }
  return {uniforms:{shoreMap:{value:rt.texture},shoreProjection:{value:project}},update,dispose:()=>rt.dispose()}
}
