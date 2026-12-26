import {watershed} from './basin.js'
import * as T from './vendor/engine.js'
const tau=Math.PI*2
const V=(x,y,z)=>new T.Vector3(x,y,z)
// The lake and the sky evaluate the same moving curtains in world space.
const atmosphere=`
uniform float time;
float h(vec2 p){
  vec3 v=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);
}
float n(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);
}
float nebula(vec2 p){
  float a=.0,w=.52;
  for(int i=0;i<6;i++){
    a+=w*n(p);p=mat2(1.62,1.26,-1.26,1.62)*p+vec2(3.,7.);w*=.525;
  }
  return a;
}
const vec3 moon=vec3(-.878,.236,-.416);
vec3 ribbon(vec2 p,float phase){
  float t=time,x=p.x;
  // Perspective convergence, drifting folds and two independent waves of light.
  float a=x+(p.y-.24)*(.21*sin(x*3.1+.31*t)+.12);
  float s=phase+.43*t+.31*sin(.86*t+x*3.);
  float r=a+.062*sin(5.7*a+s)+.021*cos(13.*a-.82*s)+.006*sin(29.*a+s*2.);
  float surge=pow(.5+.5*cos(7.2*r-1.16*t+phase+sin(4.*a+s)),5.);
  float y=.206+.046*sin(4.8*r+s*.74)+.037*cos(2.7*x+.5*s)
         +.022*sin(9.7*r+s*1.36)+.013*sin(r*15.-t*.81+phase)+.022*surge;
  float z=p.y-y;
  float trail=r-.034*t+.013*sin(6.*a+t*.7);
  float threads=.52*n(vec2(trail*23.,s))+.31*n(vec2(trail*89.,s*1.5))+.17*n(vec2(trail*357.,s));
  float ray=pow(threads,2.)*(.91+.09*sin(45.*r+t*3.5+phase));
  float energy=(.52+.43*n(vec2(r*4.,s*.52))+.65*surge)*(.17+1.48*ray);
  float curtain=smoothstep(-.011,.015,z)*exp(-max(0.,z)*(8.8-3.2*surge));
  float edge=exp(-abs(z)*87.);
  vec3 color=mix(vec3(.024,.77,.49),vec3(.054,.50,.70),smoothstep(.012,.088,z));
  color=mix(color,vec3(.41,.16,.76),smoothstep(.073,.205,z));
  return energy*(color*curtain+vec3(.045,.193,.113)*edge+vec3(.02,.082,.085)*exp(-abs(z)*17.));
}
vec3 lights(vec3 d){
  vec2 p=vec2(atan(d.x,-d.z),d.y);
  vec3 c=ribbon(p+vec2(.62,-.023),0.)+.54*ribbon(p+vec2(.36,-.105),3.2);
  return c*smoothstep(.065,.155,d.y)*(1.-smoothstep(.66,.91,d.y));
}
vec3 skyBase(float y){
  vec3 c=mix(vec3(.38,.49,.68),vec3(.028,.087,.188),smoothstep(-.06,.295,y));
  return mix(c,vec3(.012,.025,.092),smoothstep(.25,.88,y));
}
`
const lakeVertex=`
varying vec3 p;
uniform float time;
void main(){
  p=(modelMatrix*vec4(position,1.)).xyz;
  p.y+=.045*sin(dot(p.xz,vec2(1.23,.61))-2.31*time)+.028*sin(dot(p.xz,vec2(.37,1.72))-2.89*time);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`
const lakeFragment=atmosphere+`
varying vec3 p;
uniform sampler2D shoreMap;
uniform mat4 shoreProjection;
// Attenuate frequencies that are smaller than the footprint of a pixel.
vec2 ripple(vec2 q,vec2 k,float phase,float slope){
  float w=dot(q,k);
  float resolved=1.-smoothstep(.76,3.1,fwidth(w));
  return slope*normalize(k)*cos(w+phase)*resolved;
}
void main(){
  vec2 q=p.xz;
  float t=time;
  vec3 incident=normalize(p-cameraPosition);
  float gust=n(q*.134-vec2(.21,.15)*t);
  vec2 flow=q+.24*vec2(1.,-.55)*sin(dot(q,vec2(.27,.48))-.91*t)+vec2(.35*gust);
  float dist=length(p-cameraPosition);
  vec2 swell=ripple(q,vec2(1.23,.61),-2.31*t,.019)+ripple(q,vec2(.37,1.72),-2.89*t,.016);
  vec2 capillary=ripple(flow,vec2(2.2,3.9),-4.4*t,.015)+ripple(flow,vec2(5.6,-2.3),-5.1*t,.009);
  capillary+=(.32+gust)*(ripple(flow,vec2(6.6,8.8),-6.14*t,.016)+ripple(flow,vec2(12.8,4.3),-7.3*t,.012)
    +ripple(flow,vec2(-5.7,17.6),-8.3*t,.009)+ripple(flow,vec2(17.,21.6),-10.3*t,.007));
  vec2 slopes=swell+capillary*(1.42-.73*smoothstep(17.,65.,dist));
  float flicker=n(vec2(flow.x*3.2+flow.y*1.7-t*.89,flow.y*6.3+t*.34));
  slopes+=vec2(.016,.031)*(flicker-.5);
  vec3 normal=normalize(vec3(-slopes.x,1.,-slopes.y));
  vec3 ray=reflect(incident,normal);
  float grazing=1.-max(0.,dot(-incident,normal));
  float fres=.044+.91*pow(clamp(grazing,0.,1.),4.);
  vec4 mirror=shoreProjection*vec4(p.x,-3.9,p.z,1.);
  vec2 uv=.5+.5*mirror.xy/mirror.w;
  vec2 wave=vec2(dot(slopes,vec2(incident.z,-incident.x))*.19,dot(slopes,incident.xz)*1.23);
  wave+=vec2(.002,.007)*(gust-.5);
  vec3 land=texture2D(shoreMap,clamp(uv+wave,.001,.999)).rgb;
  float clear=1.-smoothstep(.006,.038,land.b);
  vec3 softer=normalize(reflect(incident,normalize(vec3(-swell.x*.49,1.,-swell.y*.49))));
  vec3 aurora=lights(softer)*(.48+gust*.42)*(1.-smoothstep(.32,.7,softer.y));
  vec3 sky=skyBase(softer.y)*.77+aurora;
  vec3 reflection=mix(land*.87,sky,clear);
  float veins=n(vec2(p.x*.163-t*.061,p.z*.27+t*.037));
  vec3 deep=mix(vec3(.012,.054,.114),vec3(.048,.184,.23),.37*veins+.45*gust+.11);
  vec3 water=mix(deep,reflection,.33+.62*fres);
  float delta=length(ray-normalize(moon));
  float w=min(.068,fwidth(delta));
  float glitter=1.-smoothstep(.007,.018+w*.63,delta);
  water+=vec3(.76,.89,1.)*(1.04*glitter+.49*exp(-delta*32.)+.106*exp(-delta*7.))*(.62+.38*clear);
  float curl=dot(slopes,vec2(-.74,.68))+.017*(flicker-.5);
  float facet=smoothstep(.012,.084,curl);
  water+=vec3(.062,.136,.183)*facet*(.46+.69*gust);
  water+=vec3(.22,.39,.46)*smoothstep(.055,.097,curl)*smoothstep(.43,.81,flicker);
  float corrugation=n(vec2(flow.y*.93-flow.x*1.55+.6*t,flow.x*7.4+flow.y*4.44-2.1*t));
  float silver=smoothstep(.54,.94,corrugation)*(.31+.69*veins)*smoothstep(.26,.69,gust);
  float shimmer=smoothstep(.12,.36,-incident.y)*(1.-smoothstep(.43,.93,-incident.y));
  water+=vec3(.111,.222,.263)*silver*shimmer;
  water+=vec3(.016,.041,.05)*smoothstep(.23,.7,grazing);
  water=mix(water,vec3(.127,.219,.271),smoothstep(36.,74.,dist)*.24);
  water+=vec3(.061,.078,.096)*smoothstep(.28,.88,veins)*smoothstep(30.,73.,dist);
  gl_FragColor=vec4(water,1.);
}`

export function horizon(scene,random){
  const clock={value:0}
  const sky=new T.Mesh(new T.SphereGeometry(265,48,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{time:clock,day:{value:0}},
    vertexShader:`varying vec3 dir;
    void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
    varying vec3 dir;
    uniform float day;
    ${atmosphere}
    void main(){
      vec3 d=normalize(dir);
      float a=atan(d.x,-d.z),y=d.y;
      float top=clamp(y,0.,1.);
      vec3 c=skyBase(top);
      c=mix(c,mix(vec3(.30,.53,.86),vec3(.72,.91,1.02),top),day);
      vec2 uv=(d.xz+vec2(.53,-.3))/(.28+top);
      float w=nebula(uv*3.);
      float band=dot(d,normalize(vec3(.86,-.74,-.49)))+.09*(w-.45);
      float milky=exp(-abs(band)*12.)*smoothstep(.06,.28,top);
      c+=milky*mix(vec3(.19,.19,.37),vec3(.68,.42,.38),w)*smoothstep(.24,.75,w);
      c+=vec3(.06,.081,.14)*(w-.4);
      c+=lights(d)*vec3(1.12,1.18,1.13);
      c+=vec3(.14,.10,.16)*smoothstep(.35,.72,nebula(vec2(4.*a,30.*y)))*exp(-abs(y-.058)*16.);
      vec3 off=d-normalize(moon);
      vec3 dx=dFdx(d),dy=dFdy(d);
      float area=max(1e-12,length(cross(dx,dy)));
      float radius=length(vec2(dot(off,cross(dy,d)),dot(off,cross(d,dx))))/sqrt(area);
      float pix=max(.00045,sqrt(area));
      float disc=(1.-smoothstep(.013-pix,.013+pix,radius))*step(.96,dot(d,moon));
      float maria=nebula(vec2(off.z,off.y)*128.);
      c+=step(0.,dot(d,moon))*vec3(.44,.56,.76)*(.26*exp(-radius*8.)+.58*exp(-radius*41.));
      c=mix(c,vec3(1.,.973,.874)*(1.02+.43*maria),disc);
      gl_FragColor=vec4(c,1.);
    }`
  }))
  sky.renderOrder=5;scene.add(sky)
  const stars=[],attr=[]
  for(let i=0;i<33000;i++){
    const a=random()*tau,h=.023+random()*.965,q=Math.sqrt(1-h*h)
    const x=Math.sin(a)*q,z=-Math.cos(a)*q
    if(i>18500&&Math.abs(.86*x-.74*h-.49*z)>random()*.3)continue
    stars.push(x*208,h*208,z*208);attr.push(.5+Math.pow(random(),6)*2.6,random(),random()*tau)
  }
  const starGeo=new T.BufferGeometry()
  starGeo.setAttribute('position',new T.Float32BufferAttribute(stars,3))
  starGeo.setAttribute('attr',new T.Float32BufferAttribute(attr,3))
  const points=new T.Points(starGeo,new T.ShaderMaterial({
    blending:T.AdditiveBlending,transparent:true,depthWrite:false,uniforms:{time:clock},
    vertexShader:`attribute vec3 attr;varying vec3 c;uniform float time;
    void main(){
      float a=(.82+.18*sin(time*(.65+attr.y)+attr.z))*smoothstep(6.,40.,position.y);
      c=mix(vec3(.51,.71,1.),vec3(1.,.9,.73),attr.y)*a;
      if(dot(normalize(position),normalize(vec3(-.878,.236,-.416)))>.99982)c=vec3(0.);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      gl_PointSize=attr.x*1.46;
    }`,
    fragmentShader:`varying vec3 c;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(c,1.-smoothstep(.03,.5,d));}`
  }))
  scene.add(points)
  const shore=watershed(scene,atmosphere)
  const lake=new T.Mesh(new T.PlaneGeometry(144,144,236,236),new T.ShaderMaterial({
    uniforms:{time:clock,...shore.uniforms},vertexShader:lakeVertex,fragmentShader:lakeFragment
  }))
  sky.material.userData.displayRGB=lake.material.userData.displayRGB=true
  lake.rotation.x=-Math.PI/2;lake.position.y=-3.9;scene.add(lake)
  return {
    update(time,camera,renderer){
      clock.value=time;sky.position.copy(camera.position);points.position.copy(camera.position)
      shore.update(renderer,camera)
    },
    setDay(value){sky.material.uniforms.day.value=value;points.visible=value<.72},
    dispose:shore.dispose
  }
}

export function terrainY(x,z){
  const r=Math.hypot(x,z*.69)
  const slope=Math.max(0,r-6.2)
  return -.08-.052*slope*slope+.12*Math.sin(x*1.32+z)*Math.sin(x*.72-z*.34)*Math.min(1,slope+.12)
}
export const pathX=z=>-.65+Math.sin((z-5)*.73)*Math.min(1.1,Math.max(0,(z-5)*.35))+.19*Math.max(0,z-5)
// Use world-space wind even for randomly rotated, uniformly scaled trees.
const windSource=`
uniform float airTime;
vec2 gustAt(vec2 root,float height){
  float t=airTime-dot(root,vec2(.191,.085))-.46*height;
  float envelope=.5+.5*sin(.87*t+.71*sin(.52*t+root.y*.15));
  float bend=.29+.26*envelope+(.24+.48*envelope)*sin(1.74*t+.21*root.y)+.19*sin(3.34*t+.31*root.x);
  return vec2(.91,.41)*bend+vec2(-.41,.91)*(.25*sin(t*1.46+root.x*.28));
}
`
const treeBend=`
  vec2 baseXZ=instanceMatrix[3].xz;
  float level=clamp(position.y,0.,1.);
  vec2 lean=gustAt(baseXZ,level)*(.031*level*level);
  float extent=length(position.xz);
  vec3 branch=(mat3(instanceMatrix)*position);
  float sway=airTime*4.36+dot(baseXZ+branch.xz,vec2(.87,.55))+level*15.;
  float flex=smoothstep(.012,.17,extent);
  lean+=vec2(.0085,.005)*flex*(sin(sway)+.35*sin(sway*1.87));
  transformed.y+=.007*flex*cos(sway*.84);
  vec3 windOffset=vec3(lean.x,0.,lean.y);
  transformed.xz+=vec2(dot(normalize(instanceMatrix[0].xyz),windOffset),
                       dot(normalize(instanceMatrix[2].xyz),windOffset));
`
const bladeBend=`
  vec2 gust=gustAt(stem.xy,0.);
  float sway=sin(airTime*5.3-dot(stem.xy,vec2(2.4,1.7)));
  vec2 bend=(.32*gust+vec2(.13,.08)*sway)*stem.z;
  transformed.xz+=bend;
  transformed.y-=.4*dot(bend,bend)/max(.05,stem.z);
`
function animatePlant(material,timer,grass=false){
  material.onBeforeCompile=shader=>{
    shader.uniforms.airTime=timer
    shader.vertexShader=(grass?'attribute vec3 stem;\n':'')+windSource+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\n'+(grass?bladeBend:treeBend))
    if(!grass&&!material.isMeshDepthMaterial){
      // Clear the view through foreground pines when orbiting the house.
      // Keep their real shadows and the trees behind the model.
      shader.vertexShader='varying float pineFade;\n'+shader.vertexShader.replace('#include <project_vertex>',`
        vec2 eye = cameraPosition.xz - vec2(0.,1.36);
        vec2 tree = baseXZ - vec2(0.,1.36);
        float along = dot(tree,eye)/max(dot(eye,eye),.001);
        float lateral = length(tree - eye*along);
        pineFade = smoothstep(.06,.28,along)*(1.-smoothstep(3.9,6.6,lateral));
        #include <project_vertex>
      `)
      shader.fragmentShader='varying float pineFade;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
        #include <clipping_planes_fragment>
        if(pineFade>0. && fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))) < pineFade)discard;
      `)
    }
  }
  material.customProgramCacheKey=()=>grass?'meadow-wave':'pine-wave'
  return material
}
export function meadow(scene,kit){
  const timer={value:0}
  const {random,add,box,wood,rock,stone,lamp}=kit
  const land=new T.PlaneGeometry(48,48,186,186)
  land.rotateX(-Math.PI/2)
  const verts=land.attributes.position,clr=[]
  for(let i=0;i<verts.count;i++){
    const x=verts.getX(i),z=verts.getZ(i),y=terrainY(x,z)
    verts.setY(i,y)
    const col=new T.Color(0x486044).lerp(new T.Color(0x162d35),random()*.58+.2)
    col.multiplyScalar(.86+.19*Math.sin(x+z));clr.push(...col.toArray())
  }
  land.setAttribute('color',new T.Float32BufferAttribute(clr,3));land.computeVertexNormals()
  const turf=new T.Mesh(land,new T.MeshStandardMaterial({vertexColors:true,roughness:1}))
  turf.receiveShadow=true;scene.add(turf)
  const stones=[]
  for(let n=0;n<5;n++){
    const flag=new T.CylinderGeometry(.86,1,1,8,1)
    const points=flag.attributes.position
    for(let i=0;i<points.count;i++){
      const a=Math.atan2(points.getZ(i),points.getX(i))
      const k=1+.131*Math.sin(3*a+n)+.105*Math.cos(5*a+.93*n)
      points.setX(i,points.getX(i)*k);points.setZ(i,points.getZ(i)*k)
    }
    flag.computeVertexNormals();stones.push(flag)
  }
  for(let i=0;i<24;i++){
    const z=5.8+i*.56,x=pathX(z)
    for(const sign of [-1,1]){
      const l=x+sign*(.36+random()*.16)
      add(stones[(i+(sign>0?3:0))%5],stone,l,terrainY(l,z)+.02,z,.46+random()*.142,.119,.31+random()*.067,Math.max(0,z-8)*.036,random()*.45,0,.45+random()*.55)
    }
  }
  for(let i=0;i<480;i++){
    const x=(random()-.5)*26,z=(random()-.5)*29
    if((z>3&&Math.abs(x-pathX(z))<1.4)||Math.abs(x)<4&&Math.abs(z)<4)continue
    const k=.08+random()**3*.83
    add(rock,stone,x,terrainY(x,z)-.09,z,k,k*.71,k*.91,random(),random(),0,.34+random()*.68)
  }
  for(const [x,z] of [[1.2,6.15],[-1.38,7.77],[2.52,9.06],[-1.22,11.1],[2.23,12.5]]){
    const y=terrainY(x,z)
    box(wood,x,y+.18,z,.25,.55,.25)
    lamp(x,y+.75,z,.87)
  }
  const coords=[],colors=[],stems=[]
  function tri(a,b,c,col,k=.47){
    coords.push(...a,...b,...c);colors.push(col.r*k,col.g*k,col.b*k,col.r*k,col.g*k,col.b*k,col.r,col.g,col.b)
  }
  const greens=[0x233d3b,0x5d7735,0x829052,0x69733d,0x396343,0x414f26].map(c=>new T.Color(c))
  const petals=[0xffedc8,0xef9ab7,0xa594df,0xebbb69,0xd9d4ff].map(c=>new T.Color(c))
  for(let i=0;i<26000;i++){
    const x=(random()-.5)*26,z=(random()-.37)*26
    if((Math.abs(x)<3.65&&z<4.5&&z>-3.3)||z>4&&Math.abs(x-pathX(z))<1.09)continue
    const y=terrainY(x,z),size=(.09+.33*random())*(.7+.3*Math.sin(x*3+z))
    const shade=greens[Math.floor(random()*greens.length)]
    for(let j=0;j<4;j++){
      const a=random()*tau,r=.04+random()*.12,xx=x+Math.sin(a)*r,zz=z+Math.cos(a)*r
      stems.push(xx,zz,0,xx,zz,0,xx,zz,size)
      tri([xx-.016,y-.04,zz],[xx+.02,y-.04,zz+.022],[xx+.45*size*Math.sin(a),y+size*(.4+.8*random()),zz+.5*size*Math.cos(a)],shade)
    }
    if(random()<.063&&z>-6){
      const h=y+size*1.45
      const c=petals[Math.floor(random()*petals.length)]
      const reach=size*1.04
      stems.push(x,z,0,x,z,0,x,z,reach)
      tri([x-.01,y,z],[x+.01,y,z],[x,h,z],shade)
      for(let j=0;j<5;j++){
        const a=tau*j/5
        stems.push(x,z,reach,x,z,reach,x,z,reach)
        tri([x,h,z],[x+.048*Math.sin(a),h+.026,z+.048*Math.cos(a)],[x+.055*Math.sin(a+.96),h+.044,z+.055*Math.cos(a+.96)],c,.8)
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(coords,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setAttribute('stem',new T.Float32BufferAttribute(stems,3))
  geo.computeVertexNormals()
  const field=new T.Mesh(geo,animatePlant(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),timer,true))
  field.receiveShadow=true;scene.add(field)
  const pineColors=[0x142f34,0x1a3a42,0x214b4d,0x26605b].map(c=>new T.Color(c))
  const trunk=new T.CylinderGeometry(.003,.016,.92,7,9).translate(0,.46,0)
  const bark=animatePlant(wood.clone(),timer)
  const leaves=animatePlant(new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true}),timer)
  const depth=animatePlant(new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide}),timer)
  for(let variant=0;variant<4;variant++){
    coords.length=colors.length=0
    for(let l=0;l<26;l++){
      const g=l/26,height=.115+.88*g,width=(1-g)**.86*.188
      const count=7+Math.floor(random()*6)
      for(let j=0;j<count;j++){
        const a=(j+random()*.6)/count*tau+l*1.77,len=width*(.55+.64*random())
        const p=(along,side,drop)=>[Math.sin(a)*along+Math.cos(a)*side,height+drop,Math.cos(a)*along-Math.sin(a)*side]
        const c=pineColors[Math.floor(random()*4)]
        const end=p(len,0,-len*.18)
        tri(p(0,0,.058),p(len*.55,-len*.18,0),end,c)
        tri(p(0,0,.058),p(len*.55,len*.18,0),end,c)
        for(let k=0;k<10;k++){
          const f=k*.079,sg=k%2?1:-1
          tri(p(len*f,0,.034),p(len*(f+.24),0,-len*f*.15),p(len*(f+.25),sg*len*(.19+random()*.18)*(1-f),-.007-random()*.04),c)
        }
      }
    }
    const pine=new T.BufferGeometry()
    pine.setAttribute('position',new T.Float32BufferAttribute(coords,3));pine.setAttribute('color',new T.Float32BufferAttribute(colors,3));pine.computeVertexNormals()
    function grow(x,z,height){
      const y=terrainY(x,z)
      const turn=random()*tau
      add(pine,leaves,x,y,z,height,height,height,0,turn,0,.74+random()*.35)
      add(trunk,bark,x,y,z,height,height,height,0,turn)
    }
    for(let i=0;i<9;i++){
      const a=random()*3.89-1.95,d=7+random()*7
      const z=-Math.cos(a)*d
      const height=3.6+random()*9
      // Leave a view corridor over the east porch when orbiting up the hill.
      grow(Math.sin(a)*d,a>1.18?-3.8-(a-1.18)*7:z,a>1.18?height*.76:height)
    }
    const [x,z,h]=[[-7.54,2.15,8.2],[7.72,-2.43,8.4],[-8.15,-1.55,10.7],[7.86,-4.8,8.6]][variant]
    grow(x,z,h)
  }
  kit.flush()
  for(const o of scene.children){
    if(o.material===leaves||o.material===bark){
      o.customDepthMaterial=depth
      o.computeBoundingSphere()
      o.boundingSphere.radius+=.85
    }
  }
  return {update(time){timer.value=time},dispose(){depth.dispose()}}
}
