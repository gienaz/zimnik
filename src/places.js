// Phone directory. Search aliases live here rather than in the geographic registry.
export const categories={
  supermarket:'Супермаркеты', beer:'Пивные магазины', alcohol:'Алкомаркеты',
  pharmacy:'Аптеки', food:'Продукты', cafe:'Кафе', fuel:'АЗС', repair:'СТО',
  tyres:'Шиномонтаж', wash:'Автомойки', pickup:'Пункты выдачи', hookah:'Кальянные',
  parking:'Парковки', other:'Другие организации',electronics:'Электроника',cosmetics:'Косметика'
}
const synonyms={
  supermarket:'магазин продукты продуктовый универсам',beer:'пиво пивнуха разливное пивная пивной',
  alcohol:'алкоголь вино',pharmacy:'аптека лекарства',food:'магазин продуктовый',
  cafe:'еда перекус ресторан',fuel:'заправка бензин топливо',repair:'автосервис ремонт сервис',electronics:'электроника техника',cosmetics:'косметика хозяйственные товары',
  tyres:'шинка шины колеса',wash:'мойка автомойка',pickup:'пвз интернет заказы',
  hookah:'калик кальян кальянная',parking:'стоянка парковка'
}
const brandNames={
  pyaterochka:'пятерка пятак пятерочка 5ка',kb:'кб к&б красное белое красноебелое',
  ozon:'озон',wb:'вб вайлдберриз валберис',maria:'марияра марийка',gazprom:'газпром',dns:'днс',kiosk:'шаурма шаурмичная шаверма',
  automotiv:'автомагазин запчасти аккумуляторы',virazh:'автомагазин автозапчасти'
}
export const clean=value=>String(value||'').toLowerCase().replaceAll('ё','е')
  .replace(/[^a-zа-я0-9]+/g,' ').trim()
  .split(' ').filter(w=>w&&!['улица','ул','пер','пр','д','дом','г','и'].includes(w)).join(' ')

// At most one missing, extra, swapped or incorrect letter. Short codes must match exactly.
function similar(a,b){
  if(a.length<4||Math.abs(a.length-b.length)>1||/\d/.test(a+b))return false
  let i=0
  while(i<a.length&&a[i]===b[i])i++
  if(a.length!==b.length)return a.slice(i+Number(a.length>b.length))===b.slice(i+Number(a.length<b.length))
  return a.slice(i+1)===b.slice(i+1)||
    a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2)
}
export function searchSites(list,query){
  const q=clean(query)
  if(!q)return []
  const tokens=q.split(' ')
  const matches=[]
  for(const site of list){
    const {category,brand,name,address}=site
    const words=clean([name,address,site.aliases,categories[category],brand,synonyms[category],brandNames[brand],
      site.openingHours==='24/7'?'круглосуточно круглосуточный':''].join(' ')).split(' ')
    let score=0
    for(const t of tokens){
      if(words.includes(t))continue
      if(t.length>1&&!/^\d/.test(t)&&words.some(w=>w.startsWith(t)))score++
      else if(words.some(w=>similar(t,w)))score+=4
      else{score=Infinity;break}
    }
    if(Number.isFinite(score))matches.push({site,score})
  }
  return matches.sort((a,b)=>a.score-b.score).map(m=>m.site)
}

export function destination(site){
  if(!site.access||site.navigationEnabled===false)return null
  const [x,z]=site.access
  return Number.isFinite(x)&&Number.isFinite(z)?{x,z,name:site.name,site}:null
}

// Anchor groups at an actual business. Shared buildings always remain selectable as a list.
export function clusters(list,project,w,h,scale,hidden){
  const radius=scale<.25?49:scale<.65?40:32,groups=[]
  for(const site of list){
    if(hidden.has(site.category)||site.mapVisible===false)continue
    const [x,y]=project(site.x,site.z)
    if(x<15||x>w-15||y<75||y>h-81)continue
    const hit=groups.find(g=>Math.hypot(g.x-x,g.y-y)<radius)
    if(hit)hit.sites.push(site)
    else groups.push({x,y,sites:[site]})
  }
  return groups
}

const colors={pyaterochka:'#e73d31',kb:'#bd2531',magnit:'#e3253c',wb:'#b433c7',ozon:'#1766ed',
  pharmacy:'#119469',beer:'#a96b22',cafe:'#ce6139',fuel:'#2b86c7',parking:'#3864ba'}
const icons={
  pharmacy:'M-2 -7H2V-2H7V2H2V7H-2V2H-7V-2H-2Z',
  fuel:'M-6 6V-6H2V6M-7 6H3M-6 -1H2M2 1C7 -1 2 6 6 5Q7 5 7 3V-3L4 -6M5 -5V-2H7',
  beer:'M-6 -3H3V6H-6ZM3 -2H6V3H3M-3 0V3M0 0V3M-6 -3Q-7 -7 -4 -6Q-2 -9 0 -6Q3 -7 3 -3',
  cafe:'M-6 -6V-2Q-4 1 -2 -2V-6M-4 -6V6M5 6V-6Q2 -5 2 1H5',
  tyres:'M7 0A7 7 0 1 1 -7 0A7 7 0 1 1 7 0M4 0A4 4 0 1 1 -4 0A4 4 0 1 1 4 0M0 -4V4M-4 0H4',
  repair:'M-7 5L0 -2Q-1 -8 5 -7L2 -4L4 -2L7 -5Q8 1 2 0L-5 7Z',
  hookah:'M-4 -6H3L0 -3V1L4 6H-5L0 1M0 -1C7 -2 3 6 7 2V-3',
  wash:'M0 -7Q-10 4 0 7Q10 4 0 -7ZM-2 1Q-2 3 0 4',
  pickup:'M-6 -4L0 -7L6 -4V4L0 7L-6 4ZM-6 -4L0 -1L6 -4M0 -1V7',
  supermarket:'M-7 -6H-5L-3 2H5L7 -4H-4M-2 5V6M4 5V6',
  other:'M-6 -1V6H6V-1M-7 -1L-5 -6H5L7 -1ZM-2 6V2H2V6',
  pyaterochka:'M5 -5H-3L-4 -1C7 -5 6 8 -3 6L-5 5',
  magnit:'M-6 5V-5L0 1L6 -5V5'
}
export function icon(c,site,x,y,r,count=1){
  const {brand,category}=site
  c.save();c.translate(x,y);c.scale(r/12,r/12)
  c.fillStyle=count>1?'#335765':colors[brand]||colors[category]||'#427585'
  c.lineWidth=2;c.strokeStyle='#e8f3f8';c.lineCap=c.lineJoin='round'
  c.beginPath();c.arc(0,0,11,0,2*Math.PI);c.fill();c.stroke()
  c.fillStyle=c.strokeStyle='#fff'
  const text=count>1?String(count):category==='parking'?'P':brand==='kb'?'К&Б':brand==='wb'?'WB':''
  if(text){
    c.font='bold '+(text.length>2?9:12)+'px "Segoe UI", sans-serif'
    c.textAlign='center';c.textBaseline='middle';c.fillText(text,0,.5)
  }else{
    const p=new Path2D(icons[brand]||icons[category]||icons.other)
    if(category==='pharmacy')c.fill(p)
    else c.stroke(p)
    if(brand==='pyaterochka'){
      c.fillStyle='#67ce64';c.beginPath();c.ellipse(2,-8,4,1.8,-.32,0,Math.PI*2);c.fill()
    }
  }
  c.restore()
}
