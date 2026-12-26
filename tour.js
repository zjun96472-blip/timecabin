// A dedicated friend URL starts in visitor mode. On the main URL only
// a successful friend session can switch modes, before app.js is imported.
export let guest=globalThis.document?.documentElement.hasAttribute('data-guest')===true
export function visit(member){
  if(!member?.approved||!member.id)throw Error('需要屋主批准')
  if(guest)return
  guest=true
  document.documentElement.setAttribute('data-guest','')
  document.title='时光小屋 · 朋友来访'
  history.replaceState(null,'','/?friend=1')
}
const $=id=>document.getElementById(id)
export function setupTour(labels,open,launch,listFriends,decideFriend){
  const dialog=guest?$('guide'):$('invitation')
  const trigger=guest?$('tourGuide'):$('invite')
  trigger.hidden=false
  trigger.onclick=()=>{
    $('copyResult').textContent=''
    dialog.showModal()
    if(!guest)refresh()
  }
  dialog.addEventListener('keydown',e=>e.stopPropagation())
  dialog.addEventListener('click',e=>{
    if(e.target!==dialog)return
    const r=dialog.getBoundingClientRect()
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()
  })
  if(guest){
    for(const id of ['talk','newMemory','talkRoom','captureModal','invite'])$(id).remove()
    for(const kind of ['travel','music','diary','books','calendar','forecast','film']){
      const button=document.createElement('button')
      button.textContent=labels[kind]
      button.onclick=()=>{dialog.close();open(kind)}
      $('tourStops').append(button)
    }
    $('tourTime').onclick=()=>{dialog.close();launch()}
    return
  }
  // Construct from the origin only. Never forward fragments, login or setup parameters.
  let version=0
  async function refresh(action,id){
    const n=++version
    const host=$('friendsList')
    try{
      const {members}=await (action?decideFriend(id,action):listFriends())
      if(n!==version)return
      const count=members.filter(m=>!m.approved).length
      trigger.dataset.count=count||''
      trigger.title=count?'有 '+count+' 位朋友等待批准':'朋友来访'
      host.replaceChildren()
      if(!members.length)host.textContent='还没有来访申请'
      for(const m of members.sort((a,b)=>Number(a.approved)-Number(b.approved))){
        const row=document.createElement('div'),who=document.createElement('div'),info=document.createElement('small')
        const number=m.id.slice(0,8).toUpperCase()
        who.textContent=m.name
        info.textContent=(m.approved?'已批准':'待批准')+' · '+number
        who.append(info);row.append(who)
        for(const [cmd,label] of m.approved?[['revoke','移除']]:[['approve','同意'],['reject','拒绝']]){
          const b=document.createElement('button')
          b.textContent=label
          b.onclick=()=>{
            if(!confirm('确认'+label+'「'+m.name+'」的来访'+(m.approved?'权限':'申请')+'？\n编号 '+number))return
            for(const btn of row.querySelectorAll('button'))btn.disabled=true
            refresh(cmd,m.id)
          }
          row.append(b)
        }
        host.append(row)
      }
    }catch(error){if(n===version)host.textContent=error.message+'，请刷新名单'}
  }
  $('refreshFriends').onclick=()=>refresh()
  refresh()
  setInterval(()=>{if(!document.hidden&&!dialog.open)refresh()},60000)
  const url=new URL('/?friend=1',location.origin).href
  $('tourUrl').value=url
  $('tourUrl').onclick=e=>e.target.select()
  $('previewTour').href=url
  $('copyTour').onclick=async()=>{
    try{
      await navigator.clipboard.writeText(url)
      $('copyResult').textContent='已复制，可以发给朋友了。'
    }catch{
      $('tourUrl').focus();$('tourUrl').select()
      $('copyResult').textContent='链接已选中，请手动复制。'
    }
  }
}

export function friendDoor(api,enter){
  const form=$('keyForm'),pass=$('passphrase'),repeat=$('repeatPass'),name=$('friendNameInput')
  const swap=$('friendSwitch'),submit=$('enterVault'),result=$('gateError')
  $('introBack').hidden=true
  $('codeLabel').hidden=true
  swap.hidden=false
  let applying=false
  function mode(apply){
    applying=apply
    $('friendLabel').hidden=$('repeatLabel').hidden=!apply
    name.required=repeat.required=apply
    pass.name='friend-passphrase'
    pass.minLength=8;pass.maxLength=repeat.maxLength=128
    repeat.minLength=8
    pass.autocomplete=apply?'new-password':'current-password'
    pass.value=repeat.value=''
    $('passLabel').textContent=apply?'设一个朋友暗号':'朋友暗号'
    $('repeatLabel').firstChild.textContent='确认暗号'
    $('doorTitle').textContent=apply?'留个暗号吧。':'朋友来访'
    $('gateInfo').textContent=apply?'申请通过后，以后只用暗号就能进屋。请单独设置，别和其他密码重复。':'已获邀请的朋友，输入自己的暗号就能进屋。'
    pass.placeholder=apply?'至少 8 个字，可用中文':'输入你的暗号'
    submit.textContent=apply?'提交申请':'用暗号进屋'
    swap.textContent=apply?'已有暗号，去进屋':'第一次来？申请参观'
    result.textContent='';result.classList.remove('waiting')
  }
  mode(false)
  swap.onclick=()=>{if(!submit.disabled)mode(!applying)}
  form.onsubmit=async event=>{
    event.preventDefault()
    if(submit.disabled)return
    result.classList.remove('waiting')
    if(applying&&repeat.value!==pass.value){result.textContent='两次输入的暗号不一致。';return}
    submit.disabled=swap.disabled=true
    result.textContent=applying?'正在提交…':'正在核对…'
    try{
      const data=await api(applying?'friends/apply':'friends/login',{password:pass.value,...(applying?{name:name.value}:{})})
      if(applying){
        mode(false)
        name.value=''
        result.classList.add('waiting')
        result.textContent='已提交，请把编号 '+data.number+' 告诉屋主。批准后再输入暗号。'
      }else{
        pass.value=''
        enter(data)
      }
    }catch(error){result.textContent=error.message}
    finally{submit.disabled=swap.disabled=false}
  }
}
