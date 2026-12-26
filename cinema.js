import * as T from './vendor/engine.js'
import {extendedScreen} from './extended-screen.js'

// The procedural sky, ridges and lake were authored in display RGB. Decode
// only for the linear composite. Keep the shore reflection in its original space.
function decodeAtmosphere(scene,camera){
  scene.traverse(o=>{
    const m=o.material
    if(!m?.isShaderMaterial||!m.userData.displayRGB)return
    m.uniforms.linearPass={value:false}
    m.fragmentShader='uniform bool linearPass;\n'+m.fragmentShader.replace('void main()', 'void drawSky()')+`
      void main(){
        drawSky();
        if(linearPass)gl_FragColor.rgb=mix(gl_FragColor.rgb/12.92,pow(max((gl_FragColor.rgb+.055)/1.055,vec3(0.)),vec3(2.4)),step(.04045,gl_FragColor.rgb));
      }`
    o.onBeforeRender=(r,s,c)=>{m.uniforms.linearPass.value=c===camera}
  })
}
const vertexShader=`varying vec2 st;
void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`
const prefilter=`
uniform sampler2D frame;
uniform vec2 px;
varying vec2 st;
vec3 bright(vec2 uv){
  vec3 c=texture2D(frame,uv).rgb;
  float l=dot(c,vec3(.25,.62,.13));
  return min(c,vec3(5.))*smoothstep(.38,1.8,l);
}
void main(){
  vec2 a=px*vec2(1.,1.),b=px*vec2(-1.,1.);
  gl_FragColor=vec4(.25*(bright(st-a)+bright(st+a)+bright(st+b)+bright(st-b)),1.);
}`
const blur=`
uniform sampler2D image;
uniform vec2 stepUV;
varying vec2 st;
void main(){
  vec3 c=texture2D(image,st).rgb*.227027;
  for(int i=-1;i<=1;i+=2){
    vec2 v=float(i)*stepUV;
    c+=texture2D(image,st+v*1.384615).rgb*.316216;
    c+=texture2D(image,st+v*3.230769).rgb*.070270;
  }
  gl_FragColor=vec4(c,1.);
}`
const grade=`
uniform sampler2D frame,halo,veil;
uniform float exposure,extended;
varying vec2 st;
void main(){
  vec4 raw=texture2D(frame,st);
  vec3 haze=.118*texture2D(halo,st).rgb+.069*texture2D(veil,st).rgb;
  vec3 c=max(vec3(0.),raw.rgb*exposure+haze);
  // Split the cool toe and warm shoulder. Roll off the brightest channel
  // progressively, retaining colour separation in woodgrain and window glass.
  float y=dot(c,vec3(.2126,.7152,.0722));
  c*=mix(vec3(.89,1.04,1.09),vec3(1.,.982,.95),smoothstep(.012,.34,y));
  c=mix(vec3(y),c,1.04-.14*smoothstep(.42,2.4,y));
  c=max(c,vec3(0.))*(.83+.25*smoothstep(.004,.23,y));
  vec3 film=c*(1.07+.31*c)/(1.+1.0*c+.31*c*c);
  film=mix(film,vec3(1.),.09*smoothstep(1.7,6.,y));
  if(extended>.5){
    // Encode up to 4x paper white across the GL to WebGPU canvas bridge.
    film+=2.9*(1.-exp(-.24*max(c-.86,vec3(0.))))*smoothstep(.42,1.35,y);
    film=log2(1.+film*12.)/log2(49.);
  }else{
    film=linearToOutputTexel(vec4(film,1.)).rgb;
  }
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
  float alpha=clamp(raw.a+dot(haze,vec3(.11,.18,.05)),0.,1.);
  gl_FragColor=vec4(clamp(film+grain/255.,0.,alpha),alpha);
}`

export function cinema(renderer,scene,camera){
  const canvas=renderer.domElement
  canvas.dataset.output='sdr'
  if(!renderer.capabilities.isWebGL2||!renderer.extensions.has('EXT_color_buffer_float')){
    return {draw:()=>renderer.render(scene,camera),dispose(){}}
  }
  const rt=()=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false})
  const frame=rt(),hot=rt(),scratch=rt(),halo=rt(),wide=rt(),veil=rt()
  frame.depthBuffer=true
  const gl=renderer.getContext()
  const samples=gl.getInternalformatParameter(gl.RENDERBUFFER,gl.RGBA16F,gl.SAMPLES)
  frame.samples=samples?.includes(4)&&!matchMedia('(pointer:coarse)').matches?4:0
  decodeAtmosphere(scene,camera)
  const output=extendedScreen(canvas)
  const uniforms={frame:{value:frame.texture},halo:{value:halo.texture},veil:{value:veil.texture},
    px:{value:new T.Vector2()},image:{value:null},stepUV:{value:new T.Vector2()},
    exposure:{value:1},extended:{value:0}}
  const material=fragmentShader=>new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,
    depthTest:false,depthWrite:false,toneMapped:false,blending:T.NoBlending})
  const filter=material(prefilter),soft=material(blur),finish=material(grade)
  const screen=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),filter)
  quad.frustumCulled=false
  function pass(m,target){
    quad.material=m
    renderer.setRenderTarget(target);renderer.render(quad,screen)
  }
  function spread(src,dst,x,y){
    uniforms.image.value=src.texture
    uniforms.stepUV.value.set(x/dst.width,y/dst.height)
    soft.uniformsNeedUpdate=true
    pass(soft,dst)
  }
  canvas.dataset.pipeline='rgba16f'
  return {
    draw(distance,opening,entry){
      const w=canvas.width,h=canvas.height
      if(frame.width!==w||frame.height!==h){
        frame.setSize(w,h)
        for(const r of [hot,scratch,halo])r.setSize(Math.ceil(w/4),Math.ceil(h/4))
        for(const r of [wide,veil])r.setSize(Math.ceil(w/14),Math.ceil(h/14))
        uniforms.px.value.set(1/w,1/h)
      }
      renderer.setRenderTarget(frame)
      renderer.render(scene,camera)
      pass(filter,hot)
      spread(hot,scratch,1.2,0);spread(scratch,halo,0,1.2)
      spread(halo,wide,1.65,0);spread(wide,veil,0,1.65)
      uniforms.exposure.value=1.19-.27*T.MathUtils.smoothstep(18-distance,0,9)-.08*opening+.12*entry
      uniforms.extended.value=output.active?1:0
      pass(finish,null)
      if(output.active&&!output.present()){
        uniforms.extended.value=0;pass(finish,null)
      }
    },
    dispose(){
      output.dispose()
      for(const r of [frame,hot,scratch,halo,wide,veil,filter,soft,finish,quad.geometry])r.dispose()
    }
  }
}
