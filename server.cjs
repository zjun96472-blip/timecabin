const http=require('node:http')
const fs=require('node:fs')
const path=require('node:path')
const vault=require('./vault.cjs')
const mime={'.jpg':'image/jpeg','.woff2':'font/woff2','.txt':'text/plain; charset=utf-8','.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.glb':'model/gltf-binary'}
const files=new Set(['index.html','tour.js','vault.js','fullscreen.js','vault.css','firstlight.js','outside.js','traveller.js','brick-traveller.js','porch.js','footpath.js','outfit.js','cinema.js','extended-screen.js','threshold.js','walk-in.js','little-lamp.js','valley.js','timber.js','brick-kit.js','brick-study.js','brick-house.js','joinery.js','basin.js','alpine-data.js','assets/firstlight.woff2','assets/firstlight-OFL.txt','app.js','memories.js','styles.css','panels.css','world.js','objects.js','weather.js','local-weather.js','districts.js','assets/districts.js','wall-almanac.js','passage.css','passage.js','cosmos.js','keepsakes.js','archive.js','chat.js','recollection.js','notebook.js','notebook.css','chat.css','sound.js','vendor/engine.js','assets/study.glb'])
// Optional local preview of the same files served by nginx.
const web=process.env.CABIN_WEB_DIR&&path.resolve(process.env.CABIN_WEB_DIR)
http.createServer((req,res)=>{
  const route=req.url.split('?')[0]
  res.setHeader('X-Frame-Options','DENY')
  res.setHeader('Referrer-Policy','no-referrer')
  if(route.startsWith('/vault/'))return vault(req,res,route)
  const name=route==='/'?'index.html':route.slice(1)
  const hashed=web&&/^static\/[a-z]+-[A-Z0-9]{8}\.(js|css)$/.test(name)
  if((!hashed&&!files.has(name))||!['GET','HEAD'].includes(req.method)){
    res.writeHead(404);return res.end('Not found')
  }
  const file=path.join(web&&(hashed||name==='index.html')?web:__dirname,name)
  fs.stat(file,(err,stat)=>{
    if(err){res.writeHead(404);return res.end('Missing file')}
    res.writeHead(200,{'Content-Type':mime[path.extname(name)],'Content-Length':stat.size,'Cache-Control':hashed?'public, max-age=31536000, immutable':'no-cache'})
    if(req.method==='HEAD')return res.end()
    fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res)
  })
}).listen(Number(process.env.CABIN_PORT || 4173),'127.0.0.1',function(){
  if(this.address().port===4173&&process.env.CABIN_SKIP_COMPANION!=='1')require('./companion.cjs').serve(4173)
  console.log('时光小屋 http://127.0.0.1:'+this.address().port+'/')
})
