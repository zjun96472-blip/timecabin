'use strict'
const http=require('node:http'),settings=require('./pan-settings.cjs')
const port=Number(process.env.CABIN_SETUP_PORT||4197)
const host='127.0.0.1:'+port
const server=http.createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Frame-Options','DENY')
  res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; form-action 'none'")
  res.setHeader('Content-Type','text/plain; charset=utf-8')
  if(req.headers.host!==host||req.url!=='/'||!['none','same-origin',undefined].includes(req.headers['sec-fetch-site'])){res.writeHead(403);return res.end()}
  if(req.method==='GET'){
    const c=settings.load()
    res.setHeader('Content-Type','text/html; charset=utf-8')
    return res.end(`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>时光小屋 · 云盘设置</title>
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <style>body{margin:0;color:#f5e8d2;background:radial-gradient(ellipse at top,#372731,#0b101c);min-height:100vh;font:15px/1.7 system-ui}main{max-width:440px;margin:auto;padding:6vh 22px}h1{font:26px serif;letter-spacing:3px}label{display:block;margin-top:15px}p,small{color:#d5c5ac}input,button{display:block;box-sizing:border-box;width:100%;background:#100f1a;color:white;border:1px solid #846952;border-radius:10px;padding:12px;font:inherit;margin:6px 0}button{background:#e7c389;color:#271f1e;cursor:pointer;margin:25px 0}output{color:#f4d297}</style>
    <main><small>时光小屋　/　本机设置</small><h1>连接 123 云盘</h1>
    <p>只在这台电脑上填写。凭据存放在本机用户目录中，请勿共享。留空会保留已保存的对应值。</p>
    <form autocomplete="off" method="post">
    <label>URL 鉴权密钥　${c.urlKey?'已保存':''}<input name="urlKey" type="password" autocomplete="off" placeholder="与流量包页面设置的密钥一致"></label>
    <label>Client ID　${c.clientID?'已保存':''}<input name="clientID" type="password" autocomplete="off"></label>
    <label>Client Secret　${c.clientSecret?'已保存':''}<input name="clientSecret" type="password" autocomplete="off"></label>
    <label>直链文件夹 ID（可选）<input name="folder" inputmode="numeric" placeholder="留空自动查找根目录下的「时光小屋」"></label>
    <small>还没有开发者权限时，可以先只保存鉴权密钥。</small>
    <button>保存到本机</button><output role="status"></output></form></main>
    <script>const form=document.querySelector('form');form.onsubmit=async e=>{e.preventDefault();const r=await fetch('/',{method:'POST',headers:{'X-Setup':'1','Content-Type':'application/json'},body:JSON.stringify(Object.fromEntries(new FormData(form)))});if(r.ok)form.reset();document.querySelector('output').textContent=await r.text()}</script></html>`)
  }
  if(req.method!=='POST'||req.headers.origin!=='http://'+host||req.headers['x-setup']!=='1'){res.writeHead(403);return res.end()}
  try{
    let s=''
    req.setEncoding('utf8')
    for await(const p of req){s+=p;if(s.length>4096)settings.fail(400,'内容过长')}
    const complete=settings.save(JSON.parse(s))
    res.end(complete?'配置已保存，可以关闭此页。云端连接还需验证。':'部分配置已保存，请补齐开放平台凭据和鉴权密钥。')
    if(complete)server.close()
  }catch(e){res.writeHead(e.status||400);res.end(e.status?e.message:'未保存，请检查本机权限')}
})
server.listen(port,'127.0.0.1')
setTimeout(()=>server.close(),3600000).unref()
