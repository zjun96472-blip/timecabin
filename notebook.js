import {groupNames} from './recollection.js'
const $=id=>document.getElementById(id)
function button(title,fn){
  const b=document.createElement('button')
  b.textContent=title;b.onclick=fn
  return b
}
export function notebook(db,refresh,go){
  const root=$('memoryBook'),list=$('memoList'),query=$('memoQuery')
  let tab='',selected=[],lock=false,editId=null,removing=null
  const buttons=[]
  const detail='忘记只移除长期记忆，原聊天和已入册的日记仍然保留。'
  function status(text){$('memoFooter').textContent=text}
  async function change(op){
    if(lock)return
    lock=true
    try{
      await db.memory({...op,revision:db.bank.revision})
      editId=removing=null
      refresh();display()
      status(({pin:'已记下这句话。',forget:'已从长期记忆移除。原聊天和日记未删除。',edit:'已改好，以后以这条为准。',toggle:db.bank.enabled?'已恢复。暂停期间的聊天不会补记。':'已暂停记忆和回想。'})[op.action])
    }catch(e){
      if(root.hidden)open([])
      status(e.message)
    }finally{lock=false}
  }
  function card(f){
    const article=document.createElement('article')
    article.className='kept';article.dataset.id=f.id
    const top=document.createElement('div')
    const tag=document.createElement('span')
    tag.textContent=groupNames[f.group]+(f.edited?'　·　已更正':f.pinned?'　·　亲自标记':'')
    top.append(tag,button(f.date+'　›',()=>{close();go(f.date)}))
    const p=document.createElement('p');p.textContent=f.text
    const bar=document.createElement('div')
    article.append(top,p,bar)
    let field
    const cancel=()=>{editId=removing=null;display()}
    if(editId===f.id){
      field=document.createElement('textarea');field.value=f.text;field.maxLength=280
      field.setAttribute('aria-label','更正记忆');p.replaceWith(field)
      bar.append(button('取消',cancel),button('保存更正',()=>change({action:'edit',id:f.id,text:field.value})))
    }else if(removing===f.id){
      bar.append(button('取消',cancel),button('确认忘记',()=>change({action:'forget',id:f.id})))
    }else{
      bar.append(button('更正',()=>{editId=f.id;removing=null;display();list.querySelector('textarea')?.focus()}),
        button('忘记',()=>{removing=f.id;editId=null;display()}))
    }
    return article
  }
  function display(){
    const bank=db.bank
    $('memorySwitch').setAttribute('aria-checked',String(bank.enabled))
    $('modeDescription').textContent=bank.enabled?'从你的话里记下喜好与经历，聊天时想起。':'已暂停。聊天照常保存，不记新事，不调用旧记忆。'
    $('openMemory').classList.toggle('paused',!bank.enabled)
    const search=query.value.toLowerCase().trim()
    const facts=bank.facts.filter(f=>(!tab||tab===f.group)&&(!selected.length||selected.includes(f.id))&&
      (f.text.toLowerCase().includes(search)||f.date.includes(search))).sort((a,b)=>b.date.localeCompare(a.date)||b.id-a.id)
    for(const [b,k] of buttons){
      b.setAttribute('aria-pressed',String(!selected.length&&tab===k))
      if(!k)b.textContent='全部 '+bank.facts.length
    }
    list.replaceChildren(...facts.map(card))
    if(!facts.length){
      const empty=document.createElement('p');empty.className='empty-memo'
      empty.textContent=bank.facts.length?'没有找到这段记忆。':'这里会慢慢收下你喜欢的事物和难忘的经历。聊天时，也可以点「记住这句」。'
      list.append(empty)
    }
    status(selected.length?'正在看这次涉及的记忆。选择「全部」可查看其他内容。':detail)
  }
  function close(){
    root.hidden=true;$('talkRoom').classList.remove('show-notebook')
    $('openMemory').focus()
  }
  async function open(ids=[]){
    tab='';selected=ids;query.value='';editId=removing=null
    root.hidden=false;$('talkRoom').classList.add('show-notebook')
    $('backMemo').focus();list.scrollTop=0;display()
    try{await db.memory();display()}catch(e){status(e.message)}
  }
  for(const [key,title] of Object.entries({'':'全部',...groupNames})){
    const b=button(title,()=>{tab=key;selected=[];editId=removing=null;display();list.scrollTop=0})
    buttons.push([b,key]);$('memoTabs').append(b)
  }
  $('memorySwitch').onclick=()=>change({action:'toggle'})
  $('openMemory').onclick=()=>root.hidden?open():close()
  $('backMemo').onclick=close
  query.oninput=()=>{selected=[];editId=removing=null;display()}
  function decorate(row,v,m,i){
    if(m.role==='user'){
      if(!db.bank.enabled||m.control)return
      const kept=db.bank.facts.filter(f=>f.sources.includes(v.date+'/'+i))
      const b=button(kept.length?'✧ 已记下':'记住这句',()=>kept.length?
        open(kept.map(f=>f.id)):change({action:'pin',date:v.date,index:i,text:m.content}))
      b.className=kept.length?'memorized':'to-remember'
      row.append(b)
    }else if(m.refs?.length){
      const ids=m.refs.filter(id=>db.bank.facts.some(f=>f.id===id))
      if(!ids.length)return
      const b=button('参考了 '+ids.length+' 条记忆　›',()=>open(ids))
      b.className='recalled';row.append(b)
    }
  }
  return {decorate,close,visible:()=>!root.hidden}
}
