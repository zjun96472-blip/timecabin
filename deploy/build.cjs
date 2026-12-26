'use strict'
// Run from the project root. Only the public graph reachable from vault.js is bundled.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib')
const esbuild=require('esbuild')
const root=path.resolve(__dirname,'..')
const out=path.resolve(root,'build')
const common={absWorkingDir:root,write:false,metafile:true,bundle:true,minify:true,
  outdir:'build/static',entryNames:'[name]-[hash]',chunkNames:'shared-[hash]',
  target:['es2022'],charset:'utf8',legalComments:'inline'}
async function build(){
  let html=fs.readFileSync(path.join(root,'index.html'),'utf8').replace(/^\uFEFF/,'')
  const styles=Array.from(html.matchAll(/<link rel="preload" as="style" href="([^"]+)">/g),m=>m[1])
  const css=await esbuild.build({...common,stdin:{contents:styles.map(file=>'@import "'+file+'";').join('\n'),loader:'css',resolveDir:root},
    loader:{'.woff2':'dataurl'}})
  const js=await esbuild.build({...common,entryPoints:['vault.js'],format:'esm',splitting:true,
    // The existing prebuilt engine declares depthBuffer:false twice.
    logOverride:{'duplicate-object-key':'silent'}})
  const graph=js.metafile.outputs
  const entry=Object.keys(graph).find(file=>graph[file].entryPoint==='vault.js')
  const initial=new Set()
  function visit(file){
    if(initial.has(file))return
    initial.add(file)
    for(const imp of graph[file].imports)if(imp.kind==='import-statement')visit(imp.path)
  }
  visit(entry)
  const asset=file=>'/static/'+path.basename(file)
  const preloads=Array.from(initial).sort((a,b)=>graph[b].bytes-graph[a].bytes)
    .map(file=>'<link rel="modulepreload" href="'+asset(file)+'">').join('\n')
  if(!html.includes("import('./vault.js')")||!styles.length||css.outputFiles.length!==1)throw Error('入口文件已改变')
  html=html.replace('<!-- start-preloads -->',preloads)
    .replace("import('./vault.js')","import('"+asset(entry)+"')")
    .replace(/<link rel="preload" as="style" href="[^"]+">\s*/g,'')
    .replace(/<link rel="preload" as="font"[^>]*>/,'')
    .replace('<style>', '<link rel="preload" as="style" href="'+asset(css.outputFiles[0].path)+'">\n<style>')
  const files=[...js.outputFiles,...css.outputFiles]
  const names=new Set(files.map(f=>path.basename(f.path)))
  for(const item of Object.values(graph)){
    for(const imp of item.imports)if(imp.external||!names.has(path.basename(imp.path)))throw Error('缺少依赖 '+imp.path)
  }
  fs.mkdirSync(path.join(out,'static'),{recursive:true})
  // Retain old hashed assets so pages open during a release can still enter the study.
  for(const f of [...files,{path:path.join(out,'index.html'),contents:Buffer.from(html)}]){
    if(f.path!==path.join(out,'index.html')&&!/^[a-z]+-[A-Z0-9]{8}\.(js|css)$/.test(path.basename(f.path)))throw Error(f.path)
    const gz=zlib.gzipSync(f.contents,{level:9})
    fs.writeFileSync(f.path+'.gz',gz)
    fs.writeFileSync(f.path,f.contents)
    console.log(path.basename(f.path),gz.length,'gzip bytes')
  }
  fs.writeFileSync(path.join(out,'release.txt'),['index.html',...files.map(f=>'static/'+path.basename(f.path))].flatMap(f=>[f,f+'.gz']).join('\n')+'\n')
}
build().catch(err=>{console.error(err);process.exitCode=1})
