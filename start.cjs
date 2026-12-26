'use strict'
// Local launcher. Never inherit a production origin, local cloud keys, or the
// data directory of an existing TimeCabin server.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {spawn}=require('node:child_process')
const env=process.env
const port=Number(env.TIMECABIN_PORT||47653)
if(!Number.isInteger(port)||port<1024||port>65535)throw Error('TIMECABIN_PORT 需要在 1024 到 65535 之间')
const build=path.join(__dirname,'build')
const compiled=!process.argv.includes('--source')&&fs.existsSync(path.join(build,'index.html'))
const data=path.resolve(env.TIMECABIN_HOME||path.join(env.LOCALAPPDATA||os.homedir(),'TimeCabinShare','I6G2SVOG'))
for(const k of Object.keys(env))if(/^(CABIN_|PAN123_)/i.test(k))delete env[k]
env.CABIN_PORT=String(port)
env.CABIN_WEB_DIR=compiled?build:''
env.CABIN_DATA_DIR=data
env.CABIN_SKIP_COMPANION='1'
if(!compiled&&!fs.existsSync(path.join(__dirname,'index.html')))throw Error('请先完整解压下载的压缩包')
if(compiled)require('./verify.cjs')()
console.log('时光小屋  ·  '+(compiled?'生产版 I6G2SVOG':'源码模式'))
console.log('本机数据目录  '+data)
console.log('请保持此窗口打开，按 Ctrl+C 退出。')
process.once('uncaughtException',err=>{
  if(err.code==='EADDRINUSE')console.error('端口 '+port+' 已占用。请先关闭先前的窗口，或另外指定 TIMECABIN_PORT。')
  else console.error(err.message)
  process.exit(1)
})
require('./server.cjs')
if(process.argv.includes('--open')&&process.platform==='win32'){
  const target='http://127.0.0.1:'+port+'/'
  setTimeout(()=>{
    const launch=spawn(path.join(env.SystemRoot,'System32','rundll32.exe'),['url.dll,FileProtocolHandler',target],
      {stdio:'ignore',windowsHide:true,detached:true})
    launch.on('error',()=>console.log('请用浏览器打开 '+target))
    launch.unref()
  },320)
}
