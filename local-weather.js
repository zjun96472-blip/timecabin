import {guest} from './tour.js'
import {districtAt,districtChoices} from './districts.js'
const $=id=>document.getElementById(id)
const storageKey='cottage.forecast.1'
const interval=15*60*1000
const coords=({latitude,longitude})=>{
  if(!Number.isFinite(latitude)||!Number.isFinite(longitude)||Math.abs(latitude)>90||Math.abs(longitude)>180)throw Error()
  return {latitude:+latitude.toFixed(1),longitude:+longitude.toFixed(1)}
}
const devicePosition=()=>new Promise((resolve,reject)=>{
  if(!navigator.geolocation||!isSecureContext)return reject(Error())
  navigator.geolocation.getCurrentPosition(p=>resolve(p.coords),reject,{timeout:10000,maximumAge:300000,enableHighAccuracy:false})
})
async function request(url,params,controller){
  const timeout=setTimeout(()=>controller.abort(),12000)
  try{
    const response=await fetch(url+'?'+new URLSearchParams(params),{
      signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'
    })
    if(!response.ok)throw Error()
    return await response.json()
  }finally{clearTimeout(timeout)}
}

export function conditions({current,daily}){
  const code=current?.weather_code
  if(!Number.isInteger(code))throw Error()
  let sky='cloud',label='多云',rain=0,snow=0,fog=0,cloud=.48
  if(code===0||code===1){
    sky='fair';label=code?'晴间多云':'晴天';cloud=code ? .16 : 0
  }else if(code===2||code===3){
    if(code===3){label='阴天';cloud=.94}
    else if(Number.isFinite(current.cloud_cover))cloud=Math.max(.32,Math.min(.78,current.cloud_cover/100))
  }else if([45,48].includes(code)){
    label='雾天';cloud=.85;fog=1
  }else if([71,73,75,77,85,86].includes(code)){
    sky='snow';label='降雪';snow=(code===71||code===77) ? .52 : 1;cloud=.88;fog=.3
  }else if([51,53,55,56,57,61,63,65,66,67,80,81,82,95,96,99].includes(code)){
    sky='rain';cloud=.96
    rain=[51,53,56,61,80].includes(code) ? .46 : 1
    label=code>=95?'雷雨':rain<1?'小雨':'雨天'
  }else throw Error()
  const solarHour=s=>{
    const [h,m]=String(s).split('T')[1]?.split(':').map(Number)||[]
    return h+m/60
  }
  const rise=solarHour(daily?.sunrise?.[0]),set=solarHour(daily?.sunset?.[0])
  return {sky,label,rain,snow,cloud,fog,rise,set,temperature:current.temperature_2m}
}

export function dailyOutlook(daily){
  const days=[]
  for(const [i,date] of (daily?.time??[]).entries()){
    const lo=daily.temperature_2m_min?.[i],hi=daily.temperature_2m_max?.[i]
    if(!/^\d{4}-\d\d-\d\d$/.test(date)||![lo,hi].every(Number.isFinite)||lo>hi)continue
    try{
      const code=daily.weather_code[i]
      days.push({date,code,label:conditions({current:{weather_code:code}}).label,lo:Math.round(lo),hi:Math.round(hi)})
    }catch{} // A missing day must not discard the current conditions.
  }
  return days
}

// Only keep a city grid or an opt-in flag. Never persist device coordinates.
export function localWeather(apply){
  let source=null,latest=null,paused=false,revision=0,pending=null,timer=0,next=0,failures=0
  let search=null,permission=null
  const status=$('weatherStatus'),results=$('cityResults')
  function save(){
    if(guest)return
    try{
      if(source)localStorage.setItem(storageKey,JSON.stringify(source))
      else localStorage.removeItem(storageKey)
    }catch{}
  }
  function cancel(){
    revision++;clearTimeout(timer);pending?.abort();pending=null
  }
  function picker(open){
    search?.abort();search=null
    $('pickCity').setAttribute('aria-expanded',String(open))
    $('cityPicker').hidden=!open
    $('weatherCity').value='';results.replaceChildren()
    if(open)$('weatherCity').focus({preventScroll:true})
  }
  function select(value,persist=true){
    cancel();picker(false)
    source=value;latest=null;next=0;failures=0
    if(persist)save()
    apply(null)
    status.textContent=''
    $('forgetWeather').hidden=!source
    $('locateWeather').setAttribute('aria-pressed',String(!!source?.device))
    $('pickCity').setAttribute('aria-pressed',String(!!source?.name))
    if(source)update(true)
  }
  function denied(){
    select(null)
    status.textContent='无法获取位置，请允许定位或选择城市。'
  }
  function resume(){
    if(!source||paused||document.hidden||pending)return
    clearTimeout(timer)
    if(next>Date.now())timer=setTimeout(resume,next-Date.now())
    else update(false)
  }
  async function update(explicit){
    cancel()
    const id=revision,controller=pending=new AbortController()
    let locating=!!source.device
    let place=source.name||'当前位置'
    function report(value){
      const temp=Number.isFinite(value.temperature)?' · '+Math.round(value.temperature)+'°C':''
      const text=place+temp+' · '+new Date(value.at).toTimeString().slice(0,5)+' 更新'
      latest={value:{...value,place},text,at:value.at}
      status.textContent=text
      apply(latest.value)
    }
    status.textContent=locating?'正在定位…':'正在获取'+place+'的天气…'
    try{
      let point=source
      if(locating){
        if(!permission&&navigator.permissions){
          const perm=await navigator.permissions.query({name:'geolocation'}).catch(()=>null)
          if(id!==revision)return
          if(perm){
            permission=perm
            perm.onchange=()=>{if(source?.device&&perm.state!=='granted')denied()}
          }
        }
        if(!explicit&&permission?.state!=='granted')return denied()
        point=await devicePosition()
        if(id!==revision)return
        locating=false
        status.textContent='正在识别区县…'
        districtAt(point).catch(()=>null).then(name=>{
          if(id!==revision)return
          place=name||'当前位置（区县未识别）'
          if(latest?.value.id===id)report(latest.value)
          else if(pending)status.textContent=place+' · 正在获取天气…'
          else if(!latest)status.textContent=place+' · 天气暂不可用，稍后重试'
        })
      }
      const data=await request('https://api.open-meteo.com/v1/forecast',{
        ...coords(point),current:'weather_code,temperature_2m,cloud_cover',
        daily:'sunrise,sunset,weather_code,temperature_2m_max,temperature_2m_min',timezone:'auto',forecast_days:6
      },controller)
      if(id!==revision)return
      report({...conditions(data),id,at:Date.now(),zone:data.timezone,days:dailyOutlook(data.daily)})
      failures=0;next=Date.now()+interval
    }catch(error){
      if(id!==revision)return
      if(locating&&(error.code===1||!navigator.geolocation||!isSecureContext))return denied()
      if(latest&&Date.now()-latest.at>60*60000){latest=null;apply(null)}
      status.textContent=(latest?latest.text+' · ':place+' · ')+(locating?'定位失败':'天气暂不可用')+'，稍后重试'
      next=Date.now()+Math.min(interval,60000*2**failures++)
    }finally{
      if(id===revision){pending=null;resume()}
    }
  }
  if(guest){
    $('locateWeather').hidden=true
    $('localWeather').querySelector('small').textContent='仅本次参观有效。查询由 Open-Meteo 和 GeoNames 提供，每 15 分钟更新。'
  }else $('locateWeather').onclick=()=>select({device:true})
  $('forgetWeather').onclick=()=>select(null)
  $('pickCity').onclick=()=>picker($('cityPicker').hidden)
  $('cityForm').onsubmit=async e=>{
    e.preventDefault()
    const input=$('weatherCity').value.trim()
    const name=input.replace(/^(.{2,})市$/,'$1')
    if(!name)return
    search?.abort()
    const controller=search=new AbortController()
    results.textContent='正在查找…'
    try{
      if(/[区县市旗]$/.test(input)&&input.length>=3){
        const choices=await districtChoices(input).catch(()=>[])
        if(search!==controller)return
        if(choices.length){
          results.replaceChildren()
          for(const item of choices){
            const b=document.createElement('button')
            b.textContent=item.name
            b.onclick=()=>select({...coords(item),name:item.name})
            results.append(b)
          }
          return
        }
      }
      const data=await request('https://geocoding-api.open-meteo.com/v1/search',{name,language:'zh',count:5},controller)
      if(search!==controller)return
      results.replaceChildren()
      for(const item of data.results||[]){
        const point=coords(item),b=document.createElement('button')
        b.textContent=[...new Set([item.name,item.admin1,item.country].filter(Boolean))].join(' · ')
        b.onclick=()=>select({...point,name:item.name})
        results.append(b)
      }
      if(!results.childElementCount)results.textContent='未找到城市，试试拼音或附近的城市。'
    }catch{if(search===controller)results.textContent='城市查询失败，请稍后重试。'}
  }
  if(!guest)window.addEventListener('storage',e=>{
    if((e.key===storageKey||e.key===null)&&source&&e.newValue!==JSON.stringify(source))select(null,false)
  })
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel();else resume()})
  window.addEventListener('online',()=>{if(failures){next=0;resume()}})
  if(!guest)try{
    const saved=JSON.parse(localStorage.getItem(storageKey))
    if(saved?.device)source={device:true}
    else if(typeof saved?.name==='string')source={...coords(saved),name:saved.name}
  }catch{}
  if(source){
    $('forgetWeather').hidden=false
    $(source.device?'locateWeather':'pickCity').setAttribute('aria-pressed','true')
    resume()
  }
  return {
    active:()=>!!source,
    stop:()=>select(null),
    replay(active){
      paused=active
      $('localWeather').hidden=active;$('pastWeather').hidden=!active
      if(active){cancel();picker(false)}
      else{if(latest)apply(latest.value);resume()}
    }
  }
}
