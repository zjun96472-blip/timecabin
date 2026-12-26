'use strict'
const {randomBytes,createHash}=require('node:crypto')
const {setTimeout:wait}=require('node:timers/promises')
const settings=require('./pan-settings.cjs')
const {fail}=settings
const apiHost='https://open-api.123pan.com'
const hash=bytes=>createHash('md5').update(bytes).digest('hex')
function validId(v){
  if(!Number.isSafeInteger(Number(v))||Number(v)<=0)fail(502,'云盘未返回有效的文件编号')
  return Number(v)
}
function normalize(value,uid){
  const u=new URL(value)
  if(u.protocol!=='https:'||u.username||u.password||u.port||
    !([uid+'.cdn.123clouddisk.com',uid+'.cdn.123clouddisk.cn'].includes(u.hostname)||
    (['vip.123pan.cn','vip.123pan.com'].includes(u.hostname)&&u.pathname.startsWith('/'+uid+'/'))))
    fail(502,'云盘直链域名与账号不符')
  u.search='';u.hash=''
  return u
}
function signed(link,uid,key,lifetime=300,nonce=randomBytes(16).toString('hex')){
  const u=normalize(link,uid)
  const expiry=Math.floor(Date.now()/1000)+lifetime
  const field=expiry+'-'+nonce+'-'+uid
  const digest=hash(decodeURIComponent(u.pathname)+'-'+field+'-'+key)
  u.searchParams.set('auth_key',field+'-'+digest)
  return u.href
}
function uploadOrigin(server){
  const u=new URL(server)
  if(u.protocol!=='https:'||u.port||u.username||u.password||
     !/\.(123pan\.com|123pan\.cn|123242\.com|123684\.com|123865\.com|123952\.com|123912\.com|123clouddisk\.com|123clouddisk\.cn)$/.test(u.hostname))
    fail(502,'请核对 123 云盘返回的上传节点域名')
  return u.origin
}
class Pan{
  constructor(config,transport=fetch){
    this.config=config
    this.transport=transport
    this.next=0
    this.token=null
  }
  async request(url,options={}){
    try{return await this.transport(url,{...options,redirect:'manual',signal:AbortSignal.timeout(60000)})}
    catch{fail(502,'123 云盘连接失败，请稍后重试')}
  }
  async call(route,data,method='GET',origin=apiHost,retry=true){
    const auth=route==='/api/v1/access_token'
    const headers={Platform:'open_platform'}
    if(!auth)headers.Authorization='Bearer '+await this.access()
    let body
    const url=new URL(route,origin)
    if(method==='GET')url.search=new URLSearchParams(data)
    else if(data instanceof FormData)body=data
    else{headers['Content-Type']='application/json';body=JSON.stringify(data)}
    if(!auth&&origin===apiHost){
      const time=Math.max(Date.now(),this.next)
      this.next=time+525
      await wait(time-Date.now())
    }
    const res=await this.request(url,{method,headers,body})
    const json=await res.json().catch(()=>null)
    if((res.status===401||json?.code===401)&&retry&&!auth){
      this.token=null
      return this.call(route,data,method,origin,false)
    }
    if(!res.ok||json?.code!==0){
      const code=Number(json?.code)||res.status
      fail(502,(auth?'开发者授权失败':'123 云盘请求未完成')+'（'+code+'）')
    }
    return json.data
  }
  async access(){
    if(!this.token||this.expires<Date.now()){
      if(!this.renew)this.renew=this.call('/api/v1/access_token',{clientID:this.config.clientID,clientSecret:this.config.clientSecret},'POST')
        .then(d=>{
          if(!d?.accessToken)fail(502,'123 云盘授权失败')
          this.token=d.accessToken
          this.expires=(Date.parse(d.expiredAt)||Date.now()+3600000)-300000
        }).finally(()=>{this.renew=null})
      await this.renew
    }
    return this.token
  }
  async account(){
    if(!this.uid)this.uid=validId((await this.call('/api/v1/user/info',{})).uid)
    return this.uid
  }
  async find(parent,name,kind){
    let cursor=0
    for(let i=0;i<100;i++){
      const result=await this.call('/api/v2/file/list',{parentFileId:parent,limit:100,lastFileId:cursor})
      const item=result.fileList.find(f=>!f.trashed&&f.type===kind&&f.filename===name)
      if(item)return validId(item.fileId)
      if(!result.lastFileId||result.lastFileId<0||result.lastFileId===cursor)break
      cursor=result.lastFileId
    }
    return null
  }
  async folder(){
    if(this.config.folder)return validId(this.config.folder)
    this.parent||=await this.find(0,'时光小屋',1)
    if(!this.parent)fail(409,'找不到根目录下的「时光小屋」，请设置专用直链文件夹编号')
    return this.parent
  }
  async direct(id){
    const uid=await this.account()
    const d=await this.call('/api/v1/direct-link/url',{fileID:validId(id)})
    if(!d?.url)fail(502,'未获得原始直链，请检查文件夹直链权限')
    return normalize(d.url,uid).href
  }
  sign(url,seconds){return signed(url,this.uid,this.config.urlKey,seconds)}
  async put(parent,filename,bytes,active){
    if(!active())fail(401,'小屋已锁定')
    const info=await this.call('/upload/v2/file/create',{parentFileId:parent,filename,etag:hash(bytes),size:bytes.length,duplicate:2,containDir:false},'POST')
    if(info.reuse)return validId(info.fileID)
    const {sliceSize,preuploadID,servers}=info
    if(!preuploadID||!Number.isSafeInteger(sliceSize)||sliceSize<1||!servers?.[0])fail(502,'无可用的上传节点')
    const origin=uploadOrigin(servers[0])
    for(let at=0,part=1;at<bytes.length;at+=sliceSize,part++){
      if(!active())fail(401,'小屋已锁定')
      const data=bytes.subarray(at,at+sliceSize)
      const form=new FormData()
      form.append('preuploadID',preuploadID)
      form.append('sliceNo',String(part))
      form.append('sliceMD5',hash(data))
      form.append('slice',new Blob([data]),filename+'.part'+part)
      await this.call('/upload/v2/file/slice',form,'POST',origin)
    }
    for(let n=0;n<18;n++){
      if(!active())fail(401,'小屋已锁定')
      const r=await this.call('/upload/v2/file/upload_complete',{preuploadID},'POST')
      if(r.completed)return validId(r.fileID)
      await wait(1200)
    }
    fail(504,'云盘合并超时，请在云盘核对上传结果')
  }
  async checkURL(url,verify){
    const positive=await this.request(this.sign(url),{headers:{Range:'bytes=0-31'}})
    if(![200,206].includes(positive.status)){
      await positive.body?.cancel()
      fail(409,'签名链接不可读，请检查 URL 鉴权密钥、时间和直链流量')
    }
    if(verify){
      const buf=Buffer.from(await positive.arrayBuffer())
      if(!verify.subarray(0,32).equals(buf.subarray(0,32)))fail(409,'云盘测试文件内容不符')
    }else await positive.body?.cancel()
    for(const candidate of [url,this.sign(url,-3600)]){
      const r=await this.request(candidate,{headers:{Range:'bytes=0-31'},cache:'no-store'})
      await r.body?.cancel()
      if(![401,403].includes(r.status))fail(409,'云盘未明确拒绝未签名或过期链接，请检查 URL 鉴权。已暂停上传')
    }
  }
  async preflight(active){
    await this.account()
    const parent=await this.folder()
    // Only this non-personal image may be sent before checking URL authentication.
    const name='cabin-auth-check-v1.png'
    const probe=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64')
    this.probe||=await this.find(parent,name,0)||await this.put(parent,name,probe,active)
    await this.checkURL(await this.direct(this.probe),probe)
    return parent
  }
}
let instance
function pan(){
  const c=settings.load()
  if(!settings.ready(c))fail(503,'还未连接 123 云盘，请先填写开放平台凭据和 URL 鉴权密钥')
  if(!instance||Object.keys(c).some(k=>c[k]!==instance.config[k]))instance=new Pan(c)
  return instance
}
module.exports={Pan,pan,signed,normalize,hash}
