'use strict'
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),zlib=require('node:zlib')
const assert=require('node:assert/strict')
const read=name=>fs.readFileSync(path.join(__dirname,name))
function verify(){
  const manifest=new Map()
  for(const line of read('production.sha256').toString().trim().split(/\r?\n/)){
    const m=/^([0-9a-f]{64})  (build\/index\.html|build\/static\/[a-z]+-[A-Z0-9]{8}\.(?:js|css)|assets\/study\.glb|vendor\/engine\.js)$/.exec(line)
    assert.ok(m,'文件清单无效')
    manifest.set(m[2],m[1])
  }
  assert.equal(manifest.size,11)
  const files=read('build/release.txt').toString().trim().split(/\r?\n/).map(n=>'build/'+n)
  const expected=[]
  for(const [name,hash] of manifest){
    const bytes=read(name)
    assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),hash,'文件与生产记录不同 '+name)
    if(name.startsWith('build/')){
      expected.push(name,name+'.gz')
      assert.ok(zlib.gunzipSync(read(name+'.gz')).equals(bytes),'gzip 内容不一致 '+name)
    }
  }
  assert.deepEqual(files.sort(),expected.sort())
  assert.ok(read('build/index.html').includes('vault-I6G2SVOG.js'))
  if(require.main===module)console.log('已核对生产版的 11 个网页与模型文件、9 份 gzip 副本。')
}
module.exports=verify
if(require.main===module)verify()
