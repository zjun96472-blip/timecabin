import * as T from './vendor/engine.js'
import {guest} from './tour.js'
import {localWeather} from './local-weather.js'
const $=id=>document.getElementById(id)
const mix=T.MathUtils.lerp
const smooth=(a,b,v)=>T.MathUtils.smoothstep(v,a,b)
const color=n=>new T.Color(n)

// Panoramic mountain silhouettes. Encode distance in the red channel, one texture read per ray.
function ridges(){
  const canvas=document.createElement('canvas')
  canvas.width=2048;canvas.height=1024
  const c=canvas.getContext('2d')
  let seed=4173
  const rand=()=>((seed=seed*16807%2147483647)/2147483647)
  c.fillStyle='#000';c.fillRect(0,0,2048,1024)
  for(let k=0;k<4;k++){
    const heights=new Float32Array(2049)
    for(let d=256;d>=2;d/=2){
      let h=rand()-.5
      for(let i=0;i<2048;i+=d){
        const next=rand()-.5
        for(let j=0;j<d;j++)heights[i+j]+=mix(h,next,j/d)*Math.pow(d,.82)*.98
        h=next
      }
    }
    c.fillStyle='rgb('+((k+1)*63)+',0,0)'
    for(let i=0;i<2048;i++){
      const y=596+42*k+heights[i]+Math.sin(i*.012+k)*12
      c.fillRect(i,y,1,1024-y)
      if(k>=2&&rand()>.47){
        const h=rand()*(k===3?46:20)
        for(let j=0;j<4;j++){
          c.beginPath();c.moveTo(i,y-h+j*h*.2)
          const dx=(j+1)*h*.042
          c.lineTo(i+dx,y-h*.58+j*h*.21);c.lineTo(i-dx,y-h*.58+j*h*.21);c.fill()
        }
      }
    }
  }
  const map=new T.CanvasTexture(canvas);map.anisotropy=4
  return map
}

const fragmentShader=`
uniform float sun, dusk, hour, rain, overcast, haze, clock;
uniform sampler2D hills;
varying vec3 world;
float hash(vec2 p){
  vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float cloud(vec2 p){
  return .54*noise(p)+.26*noise(p*2.26)+.14*noise(p*4.7)+.06*noise(p*10.);
}
void main(){
  vec2 p=vec2(world.x,world.y-2.13);
  float h=smoothstep(-.76,2.46,p.y);
  vec3 top=mix(vec3(.009,.022,.108),vec3(.063,.364,.86),sun);
  vec3 low=mix(vec3(.22,.28,.66),vec3(.85,1.21,1.41),sun);
  low=mix(low,vec3(1.7,.48,.188),dusk);
  top=mix(top,vec3(.22,.12,.35),dusk);
  vec3 sky=mix(low,top,pow(h,.62));
  float star=hash(floor(p*48.));
  vec2 st=fract(p*48.)-.5;
  sky+=step(.969,star)*(1.-sun)*(1.-dusk)*(1.-smoothstep(.01,.21,length(st)))*vec3(1.6,1.8,2.);
  float a=(hour-6.)*.261799;
  float moon=1.-smoothstep(-.085,.085,sin(a));
  vec2 center=vec2(-1.08*cos(a),-.42+1.56*abs(sin(a)));
  float d=distance(p,center);
  vec3 light=mix(vec3(3.6,2.96,1.94),vec3(1.9,2.04,2.57),moon);
  sky+=light*(.24*exp(-d*2.)+.5*exp(-d*6.));
  sky=mix(sky,light*(1.2-.25*moon*noise(p*21.)),1.-smoothstep(.213,.224,d));
  float vapor=cloud(p*vec2(.88,2.65)+vec2(clock*.012,0.));
  float cover=smoothstep(.45,.88,vapor+.105*rain+.22*overcast);
  vec3 mist=mix(vec3(.16,.20,.35),vec3(1.35),sun);
  mist=mix(mist,vec3(1.2,.62,.53),dusk);
  sky=mix(sky,mist,cover*(.29+.46*sun));
  sky=mix(sky,vec3(.43,.58,.73)*(.25+sun*.76)*(.42+vapor),rain*(.43+cover*.53));
  vec3 deck=mix(vec3(.046,.077,.156),vec3(.47,.60,.73),sun)*(.5+vapor*.94);
  sky=mix(sky,deck,overcast*(.48+.52*max(cover,smoothstep(.58,.98,overcast))));
  float r=texture2D(hills,p/vec2(6.75,5.5)+.5).r;
  vec3 ridge=mix(vec3(.08,.12,.29),vec3(.23,.51,.65),sun);
  ridge=mix(ridge,vec3(.38,.21,.31),dusk);
  ridge=mix(ridge,vec3(.008,.026,.059)+sun*vec3(.014,.065,.034),smoothstep(.22,.99,r));
  ridge+=rain*vec3(.019,.034,.056);
  sky=mix(sky,ridge,smoothstep(.01,.24,r));
  sky=mix(sky,deck,haze*(.85-.34*smoothstep(.24,.98,r)));
  gl_FragColor=vec4(sky,1.);
}`

function rainField(scene){
  // Stagger three-dimensional streaks outside the mullions.
  const positions=[],seeds=[]
  for(let i=0;i<950;i++){
    const x=Math.random()*5-2.5,z=-3.55-Math.random()*2.05,s=Math.random()
    for(const k of [0,1]){
      positions.push(x,k,z);seeds.push(s)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('seed',new T.Float32BufferAttribute(seeds,1))
  const uniforms={clock:{value:0},opacity:{value:1}}
  const lines=new T.LineSegments(geo,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      uniform float clock;
      attribute float seed;
      varying float alpha;
      void main(){
        vec3 p=position;
        float y=mod(71.*seed-clock*(3.9+2.2*seed),4.9);
        alpha=(.06+seed*.47)*(.35+.65*p.y);
        p.y=y+p.y*(.063+.135*seed);
        p.x+=p.y*.16+.08*sin(clock*1.3+seed*4.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`uniform float opacity;varying float alpha;
      void main(){gl_FragColor=vec4(.64,.81,1.,opacity*alpha);}`
  }))
  lines.frustumCulled=false;scene.add(lines)
  // Glints, dark rims and runoff on the plane of the glass.
  const pane=new T.Mesh(new T.PlaneGeometry(3.08,2.66),new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`varying vec2 v;void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      uniform float clock,opacity;
      varying vec2 v;
      float hash(vec2 p){return fract(sin(dot(p,vec2(93.1,47.7)))*6435.7);}
      vec4 bead(vec2 p,float speed){
        float col=hash(vec2(floor(p.x),7.));
        p.y+=clock*speed*(.36+col)+.14*sin(clock*2.+col*21.)*speed;
        float s=hash(floor(p));
        vec2 q=fract(p)-vec2(.22+.54*s,.5);
        q.x+=sin(v.y*19.+s*15.)*.016*speed;
        q.y*=.64;
        q/=mix(.057,.144,s);
        float d=length(q);
        float f=(1.-smoothstep(.77,1.,d))*smoothstep(.24,.4,s);
        float spec=1.-smoothstep(.0,.48,length(q-vec2(-.2,-.32)));
        float tail=step(.8,s)*smoothstep(.56,1.,q.y)*(1.-smoothstep(.04,.22,abs(q.x)))*(1.-smoothstep(1.,2.1,q.y));
        return vec4(mix(vec3(.018,.063,.14),vec3(1.65,1.8,2.),spec+.16*smoothstep(.12,.75,q.y)),f*(.42+spec*.36)+tail*.19);
      }
      void main(){
        vec4 a=bead(v*6.7,1.16),b=bead(v*17.2,.025);
        vec4 drop=mix(b,a,step(.01,a.a));
        gl_FragColor=vec4(drop.rgb,drop.a*opacity);
      }`
  }))
  pane.position.set(0,2.31,-3.43);pane.renderOrder=3;scene.add(pane)
  return (clock,amount)=>{
    pane.visible=lines.visible=amount>.001
    uniforms.clock.value=clock;uniforms.opacity.value=amount
  }
}

function snowField(scene){
  const positions=[]
  for(let i=0;i<390;i++)positions.push(Math.random()*4.8-2.4,Math.random(),-3.65-Math.random()*1.95)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  const uniforms={clock:{value:0},amount:{value:0}}
  const flakes=new T.Points(geo,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      uniform float clock;
      varying float opacity;
      void main(){
        float seed=position.y;
        vec3 p=position;
        p.y=mod(51.*seed-clock*(.30+.26*seed),4.8);
        p.x+=.15*sin(clock*.88+seed*63.)+.06*cos(clock*.51+p.y);
        vec4 eye=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp((13.+seed*28.)/-eye.z,1.5,9.);
        opacity=.43+seed*.53;
      }`,
    fragmentShader:`
      uniform float amount;
      varying float opacity;
      void main(){
        float a=1.-smoothstep(.08,.5,length(gl_PointCoord-.5));
        gl_FragColor=vec4(1.,1.,1.,a*amount*opacity);
      }`
  }))
  flakes.frustumCulled=false;scene.add(flakes)
  return (clock,amount)=>{
    flakes.visible=amount>.001
    uniforms.clock.value=clock;uniforms.amount.value=amount
  }
}

export function weather({scene,model,sky,lights,base,moon,blue,fill,renderer},reduce,sound){
  const uniforms={sun:{value:0},dusk:{value:0},rain:{value:0},overcast:{value:0},haze:{value:0},clock:{value:0},hour:{value:0},hills:{value:ridges()}}
  const backdrop=new T.ShaderMaterial({
    uniforms,fragmentShader,
    vertexShader:`varying vec3 world;void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}`
  })
  const bulbs=new Map()
  model.traverse(o=>{
    if(!o.isMesh)return
    const m=o.material
    if(m===sky)o.material=backdrop
    if(['linen','globe','mint'].includes(m.name))bulbs.set(m,m.emissiveIntensity)
  })
  const rainFieldTick=rainField(scene),snowFieldTick=snowField(scene)
  const hourHand=model.getObjectByName('HourHand'),minuteHand=model.getObjectByName('MinuteHand')
  const sunbeam=new T.DirectionalLight(0xffe1ac,0)
  const shadow=sunbeam.shadow
  Object.assign(shadow.camera,{left:-6,right:6,top:6,bottom:-6,near:.1,far:22})
  shadow.mapSize.set(2048,2048);shadow.normalBias=.006;shadow.bias=-.00012
  shadow.camera.updateProjectionMatrix()
  shadow.autoUpdate=false;shadow.needsUpdate=true
  sunbeam.castShadow=true
  sunbeam.target.position.set(0,1.95,-3.4)
  scene.add(sunbeam,sunbeam.target)
  const warm=[]
  scene.traverse(l=>{
    if((l.isSpotLight||l.isPointLight)&&l!==blue&&l!==moon&&!Object.values(lights).includes(l))warm.push([l,l.intensity])
  })
  const localTime=()=>{const d=new Date();return d.getHours()+d.getMinutes()/60+d.getSeconds()/3600}
  let target=localTime(),mode='local',wet=false,forecast=null
  if(!guest)try{
    const saved=JSON.parse(localStorage.getItem('cottage.weather.2'))
    if(saved&&Number.isFinite(saved.hour)&&saved.hour>=0&&saved.hour<24){
      wet=!!saved.wet
      if(['manual','loop'].includes(saved.mode)){mode=saved.mode;target=saved.hour}
    }
  }catch{}
  let hour=target,rain=+wet,clock=0,focus='diary',tint=0x79aeff,dirty=true,previous=-10,shown='',shadowKey=''
  let present=null,snow=0,cloud=0,fog=0
  function solar(h){
    if(mode!=='local'||!forecast)return h
    const {rise,set}=forecast
    if(!(rise>=0&&set>rise&&set<=24&&set-rise<24))return h
    // Remap the sun's arc only. The two clocks always show civil time.
    if(h>=rise&&h<set)return 6+12*(h-rise)/(set-rise)
    return (18+12*((h-set+24)%24)/(24-set+rise))%24
  }
  function phase(){
    const h=solar(target)
    return h<5||h>=19?'夜晚':h<8?'清晨':h<17?'白昼':'黄昏'
  }
  const roomTitle=()=>guest?'朋友来访':phase()+'书房'
  const sync=localWeather(value=>{
    if(present){
      if(!value){present.forecast=null;present.wet=false}
      return
    }
    forecast=value;wet=!!value?.rain
    save()
  })
  function save(){
    if(!guest&&!present)try{localStorage.setItem('cottage.weather.2',JSON.stringify({mode,hour:target,wet:!forecast&&wet}))}catch{}
    dirty=true;display()
  }
  function display(){
    const min=Math.floor(target*60+1e-8)%1440
    const stamp=String(Math.floor(min/60)).padStart(2,'0')+':'+String(min%60).padStart(2,'0')
    const label=phase()
    if(!present)document.querySelector('.brand-lockup p').textContent=roomTitle()
    $('clockText').textContent=stamp
    const description=forecast?.label||(wet?'雨天':'晴天')
    $('period').textContent=label+' · '+description
    $('weatherToggle').dataset.sky=forecast?.sky||(wet?'rain':'fair')
    $('weatherToggle').title=description+' · '+(forecast?'打开天气设置':'切换晴雨')
    $('weatherToggle').setAttribute('aria-label',$('weatherToggle').title)
    $('rainSwitch').title=forecast?'停止同步并切换晴雨':'切换晴雨'
    $('weatherToggle').setAttribute('aria-pressed',String(wet))
    $('rainSwitch').setAttribute('aria-pressed',String(wet))
    $('hour').value=min;$('hour').setAttribute('aria-valuetext',stamp)
    $('ambience').dataset.phase=label
    for(const b of document.querySelectorAll('[data-hour]'))b.setAttribute('aria-pressed',String(b.textContent===label))
    for(const b of document.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===mode))
    shown=min
  }
  function choose(h){
    target=h;mode='manual';save()
  }
  $('hour').oninput=e=>{hour=+e.target.value/60;choose(hour)}
  for(const b of document.querySelectorAll('[data-hour]'))b.onclick=()=>choose(+b.dataset.hour)
  for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>{
    mode=mode==='loop'&&b.dataset.mode==='loop'?'manual':b.dataset.mode
    if(mode==='local')target=localTime()
    save()
  }
  $('rainSwitch').onclick=()=>{
    const next=!wet
    if(!present)sync.stop()
    wet=next;save()
  }
  $('weatherToggle').onclick=()=>!present&&sync.active()?$('ambience').click():$('rainSwitch').click()
  const panel=$('climate')
  function close(){panel.hidden=true;$('ambience').setAttribute('aria-expanded','false')}
  $('ambience').onclick=()=>{
    if(!panel.hidden)return close()
    panel.hidden=false;$('ambience').setAttribute('aria-expanded','true')
  }
  document.addEventListener('pointerdown',e=>{if(!e.target.closest('#climate,#ambience,#weatherToggle'))close()})
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden){e.stopImmediatePropagation();close();$('ambience').focus()}})
  if(mode==='local')hour=target=localTime()
  display()
  function illuminate(){
    hourHand.rotation.z=-hour*Math.PI/6
    minuteHand.rotation.z=-hour*Math.PI*2
    sound.rain(rain)
    const solarHour=solar(hour),shade=Math.max(rain,cloud,fog)
    const a=(solarHour-6)*Math.PI/12,elevation=Math.sin(a)
    const day=smooth(-.16,.39,elevation),dusk=1-smooth(.02,.33,Math.abs(elevation))
    const sunshine=day*(1-shade*.65),lamps=1-.87*sunshine
    uniforms.sun.value=day;uniforms.hour.value=solarHour;uniforms.overcast.value=cloud;uniforms.haze.value=fog;uniforms.dusk.value=dusk;uniforms.rain.value=rain
    fill.intensity=.32+day*(1.14-.38*shade)+.21*dusk
    fill.color.set(0xb6caff).lerp(color(0xe1f2ff),day).lerp(color(0xffceb0),dusk)
    moon.intensity=39+day*(74-36*shade)+28*dusk
    moon.color.set(tint).lerp(color(0xe0efff),day).lerp(color(0xff9752),dusk).lerp(color(0x9abcf4),shade*.46)
    blue.color.copy(moon.color);blue.intensity=4.1+day*8
    for(const [l,i] of warm)l.intensity=i*lamps
    for(const [m,i] of bulbs)m.emissiveIntensity=i*lamps
    for(const key in lights)lights[key].intensity=base[key]*(key===focus?1.65:1)*lamps
    sunbeam.intensity=(3.7+1.1*dusk)*smooth(-.06,.16,elevation)*(1-shade*.98)
    sunbeam.color.set(0xffedcb).lerp(color(0xff8534),dusk)
    const key=Math.round(solarHour*24)
    if(key!==shadowKey){
      sunbeam.position.set(-4.3*Math.cos(a),2.65+Math.max(0,elevation)*3.4,-11)
      shadow.needsUpdate=true;renderer.shadowMap.needsUpdate=true;shadowKey=key
    }
  }
  return {
    roomTitle,
    forecast:()=>forecast,
    snapshot(){return {hour:target,wet}},
    recall(day){
      if(day){
        if(!present)present={target,wet,mode,forecast}
        sync.replay(true);forecast=null
        target=day.hour;wet=day.wet;mode='manual'
        focus=day.kind;tint=day.hue
      }else if(present){
        ;({target,wet,mode,forecast}=present);present=null
        if(mode==='local')target=localTime()
        sync.replay(false)
        focus='diary';tint=0x79aeff
      }
      hour=target;rain=forecast?.rain??+wet;snow=forecast?.snow||0;cloud=forecast?.cloud||0;fog=forecast?.fog||0
      dirty=true;display()
    },
    date(kind,hue){focus=kind;tint=hue;dirty=true},
    tick(dt){
      if(mode==='loop')target=(target+dt*.2)%24
      if(mode==='local')target=localTime()
      if(Math.floor(target*60+1e-8)%1440!==shown)display()
      const diff=(target-hour+36)%24-12
      if(Math.abs(diff)>.00001){
        hour=reduce||Math.abs(diff)<.008?target:(hour+diff*(1-Math.exp(-4.7*dt))+24)%24
        dirty=true
      }
      const approach=(v,to)=>{
        if(v===to)return v
        dirty=true
        return reduce||Math.abs(v-to)<.003?to:T.MathUtils.damp(v,to,3.8,dt)
      }
      rain=approach(rain,forecast?.rain??+wet)
      snow=approach(snow,forecast?.snow||0)
      cloud=approach(cloud,forecast?.cloud||0)
      fog=approach(fog,forecast?.fog||0)
      if(!reduce)clock+=dt
      const changed=dirty||(!reduce&&(rain>0||snow>0||clock-previous>.11))
      if(dirty)illuminate()
      if(changed){
        uniforms.clock.value=clock;rainFieldTick(clock,rain);snowFieldTick(clock,snow)
        previous=clock;dirty=false
      }
      return changed
    }
  }
}
