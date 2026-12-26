'use strict'
const {randomBytes}=require('node:crypto')
const store=require('./vault-store.cjs')
const {fail}=store
let session=null,busy=false,writing=false,failures=[]
function revoke(){
  session=null
}
function json(res,data,status=200){
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'})
  res.end(JSON.stringify(data))
}
async function login(req,res,setup,cookie){
  failures=failures.filter(t=>Date.now()-t<60000)
  if(busy||failures.length>=5)fail(429,'请稍后再试，最多等待一分钟')
  busy=true
  try{
    let text=''
    req.setEncoding('utf8')
    for await(const part of req){
      text+=part
      if(text.length>2048)fail(400,'请求过长')
    }
    let input
    try{input=JSON.parse(text)}catch{fail(400,'请求格式有误')}
    await store.enter(input?.password,setup,input?.ticket,input?.nickname)
    revoke()
    // Keep the unlocked session in memory until lock, replacement login or restart.
    session={token:randomBytes(32).toString('hex')}
    failures=[]
    cookie(session.token)
    json(res,{unlocked:true,profile:store.profile()})
  }catch(e){if(e.status===401||e.status===403)failures.push(Date.now());throw e}
  finally{busy=false}
}
async function dispatch(req,res,route){
  const external=process.env.CABIN_ORIGIN
  const host=external?new URL(external).host:'127.0.0.1:'+req.socket.localPort
  const expected=external||'http://'+host
  if(external&&(!external.startsWith('https://')||req.headers['x-forwarded-proto']!=='https'))fail(403,'请使用 HTTPS')
  const origin=req.headers.origin,site=req.headers['sec-fetch-site']
  const post=req.method==='POST'
  if(req.headers.host!==host||(site&&site!=='same-origin'&&site!=='none')||
    ((post||origin)&&origin!==expected)||(post&&req.headers['x-cabin']!=='1'))fail(403,'请在小屋中操作')
  const name='cabin_'+req.socket.localPort
  const cookie=value=>res.setHeader('Set-Cookie',name+'='+value+'; Path=/vault; HttpOnly; SameSite=Strict'+(external?'; Secure':'')+(value?'':'; Max-Age=0'))
  const current=session
  const active=()=>!!current&&session===current&&
    (req.headers.cookie||'').split(/;\s*/).includes(name+'='+current.token)
  if(route.startsWith('/vault/friends/'))return require('./friends.cjs')(req,res,route.slice('/vault/friends/'.length),active,json)
  if(route==='/vault/status'&&req.method==='GET')return json(res,{ready:await store.configured(),unlocked:active(),profile:active()?store.profile():undefined,protectedSetup:store.protectedSetup(),storage:store.mode})
  if(post&&(route==='/vault/setup'||route==='/vault/login'))return login(req,res,route.endsWith('setup'),cookie)
  if(!active())fail(401,'小屋已锁定')
  if(post&&route==='/vault/lock'){revoke();cookie('');return json(res,{locked:true})}
  // Older tabs may still send a heartbeat until refreshed.
  if(post&&route==='/vault/touch')return json(res,{ok:true})
  if(req.method==='GET'&&route==='/vault/list')return json(res,await store.list())
  if(post&&route==='/vault/note')return json(res,await store.note(req,active),201)
  if(post&&route==='/vault/upload'){
    if(writing)fail(409,'请等上一份文件保存完成')
    writing=true
    try{return json(res,await store.upload(req,active),201)}
    finally{writing=false}
  }
  const m=/^\/vault\/media\/([a-f0-9]{32})(\/thumb)?$/.exec(route)
  if(m&&['GET','HEAD'].includes(req.method))return store.stream(req,res,m[1],!!m[2],active)
  fail(404,'没有找到文件')
}
module.exports=function vault(req,res,route){
  res.setHeader('Cache-Control','private, no-store')
  res.setHeader('Cross-Origin-Resource-Policy','same-origin')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  dispatch(req,res,route).catch(e=>{
    if(res.headersSent||res.destroyed)return res.destroy()
    if(e.status)return json(res,{error:e.message},e.status)
    if(e.code==='ENOENT')return json(res,{error:'找不到这份记录'},404)
    json(res,{error:e.code==='ENOSPC'?'磁盘空间不足':'无法保存或读取云盘记录，请稍后重试'},500)
  })
}
