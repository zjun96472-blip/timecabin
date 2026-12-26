'use strict'
// One cabin, separate friend passcodes. Only the owner can approve or remove
// an application. No friend token is ever accepted by the owner's vault.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const derive=require('node:util').promisify(crypto.scrypt)
const {dir,configured,fail}=require('./pan-settings.cjs')
const file=path.join(dir,'friends.json')
const sessions=new Map(),limits=new Map()
const random=n=>crypto.randomBytes(n).toString('hex')
let book,computing=0
function records(){
  if(!book){
    book=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{salt:random(32),members:[]}
  }
  return book.members
}
function replace(members){
  const next={...book,members}
  const tmp=file+'.'+random(12)
  fs.writeFileSync(tmp,JSON.stringify(next),{mode:0o600,flag:'wx',flush:true})
  fs.renameSync(tmp,file)
  book=next
}
function publicList(){
  return records().map(({id,name,approved,created})=>({id,name,approved,created}))
}
async function body(req){
  let raw=''
  req.setEncoding('utf8')
  for await(const part of req){
    raw+=part
    if(raw.length>2048)fail(400,'请求过长')
  }
  try{return JSON.parse(raw)||{}}catch{fail(400,'请求格式有误')}
}
function limit(req,apply){
  const now=Date.now()
  const ip=process.env.CABIN_ORIGIN&&req.headers['x-real-ip']||req.socket.remoteAddress
  for(const [key,item] of limits)if(item.until<=now)limits.delete(key)
  const key=(apply?'apply:':'login:')+ip
  const item=limits.get(key)||{until:now+60000,count:0}
  if(computing>=2||item.count>=(apply?5:10)||limits.size>4000)fail(429,'操作太频繁，请稍后再试')
  item.count++;limits.set(key,item)
}
function secret(value){
  const s=typeof value==='string'?value.normalize('NFC').trim():''
  if([...s].length<8||s.length>128||/[\u0000-\u001f]/.test(s))fail(400,'暗号至少 8 个字，最多 128 个字符')
  return s
}
async function identify(password){
  // No public username is required. Use a random per-cabin salt for one
  // slow lookup, then a random per-member salt for the stored verifier.
  records()
  computing++
  try{
    return await derive(password,book.salt,32,{N:32768,r:8,p:3,maxmem:64<<20})
  }finally{computing--}
}
const verifier=(key,salt)=>crypto.createHmac('sha256',key).update(salt).digest()
function prune(){
  for(const [token,s] of sessions)if(s.expires<=Date.now())sessions.delete(token)
}
module.exports=async function friends(req,res,route,owner,json){
  const send=value=>json(res,value)
  const post=req.method==='POST',get=req.method==='GET'
  const name='cabin_friend_'+req.socket.localPort
  function cookie(value){
    res.setHeader('Set-Cookie',name+'='+value+'; Path=/vault/friends; HttpOnly; SameSite=Strict'+
      (process.env.CABIN_ORIGIN?'; Secure':'')+(value?'':'; Max-Age=0'))
  }
  const token=(req.headers.cookie||'').split(/;\s*/).find(s=>s.startsWith(name+'='))?.slice(name.length+1)
  prune()
  if(get&&route==='status'){
    const current=sessions.get(token)
    const member=current&&records().find(m=>m.id===current.id&&m.approved)
    return send({ready:configured(),approved:!!member,name:member?.name,id:member?.id})
  }
  if(post&&route==='logout'){
    sessions.delete(token);cookie('');return send({ok:true})
  }
  if(post&&(route==='login'||route==='apply')){
    if(!configured())fail(403,'小屋暂未开放')
    const apply=route==='apply'
    const input=await body(req)
    limit(req,apply)
    const nickname=typeof input.name==='string'?input.name.normalize('NFC').trim():''
    if(apply&&(!nickname||nickname.length>24||/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/.test(nickname)))fail(400,'请填写 1 至 24 字的称呼')
    const key=await identify(secret(input.password))
    // No await between checking the latest list and atomically replacing it.
    const all=records()
    const match=all.find(m=>crypto.timingSafeEqual(verifier(key,m.salt),Buffer.from(m.check,'hex')))
    if(apply){
      if(match||all.some(m=>m.name.toLowerCase()===nickname.toLowerCase()))fail(409,'称呼或暗号已使用，请换一个，或直接用暗号进门。')
      if(all.filter(m=>!m.approved).length>=100)fail(429,'待处理申请较多，请联系屋主。')
      const salt=random(16),id=random(16)
      replace([{id,name:nickname,created:Date.now(),approved:false,salt,check:verifier(key,salt).toString('hex')},...all])
      return send({pending:true,number:id.slice(0,8).toUpperCase()})
    }
    if(!match)fail(401,'暗号不正确或已失效，请核对后重试。')
    if(!match.approved)fail(403,'申请 '+match.id.slice(0,8).toUpperCase()+' 正在等屋主批准。')
    sessions.delete(token)
    const next=random(32)
    const existing=[...sessions.entries()].filter(([,s])=>s.id===match.id)
    if(existing.length>=5)sessions.delete(existing[0][0])
    sessions.set(next,{id:match.id,expires:Date.now()+86400000})
    cookie(next)
    return send({approved:true,id:match.id,name:match.name})
  }
  if(!owner())fail(401,'仅屋主可以管理来访')
  if(get&&route==='list')return send({members:publicList()})
  if(post&&route==='decide'){
    const {id,action}=await body(req)
    if(!owner())fail(401,'请重新登录')
    const all=records(),member=all.find(m=>m.id===id)
    if(!member||!(member.approved?['revoke']:['approve','reject']).includes(action))fail(409,'申请状态已变化，请刷新名单')
    if(action==='approve')replace(all.map(m=>m===member?{...m,approved:true}:m))
    else{
      replace(all.filter(m=>m!==member))
      for(const [k,s] of sessions)if(s.id===id)sessions.delete(k)
    }
    return send({members:publicList()})
  }
  fail(404,'没有找到此操作')
}
