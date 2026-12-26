'use strict'
const fs=require('node:fs')
const path=require('node:path')
const os=require('node:os')
const crypto=require('node:crypto')
const dir=path.resolve(process.env.CABIN_DATA_DIR||path.join(process.env.LOCALAPPDATA||os.homedir(),'TimeCabin','pan'))
const cfg=path.join(dir,'pan.json')
const owner=path.join(dir,'owner.json')
function fail(status,message){throw Object.assign(new Error(message),{status})}
function init(){fs.mkdirSync(dir,{recursive:true,mode:0o700})}
function load(){
  const c=fs.existsSync(cfg)?JSON.parse(fs.readFileSync(cfg,'utf8').replace(/^\uFEFF/,'')):{}
  return {clientID:process.env.PAN123_CLIENT_ID||c.clientID,clientSecret:process.env.PAN123_CLIENT_SECRET||c.clientSecret,
    urlKey:process.env.PAN123_URL_KEY||c.urlKey,folder:process.env.PAN123_FOLDER_ID||c.folder}
}
function ready(c=load()){return !!(c.urlKey&&c.clientID&&c.clientSecret)}
function save(input){
  const c=load()
  for(const k of ['clientID','clientSecret','urlKey','folder']){
    const s=String(input[k]||'').trim()
    if(!s)continue
    if(s.length>512||/\s/.test(s)||(k==='folder'&&!/^[1-9]\d{0,15}$/.test(s)))fail(400,'请检查内容及目录编号')
    c[k]=s
  }
  if(!c.urlKey&&!c.clientID)fail(400,'请先填写授权信息')
  if(!!c.clientID!==!!c.clientSecret)fail(400,'请同时填写 Client ID 和 Client Secret')
  init()
  const tmp=cfg+'.'+crypto.randomUUID()
  fs.writeFileSync(tmp,JSON.stringify(c),{mode:0o600,flag:'wx'})
  fs.renameSync(tmp,cfg)
  return ready(c)
}
function protectedSetup(){return !!process.env.CABIN_ORIGIN||fs.existsSync(path.join(dir,'setup.sha256'))}
function setupAllowed(ticket){
  if(!protectedSetup())return true
  const verifier=path.join(dir,'setup.sha256')
  if(!fs.existsSync(verifier)||typeof ticket!=='string')return false
  const code=ticket.replace(/[\s-]/g,'').toUpperCase()
  if(!/^[A-Z2-9]{16}$/.test(code))return false
  const hash=crypto.createHash('sha256').update(code).digest()
  const expected=Buffer.from(fs.readFileSync(verifier,'utf8').trim(),'hex')
  return expected.length===hash.length&&crypto.timingSafeEqual(hash,expected)
}
function profile(){
  const {nickname,bornAt}=JSON.parse(fs.readFileSync(owner,'utf8'))
  return {nickname:nickname||'',bornAt:bornAt||null}
}
async function enter(password,setup,ticket,nickname){
  init()
  if(fs.existsSync(owner)===setup)fail(409,'小屋已更新，请刷新后继续')
  if(setup&&!setupAllowed(ticket))fail(403,'入住码不正确，请核对后再试')
  if(setup&&(typeof nickname!=='string'||!nickname.trim()||nickname.trim().length>24||/[\u0000-\u001f]/.test(nickname)))fail(400,'请填写你喜欢的称呼')
  if(typeof password!=='string'||password.length<12||password.length>256)fail(400,'请使用 12 至 256 个字符的口令')
  const record=setup?{salt:crypto.randomBytes(16).toString('hex')}:JSON.parse(fs.readFileSync(owner,'utf8'))
  const check=await require('node:util').promisify(crypto.scrypt)(password,record.salt,32,{N:65536,r:8,p:1,maxmem:128<<20})
  if(setup){
    const tmp=owner+'.'+crypto.randomUUID()
    fs.writeFileSync(tmp,JSON.stringify({...record,nickname:nickname.trim(),bornAt:Date.now(),check:check.toString('hex')}),{mode:0o600,flag:'wx',flush:true})
    try{fs.linkSync(tmp,owner)}catch(e){
      if(e.code==='EEXIST')fail(409,'小屋已有主人，请刷新后登录')
      throw e
    }finally{fs.unlinkSync(tmp)}
    if(protectedSetup())fs.rmSync(path.join(dir,'setup.sha256'),{force:true})
  }
  else if(!crypto.timingSafeEqual(check,Buffer.from(record.check,'hex')))fail(401,'口令不正确')
}
module.exports={protectedSetup,profile,dir,load,save,ready,fail,init,enter,configured:()=>fs.existsSync(owner)}
