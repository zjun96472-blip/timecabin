// All sounds except the listener's own record are synthesized in the browser.
export function soundscape(toast){
  const button=document.getElementById('sound')
  let ctx,master,rain,noise,enabled=false,wet=0,dropTimer
  function layer(type,freq,q,level,parent,loop=true){
    const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain()
    source.buffer=noise;source.loop=loop
    filter.type=type;filter.frequency.value=freq;filter.Q.value=q
    gain.gain.value=level
    source.connect(filter).connect(gain).connect(parent)
    source.start(0,Math.random()*3)
    return {source,filter,level:gain.gain}
  }
  function setup(){
    ctx=new AudioContext()
    noise=ctx.createBuffer(2,ctx.sampleRate*8,ctx.sampleRate)
    for(let i=0;i<2;i++){
      const channel=noise.getChannelData(i)
      for(let j=0;j<channel.length;j++)channel[j]=Math.random()*2-1
    }
    master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination)
    rain=ctx.createGain();rain.gain.value=wet;rain.connect(master)
    layer('lowpass',680,.32,.29,rain)
    layer('bandpass',1920,1.2,.065,rain)
    layer('bandpass',5900,.7,.022,rain)
  }
  function drizzle(){
    if(!enabled)return
    if(wet>.1){
      const now=ctx.currentTime
      const hit=layer('bandpass',1200+Math.random()*2200,8,.001,rain,false)
      hit.level.linearRampToValueAtTime(.04+Math.random()*.09,now+.004)
      hit.level.exponentialRampToValueAtTime(.0001,now+.09)
      hit.source.stop(now+.1)
    }
    dropTimer=setTimeout(drizzle,50+Math.random()*205)
  }
  button.onclick=async()=>{
    try{
      if(!ctx)setup()
      if(ctx.state!=='running')await ctx.resume()
      enabled=!enabled
      master.gain.setTargetAtTime(enabled?.62:0,ctx.currentTime,.09)
      clearTimeout(dropTimer)
      if(enabled)drizzle()
      button.setAttribute('aria-pressed',String(enabled))
      document.getElementById('soundState').textContent=enabled?'已开启':'已关闭'
    }catch{toast('当前浏览器无法打开环境声')}
  }
  return {
    rain(amount){
      if(amount===wet)return
      wet=amount
      if(ctx)rain.gain.setTargetAtTime(wet,ctx.currentTime,.18)
    },
    flip(){
      if(!enabled)return
      const now=ctx.currentTime
      const paper=layer('bandpass',1150,1.1,.0001,master,false)
      paper.filter.frequency.exponentialRampToValueAtTime(4900,now+.42)
      paper.filter.frequency.exponentialRampToValueAtTime(1300,now+.87)
      for(const [dt,v] of [[.18,.077],[.29,.028],[.52,.108],[.7,.017],[.82,.057],[.99,.0001]]){
        paper.level.exponentialRampToValueAtTime(v,now+dt)
      }
      paper.source.stop(now+1)
    }
  }
}
