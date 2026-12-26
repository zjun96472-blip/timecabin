// Optional presentation layer. The WebGL canvas remains the input surface,
// including on device loss or when the window moves to a standard display.
export function extendedScreen(source){
  const high=matchMedia('(dynamic-range: high)')
  let current=null,version=0
  function reset(){
    version++
    const old=current
    current=null
    source.style.opacity=''
    source.dataset.output='sdr'
    old?.release()
  }
  async function change(){
    reset()
    if(!high.matches||!navigator.gpu)return
    const id=version
    let device
    try{
      const adapter=await navigator.gpu.requestAdapter()
      if(!adapter||id!==version)return
      device=await adapter.requestDevice()
      if(id!==version){device.destroy();return}
      const surface=document.createElement('canvas')
      surface.className='extended-sky'
      surface.setAttribute('aria-hidden','true')
      const ctx=surface.getContext('webgpu')
      device.pushErrorScope('validation')
      ctx.configure({device,format:'rgba16float',alphaMode:'premultiplied',toneMapping:{mode:'extended'}})
      if(ctx.getConfiguration?.()?.toneMapping?.mode!=='extended')throw Error('SDR')
      const shader=device.createShaderModule({code:`
        @group(0) @binding(0) var image:texture_2d<f32>;
        @vertex fn vertex(@builtin(vertex_index) i:u32)->@builtin(position) vec4f {
          let p=array<vec2f,3>(vec2f(-1,-1),vec2f(3,-1),vec2f(-1,3));
          return vec4f(p[i],0,1);
        }
        @fragment fn fragment(@builtin(position) pos:vec4f)->@location(0) vec4f {
          let c=textureLoad(image,vec2i(pos.xy),0);
          let light=(exp2(c.rgb*log2(49.0))-1.0)/12.0;
          let rgb=select(1.055*pow(light,vec3f(1./2.4))-.055,12.92*light,light<vec3f(.0031308));
          return vec4f(rgb,c.a);
        }`})
      const pipeline=await device.createRenderPipelineAsync({layout:'auto',
        vertex:{module:shader,entryPoint:'vertex'},
        fragment:{module:shader,entryPoint:'fragment',targets:[{format:'rgba16float'}]}})
      if(await device.popErrorScope()||id!==version)throw Error('SDR')
      let input,group
      const fail=()=>{if(version===id)reset()}
      device.lost.then(fail)
      device.addEventListener('uncapturederror',fail)
      current={
        draw(){
          const w=source.width,h=source.height
          if(!input||surface.width!==w||surface.height!==h){
            surface.width=w;surface.height=h
            input?.destroy()
            input=device.createTexture({size:[w,h],format:'rgba8unorm',
              usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST})
            group=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[{binding:0,resource:input.createView()}]})
          }
          device.queue.copyExternalImageToTexture({source},{texture:input,premultipliedAlpha:true},[w,h])
          const encoder=device.createCommandEncoder()
          const pass=encoder.beginRenderPass({colorAttachments:[{view:ctx.getCurrentTexture().createView(),
            loadOp:'clear',clearValue:[0,0,0,0],storeOp:'store'}]})
          pass.setPipeline(pipeline);pass.setBindGroup(0,group);pass.draw(3);pass.end()
          device.queue.submit([encoder.finish()])
          if(!surface.isConnected)source.after(surface)
          source.style.opacity='0'
          source.dataset.output='extended'
        },
        release(){surface.remove();ctx.unconfigure();input?.destroy();device.destroy()}
      }
    }catch{device?.destroy()}
  }
  high.addEventListener('change',change)
  change()
  return {
    get active(){return !!current},
    present(){try{current.draw();return true}catch{reset();return false}},
    dispose(){high.removeEventListener('change',change);reset()}
  }
}
