// Parse sharing links locally. Only the VK widget gets playlist identifiers.
export function vkTarget(value){
  const raw=value.trim()
  if(!raw)return null
  const link=raw.match(/(?:https?:\/\/|(?:^|\s)(?:m\.|music\.)?vk\.(?:com|ru|cc)\/)[^\s]+/i)
  if(!link){
    if(/^[\w+.-]+:|^[\w.-]+\.\w+\//.test(raw))return null
    return {kind:'search',href:'https://vk.com/search/audio?q='+encodeURIComponent(raw)}
  }
  let url
  try{
    const text=link[0].trim()
    url=new URL(/^https?:/i.test(text)?text:'https://'+text)
  }catch{return null}
  if(url.username||url.password||url.port)return null
  if(url.hostname==='vk.cc'&&/^\/[a-z0-9]+$/i.test(url.pathname))return {kind:'external',href:'https://vk.cc'+url.pathname}
  if(!/^(?:(?:www|m|music)\.)?vk\.(com|ru)$/.test(url.hostname))return null
  const q=url.searchParams
  const source=[url.pathname,q.get('z'),q.get('w'),q.get('act'),q.get('playlist'),url.hash].filter(Boolean).join(' ')
  const match=source.match(/(?:^|[\/#\s])(?:audio_playlist|playlist|album)\/?(-?\d{1,15})_(\d{1,15})(?:_([\w-]{1,128}))?(?=$|[\/?&#\s])/i)
    ||q.get('playlist')?.match(/^(-?\d{1,15})_(\d{1,15})(?:_([\w-]{1,128}))?$/)
  if(!match||!Number(match[1])||!Number(match[2]))return null
  const [,owner,id,key]=match
  const hash=key||q.get('access_key')||q.get('hash')||''
  if(!/^[\w-]{0,128}$/.test(hash))return null
  return {kind:'playlist',owner,id,hash,href:'https://vk.com/music/playlist/'+owner+'_'+id+(hash?'_'+hash:'')}
}
export function widgetUrl(p,width,origin){
  const params=new URLSearchParams({app:'0',width:'100%',_ver:'1',oid:p.owner,pid:p.id,hash:p.hash,startWidth:String(width),url:origin})
  return 'https://vk.com/widget_playlist.php?'+params
}
// Read only the tag, cap allocations and keep one album cover in memory.
function filename(name){
  const text=name.replace(/\.[^.]+$/,'')
  const split=text.match(/^(.+?)\s+[-–—]\s+(.+)$/)
  return {title:split?.[2]||text,artist:split?.[1]||'',label:text,art:null}
}
export async function metadata(file){
  const fallback=filename(file.name)
  const head=new Uint8Array(await file.slice(0,10).arrayBuffer())
  if(head.length<10||String.fromCharCode(...head.slice(0,3))!=='ID3'||![3,4].includes(head[3]))return fallback
  const number=(arr,i,bits)=>arr.subarray(i,i+4).reduce((n,v)=>n*2**bits+v,0)
  const bytes=new Uint8Array(await file.slice(10,10+Math.min(4194304,number(head,6,7))).arrayBuffer())
  const values={}
  const bits=head[3]===4?7:8
  let pos=head[5]&64?number(bytes,0,bits)+(bits===7?0:4):0
  while(pos+10<=bytes.length){
    const key=String.fromCharCode(...bytes.subarray(pos,pos+4))
    const size=number(bytes,pos+4,bits)
    pos+=10
    if(!size||pos+size>bytes.length)break
    if(key==='TIT2'||key==='TPE1'){
      const encoding=['windows-1251','utf-16le','utf-16be','utf-8'][bytes[pos]]
      if(encoding){
        const codec=bytes[pos]===1&&bytes[pos+1]===254?'utf-16be':encoding
        values[key]=new TextDecoder(codec).decode(bytes.subarray(pos+1,pos+Math.min(1024,size))).replaceAll('\0',' ').trim()
      }
    }else if(key==='APIC'&&!values.art){
      const frame=bytes.subarray(pos,pos+size)
      const mimeEnd=frame.indexOf(0,1)
      if(mimeEnd>1&&mimeEnd<24){
        const type=String.fromCharCode(...frame.subarray(1,mimeEnd)).toLowerCase()
        const step=frame[0]===1||frame[0]===2?2:1
        let i=mimeEnd+2
        while(i<frame.length&&(frame[i]||(step===2&&frame[i+1])))i+=step
        i+=step
        if(/^image\/(png|jpe?g|webp)$/.test(type)&&i<frame.length)
          values.art=new Blob([frame.subarray(i)],{type})
      }
    }
    pos+=size
  }
  const title=values.TIT2||fallback.title,artist=values.TPE1||fallback.artist
  return {title,artist,art:values.art||null,
    label:values.TIT2||values.TPE1?[artist,title].filter(Boolean).join(' — '):fallback.label}
}
export async function songTitle(file){return (await metadata(file)).label}

export function playOrder(count,current,shuffle,random=Math.random){
  const list=Array.from({length:count},(_,i)=>i)
  if(!shuffle||count<2)return list
  list.splice(current,1)
  for(let i=list.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1))
    ;[list[i],list[j]]=[list[j],list[i]]
  }
  return [current,...list]
}
export function advance(order,index,step,auto,repeat){
  const n=order.length
  if(!n)return null
  if(auto&&repeat==='one')return index
  const cursor=order.indexOf(index)+step
  if(auto&&cursor===n&&repeat!=='all')return null
  return order[(cursor+n)%n]
}
const timecode=t=>Number.isFinite(t)?Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0'):'–:––'

// Unique local sleeve when a recording has no embedded artwork.
function sleeve(canvas,name){
  const c=canvas.getContext('2d'),n=canvas.width
  let seed=81
  for(const ch of name)seed=(Math.imul(seed,31)+ch.charCodeAt(0))>>>0
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const hue=196+Math.floor(rand()*86)
  const sky=c.createLinearGradient(0,0,0,n)
  sky.addColorStop(0,'hsl('+hue+' 46% 18%)')
  sky.addColorStop(.39,'hsl('+hue+' 42% 61%)')
  sky.addColorStop(.63,'#ffae8a');sky.addColorStop(1,'#331a2c')
  c.fillStyle=sky;c.fillRect(0,0,n,n)
  for(let i=0;i<100;i++){
    c.fillStyle='#fff9';c.fillRect(rand()*n,rand()*n*.36,1.5,1.5)
  }
  const sunX=n*(.29+rand()*.46)
  c.beginPath();c.arc(sunX,n*.46,53,0,Math.PI*2);c.fillStyle='#fff3dd';c.fill()
  for(let i=0;i<5;i++){
    const ground=n*(.5+.05*i)
    const start=rand()*7
    let ridge=0
    c.fillStyle='hsl('+hue+' 30% '+(44-i*8)+'%)'
    c.beginPath();c.moveTo(0,n)
    for(let x=0;x<=n;x+=2){
      ridge=ridge*.945+6*rand()-3
      const y=ground-38*Math.abs(Math.sin(6*x/n+start))+ridge
      c.lineTo(x,y)
      if(i>1&&rand()<.52){
        c.lineTo(x+1,y-rand()*i*4)
        c.lineTo(x+2,y)
      }
    }
    c.lineTo(n,n);c.fill()
  }
  c.fillStyle='#111723';c.fillRect(0,n*.68,n,n*.32)
  for(let i=0;i<460;i++){
    const y=n*(.681+rand()*.32),a=(y-n*.68)/n
    c.fillStyle=rand()<.46?'#ffbc8377':'#d3dbff55'
    c.fillRect(sunX+(rand()-.5)*(57+690*a),y,rand()*(5+a*64),1.3)
  }
  c.fillStyle='#101723'
  for(let i=0;i<50;i++){
    const x=rand()*n*(i%2?.36:-.41)+(i%2?0:n)
    const h=55+280*Math.pow(Math.abs(x-n*.5)/(n*.5),4)*rand()
    for(let j=0;j<8;j++){
      const y=n-h*(1-j*.11),r=(j+4)*h*.012
      c.beginPath();c.moveTo(x,y);c.lineTo(x-r,y+h*.31);c.lineTo(x+r,y+h*.3);c.fill()
    }
  }
  const img=c.getImageData(0,0,n,n)
  for(let i=0;i<img.data.length;i+=4){
    const noise=rand()*20-10
    for(let j=i;j<i+3;j++)img.data[j]+=noise
  }
  c.putImageData(img,0,0)
  return 'hsl('+hue+' 37% 35%)'
}
export function musicPlayer(){
  const $=id=>document.getElementById(id)
  const field=$('musicQuery'),hint=$('musicHelp'),panel=$('musicPlayer'),slot=$('musicFrame')
  const defaultHint=hint.textContent
  const audio=$('tracks'),files=$('files'),deck=$('localDeck'),queue=$('songQueue'),art=$('albumArt')
  const seek=$('seekTrack'),volume=$('songVolume')
  const stereo={active:false,title:'',elapsed:0,trackTime:0}
  let index=0,url='',artURL='',last=0,source='',tracks=[],order=[],shuffle=false,repeat='off'
  function connect(channel,title){
    if(channel!==source)stereo.elapsed=0
    if(stereo.title!==title||source!==channel)stereo.trackTime=0
    source=channel
    stereo.title=title
    stereo.active=!!channel
    $('mapOpen').classList.toggle('hasMusic',!!channel)
  }
  function nowPlaying(){
    const song=tracks[index]
    $('songName').textContent=song.title
    $('artistName').textContent=song.artist||'С устройства'
    $('resumeTitle').textContent=song.label
    $('songIndex').textContent=(order.indexOf(index)+1)+' / '+tracks.length
    if(!queue.hidden)queueList()
  }
  function showDeck(on){
    $('sources').hidden=on
    deck.hidden=!on
    $('nowPlaying').hidden=!tracks.length
    $('musicApp').scrollTop=0
  }
  function queueList(){
    const entries=document.createDocumentFragment()
    for(const [i,id] of order.entries()){
      const item=tracks[id],button=document.createElement('button')
      const number=document.createElement('small'),title=document.createElement('span')
      button.className='entry'
      button.setAttribute('aria-current',String(id===index))
      number.textContent=id===index?'♫':i+1
      title.textContent=item.title
      if(item.artist){
        const artist=document.createElement('em')
        artist.textContent=item.artist
        title.append(artist)
      }
      button.append(number,title)
      button.onclick=()=>{showQueue(false);play(id)}
      entries.append(button)
    }
    queue.replaceChildren(entries)
    queue.scrollTop=Math.max(0,(order.indexOf(index)-2)*58)
  }
  function showQueue(on){
    queue.hidden=!on
    $('openQueue').setAttribute('aria-expanded',String(on))
    if(on)queueList()
    else queue.replaceChildren()
  }
  function clearUrls(){
    if(url){
      URL.revokeObjectURL(url);url=''
      audio.removeAttribute('src');audio.load()
    }
    if(artURL){URL.revokeObjectURL(artURL);artURL=''}
    art.onload=null;art.hidden=true;art.removeAttribute('src')
  }
  function closeFiles(){
    audio.pause()
    clearUrls()
    tracks=[];order=[]
    showQueue(false)
    showDeck(false)
    if(source==='files')connect('','')
  }
  function closeVK(){
    slot.replaceChildren();panel.hidden=true
    $('musicExternal').removeAttribute('href')
    $('vkCaption').value=''
    if(source==='vk')connect('','')
  }
  function range(input){
    input.style.setProperty('--played',Number(input.value)/Number(input.max)*100+'%')
  }
  function timeline(){
    const known=Number.isFinite(audio.duration)&&audio.duration>0
    seek.disabled=!known
    seek.value=known?1000*audio.currentTime/audio.duration:0
    seek.setAttribute('aria-valuetext',timecode(audio.currentTime))
    $('duration').textContent=timecode(audio.duration)
    $('played').textContent=timecode(audio.currentTime)
    range(seek)
  }
  function playing(on){
    $('playGlyph').setAttribute('d',on?'M5 4h5v16H5zM14 4h5v16h-5z':'M6 3v18l15-9Z')
    $('playPause').setAttribute('aria-label',on?'Пауза':'Воспроизвести')
    if(!on&&source==='files'){
      stereo.active=false
      $('mapOpen').classList.remove('hasMusic')
    }
  }
  function start(){
    const current=url
    if(!url)return
    audio.play().catch(e=>{
      if(current!==url||e.name==='AbortError')return
      playing(false)
      $('songIndex').textContent=audio.error?'Файл недоступен':'Нажми ▶'
    })
  }
  function play(n){
    if(n===null||!tracks.length)return
    closeVK()
    audio.pause()
    playing(false)
    clearUrls()
    showDeck(true)
    index=n
    const song=tracks[index]
    const current=url=URL.createObjectURL(song.file)
    deck.style.setProperty('--tint',sleeve($('sleeve'),song.label))
    nowPlaying()
    metadata(song.file).then(({title,artist,label,art:picture})=>{
      if(current!==url)return
      Object.assign(song,{title,artist,label})
      if(picture){
        artURL=URL.createObjectURL(picture)
        art.onload=()=>{if(current===url)art.hidden=false}
        art.src=artURL
      }
      nowPlaying()
      if(source==='files'&&!audio.paused)connect('files',song.label)
    }).catch(()=>{})
    audio.src=current
    stereo.trackTime=0
    timeline()
    start()
  }
  $('library').onclick=()=>{showQueue(false);showDeck(false)}
  $('nowPlaying').onclick=()=>showDeck(true)
  $('openQueue').onclick=()=>showQueue(queue.hidden)
  $('browseSongs').onclick=()=>{
    files.value=''
    files.dataset.picking='1'
    files.click()
  }
  files.oncancel=()=>{delete files.dataset.picking}
  files.onchange=()=>{
    delete files.dataset.picking
    if(!files.files.length)return
    tracks=Array.from(files.files,file=>({file,...filename(file.name)}))
    order=playOrder(tracks.length,0,shuffle)
    play(0)
  }
  $('shuffle').onclick=e=>{
    shuffle=!shuffle
    order=playOrder(tracks.length,index,shuffle)
    e.currentTarget.setAttribute('aria-pressed',String(shuffle))
    nowPlaying()
  }
  $('repeat').onclick=e=>{
    repeat={off:'all',all:'one',one:'off'}[repeat]
    const button=e.currentTarget
    button.classList.toggle('single',repeat==='one')
    button.setAttribute('aria-pressed',String(repeat!=='off'))
    button.title={off:'Повтор выключен',all:'Повтор очереди',one:'Повтор трека'}[repeat]
    button.setAttribute('aria-label',button.title)
  }
  $('previous').onclick=()=>play(advance(order,index,-1,false,repeat))
  $('next').onclick=()=>play(advance(order,index,1,false,repeat))
  $('playPause').onclick=()=>{
    if(!audio.paused){audio.pause();return}
    if(audio.ended)audio.currentTime=0
    start()
  }
  volume.oninput=()=>{audio.volume=Number(volume.value)/100;range(volume)}
  volume.oninput()
  seek.oninput=()=>{
    if(!Number.isFinite(audio.duration))return
    audio.currentTime=audio.duration*Number(seek.value)/1000
    timeline()
  }
  for(const slider of [volume,seek])slider.onpointerup=slider.onpointercancel=()=>slider.blur()
  audio.ondurationchange=audio.onseeked=audio.ontimeupdate=timeline
  audio.onplaying=()=>{
    if(!url||audio.paused)return
    connect('files',tracks[index].label)
    playing(true)
    $('songIndex').textContent=(order.indexOf(index)+1)+' / '+tracks.length
  }
  audio.onpause=()=>{if(audio.paused)playing(false)}
  audio.onended=()=>{
    const next=advance(order,index,1,true,repeat)
    if(next!==null)play(next)
    else{playing(false);connect('','')}
  }
  audio.onerror=()=>{if(url&&audio.error){playing(false);connect('','');$('songIndex').textContent='Файл недоступен'}}
  $('vkCaption').oninput=e=>connect('vk',e.target.value.trim()||'VK Музыка')
  field.oninput=()=>{
    const target=vkTarget(field.value)
    $('musicSubmit').textContent=target?.kind==='playlist'?'Загрузить':target?.kind==='search'?'Найти в VK':'Открыть'
    hint.hidden=false
    hint.textContent=target?.kind==='external'?'Открой короткую ссылку в VK и скопируй полный адрес плейлиста.':defaultHint
  }
  $('musicForm').onsubmit=e=>{
    e.preventDefault()
    const p=vkTarget(field.value)
    if(!p){
      hint.hidden=false
      hint.textContent='Введи название или вставь ссылку VK на плейлист.'
      field.focus();return
    }
    field.blur()
    if(p.kind!=='playlist'){
      window.open(p.href,'_blank','noopener,noreferrer')
      return
    }
    hint.hidden=true
    closeFiles()
    closeVK()
    panel.hidden=false
    const frame=document.createElement('iframe')
    frame.title='Плейлист VK Музыки'
    frame.allow='autoplay; encrypted-media'
    frame.referrerPolicy='no-referrer'
    frame.src=widgetUrl(p,slot.clientWidth,location.protocol==='https:'?location.origin+location.pathname:'')
    slot.replaceChildren(frame)
    $('musicExternal').href=p.href
    connect('vk','VK Музыка')
    field.value=''
    $('musicSubmit').textContent='Открыть'
    $('musicApp').scrollTop=0
  }
  $('musicStop').onclick=()=>{closeVK();field.oninput()}
  return now=>{
    if(stereo.active&&last&&now){
      const dt=Math.min(.2,(now-last)*.001)
      stereo.elapsed+=dt;stereo.trackTime+=dt
    }
    last=now
    return stereo
  }
}
