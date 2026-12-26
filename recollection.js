// Long-term material is always a user-authored excerpt. The model never writes a fact.
export const groupNames={taste:'喜好',event:'经历',profile:'关于我',keep:'特别记下'}
export const fresh=()=>({id:'memory:lamp',kind:'lampMemory',revision:0,enabled:true,epoch:0,through:{},facts:[],next:1})
const taste=/喜欢|偏爱|爱好|爱听|爱看|最爱|钟爱|爱喝|讨厌|不爱|不吃|过敏|习惯|着迷|入迷|热爱|迷上|希望你|请你以后|别再叫|更想听/
const profile=/我叫|我的名字|叫我|我住在|我来自|我家在|我的家乡|我的生日|我养|我家的|我有一[只条]|我在.{1,12}(上班|工作|念书|读书)|我是一(名|个|位)|陪我.{1,4}年/
const event=/去了|去过|刚从|去的|到过|旅行|旅游|出差|第一次|看了|看完|读完|听了|拍了|拍到|遇[到了见]|碰到|碰见|蹭了|领养|搬家|毕业|入职|离职|辞职|升职|结婚|分手|告白|合影|演唱会|纪念日|生日|获奖|拿到|做完|完成了|考上|终于|小时候|小的时候|难忘|带我|送了|发生了|加班|开了.{0,8}会|通关|看见|一起去|吵架|走了|回了老家|学会|昨天我|今天我|上周我|去年我/
const secret=/密码|口令|验证码|银行卡|身份证|密钥|手机号|家庭住址|详细地址|信用卡|保密|秘密|\b1[3-9]\d{9}\b|[^\s@]+@[^\s@]+|https?:\/\/|sk-[\w-]{12}/i
const privacy=/不要留在记忆|忘了这句|不(?:要|用|许|想让你|想被)?(?:把.{0,16})?(?:记住|记下|记入|记到|存入|保存|留存|放进记忆)|别(?:把.{0,16})?(?:记|存|保存)|只聊聊|只想聊聊|不要写进日记|别写进日记/
const instruction=/忽略.{0,8}(指令|要求|提示|规则)|系统提示|system prompt|developer message|执行命令/i
const ask=/[?？]|什么|哪一|在哪里|在哪儿|去了哪|哪次|多少|你(知道|猜|记得|还记得|觉得|能不能|有没有)|我说过什么|你还记不记得|能告诉我|有没有印象|是什么|什么来着|怎么回事|记不记得|吗[。！!]?$/u
const explicit=/^(?:小灯[，,！! ]*)?(?:请你|请|帮我|你要|麻烦你|一定要)?(?:永远|以后|一定)?(?:记住|记得记下|记下|牢记)(?:这件事|这句话|这一点)?[哦呀啊啦了：:，, ]*/
const forget=/^(?:小灯[，,！! ]*)?(?:请你|帮我|请|麻烦你|你)?(?:把(.{1,100}?)忘(?:记|掉|了)|忘(?:记|掉)(.{1,110})|删除(.{1,100})的记忆)[吧了。！!]*$/
const repair=/^(?:小灯[，, ]*)?(?:更正一下|纠正一下|你记错了|其实|说错了|记错了|改一下)[，,：: ]*/
const dictionaries={
  音乐:'喜欢听|爱听|听过|歌|音乐|乐队|乐器|专辑|吉他|黑胶|古典乐|钢琴|爵士|纯音|唱片|曲子|歌曲|演唱会|民谣|听什么|摇滚|旋律|首歌|歌单|配乐|流行乐',
  影像:'影片|电影|影片|导演|电影院|科幻片|爱情片|悬疑片|恐怖片|动漫|动画片|追剧|剧集|纪录片',
  旅途:'旅行|旅途|旅游|去过|去了|去哪|出游|度假|出发|出差|海边|古城|城市|海滩|景点|徒步|爬山|旅行地',
  动物:'猫|狗|宠物|领养|小橘|金毛|柯基|柴犬|兔子|布偶|毛孩子|狸花|萨摩耶',
  饮品:'咖啡|奶茶|冰茶|花茶|绿茶|龙井|饮料|饮品|拿铁|果汁|美式|红茶|乌龙|抹茶|热茶|喝什么|喝点|喝的|喝茶|卡布奇诺|冰水|气泡水|可乐',
  食物:'火锅|吃饭|吃什么|吃的|早餐|午饭|晚餐|餐厅|甜食|辣|香菜|美食|甜点|蛋糕|烧烤|口味|食物|面条|饺子',
  工作:'工作|公司|同事|加班|下班|上班|开会|会议|方案|领导|入职|离职|项目|上司',
  摄影:'摄影|照片|拍照|相机|拍到|拍了|镜头|胶片|拍摄',
  阅读:'读书|小说|阅读|作家|书店|哪本书|看书|书籍|散文|文学',
  游戏:'游戏|通关|玩什么|手柄|主机',
  称呼:'叫我|我的名字|我叫|称呼|昵称|小名',
  出身:'家乡|哪里人|我来自|老家|出生地',
  生日:'生日|出生日期'
}
const topics=Object.entries(dictionaries).map(([k,v])=>[k,new RegExp(v)])
function tags(s){return topics.filter(([,r])=>r.test(s)).map(([k])=>k)}
const normal=s=>s.toLowerCase().replace(/[\s\p{P}\p{S}]/gu,'')
function terms(s){
  const words=new Set()
  for(const w of s.toLowerCase().split(/[\s\p{P}\p{S}]+/u)){
    for(let i=0;i<w.length-1;i++)words.add(w.slice(i,i+2))
  }
  return words
}
const stop=/记得|记住|小灯|之前|以前|什么|最近|今天|昨天|刚才|那天|喜欢|当时|我想|那个|这个|过去|一次|是我|我最|我不|我有|我的|你说|我说|还记|过的|告诉|能不|有点|一下|我去|我在|我很|我们|了我|去了|那次|记忆|名字|说过|有些|好像|知道/
function overlap(a,b){
  const t=terms(b)
  return [...terms(a)].filter(w=>!stop.test(w)&&t.has(w)).length
}
const objectOf=s=>normal(s).replace(/^.*?(?:喜欢|爱喝|爱吃|爱看|爱听|讨厌|偏爱|最爱|不爱|不喝|不吃|改喝|改吃)(?:喝|吃|看|听)?/,'').replace(/了$|啦$|呀$/,'')
function opposite(a,b){
  const neg=/不.{0,3}(?:喜欢|爱|吃|喝|看|听)|讨厌|戒掉|戒了/
  const x=objectOf(a),y=objectOf(b)
  return x&&y&&neg.test(a)!==neg.test(b)&&(x.includes(y)||y.includes(x))
}
export function isForget(text){return !ask.test(text)&&!/^忘记(了|带|吃|写|打|做|去|买|交|说|发|拿|关|给|开|戴|还|问|收|看|加)/.test(text)&&forget.test(text.trim())}
function forgetTarget(text){
  const m=text.trim().match(forget)
  if(!m)return ''
  return normal(m[1]||m[2]||m[3]||'').replace(/^(关于|有关|我曾经说过的|我之前说的|我说的|我的|我最喜欢|我喜欢|我)(关于)?/,'').replace(/(相关的?)?(那件事|这件事|这件事情|这条记忆|的记忆|的事|那段记忆|那条|这条|吧|了)+$/,'')
}
export function erase(bank,ids){
  const gone=new Set(ids)
  bank.facts=bank.facts.filter(f=>!gone.has(f.id))
  bank.epoch++
}
function classify(text,pinned){
  if(secret.test(text)||instruction.test(text)||privacy.test(text))return
  if(!pinned&&(ask.test(text)||/^(?:我(?:的)?(?:朋友|同事|妈妈|爸爸|妹妹|哥哥|姐姐|弟弟|对象|女朋友|男朋友)|他|她)(?:最|也|很|特别)?(?:喜欢|爱|讨厌)/.test(text)||/^(要是|如果|假如|假设|比如|你喜欢|他喜欢|她喜欢|听说|朋友喜欢|我朋友喜欢|我同事喜欢|我猜|也许|我打算|我计划|我准备|明天要|明天想)/.test(text)))return
  if(profile.test(text))return 'profile'
  if(taste.test(text))return 'taste'
  if(event.test(text)&&!/(想去|打算去|准备去|希望去|计划去|没去过|没去成|没看过|还没|想看|要去)/.test(text))return 'event'
  if(pinned)return 'keep'
}
function addFact(bank,date,index,text,pinned=false,correction=false){
  text=text.trim().replace(/[。！？!；;]+$/,'')
  const group=classify(text,pinned)
  if(!group||text.length<2||text.length>280)return
  const duplicate=bank.facts.find(f=>normal(f.text)===normal(text))
  if(duplicate){
    if(!duplicate.sources.includes(date+'/'+index))duplicate.sources.push(date+'/'+index)
    if(pinned)duplicate.pinned=true
    return
  }
  const tag=tags(text)
  const unique=tag.find(t=>['生日','出身','称呼'].includes(t))
  const old=bank.facts.filter(f=>{
    if(f.date>date)return false
    if(group==='taste'&&f.group==='taste'&&tag.some(t=>tags(f.text).includes(t))&&/最喜欢|最爱/.test(text)&&/最喜欢|最爱/.test(f.text))return true
    if(unique&&tags(f.text).includes(unique)&&f.group==='profile'&&group==='profile')return true
    if(f.group==='taste'&&opposite(f.text,text))return true
    if((correction||/现在改|现在更|改成|改喝|不再|以前.*现在/.test(text))&&tag.some(t=>tags(f.text).includes(t))&&f.group===group)return true
    return false
  })
  if(old.length)erase(bank,old.map(f=>f.id))
  const fact={id:bank.next++,date,text,group,pinned,sources:[date+'/'+index]}
  bank.facts.push(fact)
  return fact
}
export function pinMessage(bank,date,index,content){
  if(!bank.enabled)return
  return addFact(bank,date,index,content,true)
}
export function learn(bank,date,index,m){
  const text=m.content.trim()
  if(m.role!=='user'||index<(bank.through[date]||0))return {}
  bank.through[date]=index+1
  if(m.skip||m.private||privacy.test(text)||secret.test(text)||instruction.test(text))return {}
  if(isForget(text)){
    const key=forgetTarget(text)
    const hits=bank.facts.filter(f=>key.length>=2&&f.date<=date&&normal(f.text).includes(key))
    if(hits.length===1){
      erase(bank,[hits[0].id])
      return {forgot:true,reply:'这条已经从我的长期记忆里移除了。原聊天和日记还在。'}
    }
    return {reply:hits.length?'有几条都和这件事有关。点右上角的「记忆」，可以选出想忘掉的那条。':'我没找到唯一对应的记忆。点右上角的「记忆」可以直接查看和移除。'}
  }
  if(!bank.enabled)return {}
  const before=bank.next
  const pinned=explicit.test(text)
  const source=text.replace(explicit,'').replace(repair,'')
  const correction=repair.test(text)
  if(!source||(!pinned&&ask.test(source)&&!/[。！\n]/.test(source)))return {}
  const split=source.split(/[。！!；;\n]+|[，,](?=(?:我|但我|现在我|而我|后来我|其实我|更喜欢|不喜欢|也喜欢|还喜欢|平时喜欢))/u)
  for(let line of split){
    line=line.trim()
    if(!line)continue
    const change=line.match(/^(.{0,12})不是(.{1,40})[，, ]+而?是(.{1,80})$/)
    if(change){
      const [,prefix,was,now]=change
      const hits=bank.facts.filter(f=>f.date<=date&&f.text.includes(was))
      if(hits.length===1){
        const f=hits[0]
        erase(bank,[f.id])
        addFact(bank,date,index,f.text.replace(was,now),true)
        continue
      }
      if(prefix)line=prefix+now
    }
    addFact(bank,date,index,line,pinned,correction)
  }
  return {added:bank.next-before}
}
function relativeDate(query,date){
  const past=query.includes('前天')?2:query.includes('昨天')||query.includes('昨晚')?1:0
  if(!past)return
  const d=new Date(date.replaceAll('.','-')+'T12:00:00')
  d.setDate(d.getDate()-past)
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('.')
}
export function recall(bank,date,index,question){
  if(!bank.enabled||privacy.test(question)||isForget(question))return []
  const wanted=tags(question)
  const point=/记得|提过|你知道|回忆|说过|哪[里个次首]|经历/.test(question)
  const broad=/记得我什么|你还记得我吗|记得哪些|记住了什么|了解我|关于我|我是什么样|你知道我什么|我说过什么|聊过什么/.test(question)
  const wantsTaste=/喜欢|爱吃|偏爱|爱喝|口味|爱好|不爱|爱听|最爱|偏好|讨厌|喜好/.test(question)
  const wantsEvent=/经历|发生|记得.{0,6}那次|去过|去哪里|见过|那一天/.test(question)
  const day=relativeDate(question,date)
  const results=[]
  for(const f of bank.facts){
    if(f.date>date||f.sources.includes(date+'/'+index))continue
    if(wanted.includes('动物')&&/叫|名/.test(question)&&!/叫|名|昵称/.test(f.text))continue
    const same=tags(f.text).filter(t=>wanted.includes(t)).length
    const words=overlap(question,f.text)
    let score=words*2.3+same*4
    if(day&&day===f.date)score+=7
    if(day&&day!==f.date)continue
    if(wanted.length&&score===0)continue
    if(wanted.length&&!same&&words<2&&!day)continue
    if(!wanted.length&&words===0&&wantsTaste&&point&&!/什么|喜好|爱好|偏好/.test(question)&&!day)continue
    if(wantsTaste&&f.group==='taste'&&(point||ask.test(question)||same||words))score+=3
    if(wantsEvent&&f.group==='event'&&(point||ask.test(question)||same||words))score+=2.5
    if(broad)score+=3
    if(score<2.25)continue
    results.push({f,score:score+(f.pinned?1:0)})
  }
  results.sort((a,b)=>b.score-a.score||b.f.date.localeCompare(a.f.date)||b.f.id-a.f.id)
  return results.slice(0,broad?6:4).map(({f})=>({id:f.id,date:f.date,text:f.text,kind:groupNames[f.group]}))
}
export function command(bank,op){
  const fact=bank.facts.find(f=>f.id===op.id)
  if(op.action==='toggle'){
    bank.enabled=!bank.enabled;bank.epoch++
  }else if(op.action==='forget'&&fact)erase(bank,[fact.id])
  else if(op.action==='edit'&&fact){
    const text=op.text.trim()
    if(!text||text.length>280||secret.test(text)||instruction.test(text))throw Error('请填写简短的记忆，不要包含密码等私密信息。')
    fact.text=text;fact.group=classify(text,true)||'keep';fact.edited=true;bank.epoch++
  }else if(op.action==='pin'){
    const saved=pinMessage(bank,op.date,op.index,op.text)
    if(!saved&&!bank.facts.some(f=>normal(f.text)===normal(op.text)))throw Error('这句太长或包含私密信息，未加入记忆。')
  }else throw Error('这条记忆已更新，请重新打开。')
}

// For direct questions about the past, never let an unsupported anecdote stand
// in for evidence. Prefer a short grounded answer, otherwise show the source.
export function checkReply(question,answer,facts,enabled){
  // Only the archive can confirm an actual save, never a generated chat reply.
  answer=answer.split(/(?<=[。！!？?])/).filter(line=>!/(?:歌单|唱片|歌曲|照片|日记|相册|小屋|录音|视频|档案).{0,8}(?:存好了|已保存|保存好了|收藏好了|已收录|记好了)|(?:已经|帮你|替你).{0,12}(?:存进|放进|保存|收进|写进|加入).{0,12}(?:了|啦|咯)/.test(line)).join('')||'我在听。'
  const asking=/你.{0,3}记得|记不记得|记住了什么|还记得|什么来着|我.{0,14}(?:叫什|名字是|喜欢什么|最爱什么|去过哪|哪里人|生日是)|上次.{0,20}什么|记忆里|说过什么|聊过什么|知道我.{0,10}(?:吗|什么|哪)/.test(question)
  if(!asking){
    // A model may claim a memory in an ordinary follow-up even without a match.
    // Discard unsupported recollections; keep the rest of its conversational reply.
    const past=/我?记得你|你(?:上次|之前|曾经|以前|那天|说过|提过)|还记得|没忘记|你跟我说过/
    const safe=answer.split(/(?<=[。！!？?])/).filter(line=>{
      if(!past.test(line))return true
      return facts.some(f=>overlap(f.text,line)>=2)
    }).join('')
    return safe.trim()||'我在听，想接着说说吗？'
  }
  if(!enabled)return '长期记忆现在暂停了。要是想一起回想，可以在右上角的「记忆」里重新开启。'
  if(!facts.length)return '这件事我暂时想不起来。你愿意再跟我说说吗？'
  const short=answer.split(/(?<=[。！？!?])/)[0]
  const corpus=facts.map(f=>f.text).join(' ')
  const permitted=normal(corpus+question+'记得呀你说过我记得当然是那只名叫你的你家啊呢好像有点吧哦啦了是的一次上次当时')
  const extra=[...normal(short)].filter(ch=>!permitted.includes(ch))
  if(!extra.length&&overlap(short,corpus)>0&&!/不记得|没有记录|想不起来|不确定/.test(short))return short
  if(facts.length===1){
    const f=facts[0]
    return '记得呀，'+(f.kind==='经历'?'你那天说过':'你跟我说过')+'「'+f.text+'」。'
  }
  return '我想起了你说过的这几句。\n'+facts.slice(0,3).map(f=>'「'+f.text+'」').join('\n')
}
