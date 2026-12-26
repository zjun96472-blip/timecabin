'use strict'
const fs=require('node:fs/promises')
const path=require('node:path')
const crypto=require('node:crypto')
const settings=require('./pan-settings.cjs')
const {pan}=require('./pan123.cjs')
const {fail}=settings
const root=path.join(settings.dir,'media')
const chunk=1024*1024,maxFile=256*chunk
const filePath=id=>path.join(root,id+'.json')
function entry(id,m){
  return {...m.meta.note,id:'pan:'+id,privateId:m.fileID?id:undefined,thumb:m.meta.preview?'/vault/media/'+id+'/thumb':undefined}
}
async function list(){
  await fs.mkdir(root,{mode:0o700,recursive:true})
  const entries=[]
  let damaged=0
  for(const name of await fs.readdir(root)){
    if(!/^[0-9a-f]{32}\.json$/.test(name))continue
    const id=name.slice(0,-5)
    try{entries.push(entry(id,JSON.parse(await fs.readFile(filePath(id),'utf8'))))}
    catch{damaged++}
  }
  return {entries,damaged,connected:settings.ready()}
}
const types={
  travel:['image/jpeg','image/png','image/webp','image/avif','image/gif'],
  music:['audio/mpeg','audio/mp4','audio/x-m4a','audio/wav','audio/x-wav','audio/ogg','audio/flac','audio/x-flac','audio/aac','audio/webm']
}
function metadata(raw,size){
  let n
  try{n=JSON.parse(raw)}catch{}
  if(!n||!Object.hasOwn(types,n.kind)||!types[n.kind].includes(n.type)||
     !/^\d{4}\.\d{2}\.\d{2}$/.test(n.date)||!Number.isFinite(n.hour)||
     typeof n.name!=='string'||n.name.length>512||typeof n.text!=='string'||n.text.length>10000)
    fail(400,'请检查日期和文件格式，推荐 JPG、PNG 或 MP3')
  const preview=n.kind==='travel'?Buffer.from(String(n.thumb).split(',')[1]||'','base64'):null
  if(preview&&(!preview.length||preview[0]!==255||preview[1]!==216))fail(400,'缩略图无效')
  if(size<1||size>maxFile)fail(413,'文件为空或超过 256 MB')
  const note={kind:n.kind,date:n.date,name:n.name,text:n.text,hour:n.hour,wet:!!n.wet,savedAt:Date.now()}
  return {preview,meta:{type:n.type,note,size,preview:preview?.length||0}}
}

function ext(type){
  return {'image/png':'png','image/jpeg':'jpg','image/avif':'avif','image/gif':'gif','image/webp':'webp',
    'audio/mpeg':'mp3','audio/mp4':'m4a','audio/x-m4a':'m4a','audio/wav':'wav','audio/x-wav':'wav',
    'audio/ogg':'ogg','audio/flac':'flac','audio/x-flac':'flac','audio/aac':'aac','audio/webm':'webm'}[type]
}
async function upload(req,active){
  const cloud=pan()
  const size=Number(req.headers['content-length'])
  if(!Number.isSafeInteger(size)||size<5||size>maxFile+chunk+4)fail(413,'上传大小无效，单个文件上限 256 MB')
  const source=req.iterator({destroyOnReturn:false})
  let rest=Buffer.alloc(0)
  async function take(n){
    const b=Buffer.alloc(n)
    let i=0
    while(i<n){
      if(!rest.length){
        const {value,done}=await source.next()
        if(done)fail(400,'文件传输中断')
        rest=value
      }
      const count=rest.copy(b,i)
      rest=rest.subarray(count)
      i+=count
    }
    return b
  }
  const length=(await take(4)).readUInt32BE()
  if(length>chunk||length>size-5)fail(400,'无效的文件信息')
  const {meta,preview}=metadata(await take(length),size-length-4)
  const bytes=await take(meta.size)
  const parent=await cloud.preflight(active)
  const id=crypto.randomBytes(16).toString('hex')
  const name=meta.note.date+'-'+id+'.'+ext(meta.type)
  const fileID=await cloud.put(parent,name,bytes,active)
  const record={meta,fileID,uid:cloud.uid}
  await fs.mkdir(root,{recursive:true,mode:0o700})
  if(preview)await fs.writeFile(path.join(root,id+'.jpg'),preview,{flag:'wx',mode:0o600})
  const tmp=filePath(id)+'.part'
  await fs.writeFile(tmp,JSON.stringify(record),{flag:'wx',mode:0o600,flush:true})
  await fs.rename(tmp,filePath(id))
  if(!active())fail(401,'小屋已锁定')
  return entry(id,record)
}
const links=new Map()
async function stream(req,res,id,thumb,active){
  const record=JSON.parse(await fs.readFile(filePath(id),'utf8'))
  if(!record.fileID)fail(404,'当前记录没有附件')
  if(thumb){
    if(!record.meta.preview)fail(404,'没有缩略图')
    const data=await fs.readFile(path.join(root,id+'.jpg'))
    if(!active())fail(401,'小屋已锁定')
    res.writeHead(200,{'Content-Type':'image/jpeg','Content-Length':data.length,'Content-Security-Policy':"default-src 'none'; sandbox"})
    return res.end(req.method==='HEAD'?undefined:data)
  }
  const cloud=pan()
  if(record.uid!==await cloud.account())fail(403,'云盘账号已变更')
  let link=links.get(id)
  if(!link||link.expire<Date.now()){
    link={url:await cloud.direct(record.fileID),expire:Date.now()+600000}
    if(links.size>500)links.clear()
    links.set(id,link)
  }
  if(!active())fail(401,'小屋已锁定')
  res.writeHead(302,{Location:cloud.sign(link.url),'Content-Length':0})
  res.end()
}
async function note(req,active){
  let s=''
  req.setEncoding('utf8')
  for await(const p of req){s+=p;if(s.length>65536)fail(413,'文字过长')}
  let n
  try{n=JSON.parse(s)}catch{}
  if(!n||!['diary','film','travel','music','books'].includes(n.kind)||typeof n.text!=='string'||
    !n.text.trim()||n.text.length>10000||!Number.isFinite(n.hour)||!/^\d{4}\.\d{2}\.\d{2}$/.test(n.date))fail(400,'请检查文字和日期')
  if(!active())fail(401,'小屋已锁定')
  const id=crypto.randomBytes(16).toString('hex')
  const record={meta:{note:{kind:n.kind,date:n.date,text:n.text,wet:!!n.wet,hour:n.hour,savedAt:Date.now()}}}
  await fs.mkdir(root,{recursive:true,mode:0o700})
  const tmp=filePath(id)+'.part'
  await fs.writeFile(tmp,JSON.stringify(record),{flag:'wx',mode:0o600,flush:true})
  await fs.rename(tmp,filePath(id))
  return entry(id,record)
}
module.exports={...settings,list,upload,stream,note,mode:'pan'}
