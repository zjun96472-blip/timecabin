// Loopback-only model adapter. No request logging and no remote provider.
const http=require('node:http')
const {spawn}=require('node:child_process')
const {setTimeout:wait}=require('node:timers/promises')
const fs=require('node:fs')
const exe=process.env.CABIN_OLLAMA||''
const models=process.env.CABIN_MODELS||''
const {compose}=require('./writing.cjs')
const model=process.env.CABIN_MODEL==='4b'?'qwen3.5:4b-q4_K_M':'qwen3.5:9b-q4_K_M'
// Leave room for the WebGL scene on this machine's 12 GB card.
const placement=model.includes(':9b')?{num_gpu:24,num_batch:256}:{}
const bridge=4174
const childPort=11437
const host='127.0.0.1'
const api='http://'+host+':'+childPort
let boot,child
function free(){
  const probe=http.createServer()
  return new Promise((yes,no)=>{
    probe.on('error',no)
    probe.listen(childPort,host,()=>probe.close(yes))
  })
}
async function startModel(){
  if(!fs.existsSync(exe)||!fs.existsSync(models))throw Error('未找到本机 Ollama 或模型目录')
  await free()
  const proc=spawn(exe,['serve'],{
    windowsHide:true,stdio:'ignore',
    env:{...process.env,OLLAMA_MODELS:models,OLLAMA_HOST:host+':'+childPort,
      OLLAMA_NO_CLOUD:'1',OLLAMA_NOPRUNE:'1',OLLAMA_KEEP_ALIVE:'5m',OLLAMA_NUM_PARALLEL:'1',OLLAMA_MAX_LOADED_MODELS:'1',OLLAMA_DEBUG:'0'}
  })
  child=proc
  function stopped(){if(child===proc){child=null;boot=null}}
  proc.once('error',stopped);proc.once('exit',stopped)
  for(let i=0;i<75&&child===proc;i++){
    await wait(200)
    try{
      const r=await fetch(api+'/api/tags',{signal:AbortSignal.timeout(1200)})
      if((await r.json()).models?.some(m=>m.name===model))return
      break
    }catch{}
  }
  proc.kill()
  throw Error('本地模型尚未就绪')
}
async function infer(messages,limit,temperature,signal){
  if(!boot)boot=startModel().catch(err=>{boot=null;throw err})
  await boot
  if(!child)throw Error('本地模型服务已停止')
  const r=await fetch(api+'/api/chat',{method:'POST',signal,
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({model,messages,stream:false,think:false,keep_alive:'5m',
      options:{...placement,temperature,num_predict:limit,num_ctx:8192,repeat_penalty:temperature===0?1:1.07}})})
  if(!r.ok)throw Error('本机推理未完成')
  const data=await r.json()
  const answer=data.message?.content?.replace(/<think>[\s\S]*?<\/think>/g,'').trim()
  if(data.model!==model||!answer||data.done_reason==='length')throw Error('回复不完整，请重试')
  return answer
}
function serve(port=4173){
  const origin='http://'+host+':'+port
  let busy=false
  const server=http.createServer(async(req,res)=>{
    function send(status,data){
      res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'})
      res.end(JSON.stringify(data))
    }
    if(req.headers.host!==host+':'+bridge||req.headers.origin!==origin||req.url!=='/diary')return send(403,{})
    res.setHeader('Access-Control-Allow-Origin',origin)
    res.setHeader('Access-Control-Allow-Methods','POST, OPTIONS')
    res.setHeader('Access-Control-Allow-Headers','Content-Type')
    if(req.method==='OPTIONS')return send(204,{})
    if(req.method!=='POST'||req.headers['content-type']!=='application/json')return send(400,{})
    if(busy)return send(429,{error:'小灯正在回复另一段对话，请稍后重试。'})
    busy=true
    const ctl=new AbortController()
    res.on('close',()=>{if(!res.writableEnded)ctl.abort()})
    try{
      let body=''
      req.setEncoding('utf8')
      for await(const part of req){
        body+=part
        if(body.length>120000)return send(413,{error:'对话过长，请分段整理。'})
      }
      const input=JSON.parse(body)
      const a=input.messages
      if(!['chat','draft'].includes(input.mode)||!Array.isArray(a)||!a.some(m=>m.role==='user')||
        !a.every(m=>['user','assistant'].includes(m.role)&&typeof m.content==='string'&&m.content.trim()))return send(400,{})
      const signal=AbortSignal.any([ctl.signal,AbortSignal.timeout(150000)])
      const reply=await compose(input,(messages,limit,temp)=>infer(messages,limit,temp,signal))
      send(200,{reply,model})
    }catch(err){
      if(!res.destroyed)send(503,{error:'本地模型暂时没有完成回复，请重试。'})
    }finally{busy=false}
  })
  server.on('error',e=>console.error('小屋本地对话端口不可用',e.code))
  process.once('exit',()=>child?.kill())
  server.listen(bridge,host,()=>console.log('时光小屋 · 本地对话已就绪'))
}
if(require.main===module)serve()
module.exports={serve}
