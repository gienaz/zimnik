// Run from Zimnik with node src/world/commercial/catalog.mjs.
// Versioned records. Only the source address book below is edited before regeneration.
import {altaiId,driveway} from './altaiSite.js'
import {contains} from '../network.js'
import {readFileSync,writeFileSync} from 'node:fs'
const read=path=>JSON.parse(readFileSync(path,'utf8'))
const osm=read('cherepanovo.osm.json')
const extra=read('supplement.osm.json')
const {X,Z,lat,lon}=read('src/world/city.json')
const byId=new Map([...osm.elements,...extra.elements].map(o=>[o.id,o]))
const point=({lat:a,lon:b})=>[(b-lon)*X,(lat-a)*Z]
const round=pair=>pair.map(n=>Math.round(n*10)/10)
function center(g){
  let area=0,x=0,z=0
  for(let i=1;i<g.length;i++){
    const [a,b]=g[i-1],[c,d]=g[i],w=a*d-c*b
    area+=w;x+=w*(a+c);z+=w*(b+d)
  }
  if(!area)throw Error('No area')
  const center=round([x/(3*area),z/(3*area)])
  if(contains(g,...center))return center
  // Concave footprints such as the postal building on Proletarskaya 66A.
  for(let i=1;i<g.length-1;i++){
    const mid=round([0,1].map(k=>(g[i-1][k]+g[i][k]+g[i+1][k])/3))
    if(contains(g,...mid))return mid
  }
  throw Error('No interior anchor')
}
const base='https://mestam.info/ru/cherepanovo/'
const urban='https://urbanplaces.su/ru_novosibirskaya-oblast/cherepanovskij-rajon-cherepanovo/card-'
const js='https://cherepanovo.jsprav.ru/'
const y='https://yandex.com/maps/20107/cherepanovo/house/'
const src={
  south67:'https://yandex.ru/maps/20107/cherepanovo/?l=stv%2Csta&ll=83.371597%2C54.221542&panorama%5Bdirection%5D=18.326%2C0&panorama%5Bfull%5D=true&panorama%5Bpoint%5D=83.371665%2C54.221234&panorama%5Bspan%5D=111.412415%2C60&z=18',
 beer:base+'magazini-razlivnogo-piva', supermarket:base+'supermarketi',tyres:base+'shinomontaj',
 pharmacy:'https://www.mirstat.ru/cherepanovo/pharmacy.html',
 ozon:'https://ozon.by/geo/cherepanovo/', ozon2:js+'chain-ozon-ru-punkty-vydachi/',
 repair:'https://yandex.kz/maps/20107/cherepanovo/category/auto_parts_and_auto_goods_store/184105320/',
 cosmetics:'https://yandex.kz/maps/20107/cherepanovo/category/household_goods_and_chemicals_shop/184108093/',
 kb:js+'magazinyi-produktov/krasnoe-beloe/',kbLoc:urban+'2496645-quickpay',
 maria:y+'ulitsa_romanova_2/bEoYdQBiTUAEQFtufX5zc3xiYg%3D%3D/',
 lease:'https://arenda.maria-ra.ru/catalog/2090/',
 five97:'https://yandex.com/maps/org/pyatyorochka/180405970136/',
 market:y+'bEoYdQBkSU0PQFtufX5zc3VgYw%3D%3D/',
 five126:'https://maintransport.ru/transportnye-kompanii/cherepanovo/dpd/74479',
 five126Local:'https://urbanplaces.su/ru_novosibirskaya-oblast/cherepanovskij-rajon-cherepanovo/category-supermarketyi',
 five2:'https://tibanki.ru/cherepanovo',
 five32:'https://www.labirint.ru/maps/86590/',
 five70:'https://maintransport.ru/transportnye-kompanii/cherepanovo/dpd/74474',
 five70Loc:y+'proletarskaya_ulitsa_70a/bEoYdQBkSE0AQFtufX5zd3RkYQ%3D%3D/',
 p69:urban+'2488623-bebi-market', p10:urban+'2451749-kafe-stolovaya',
 fruit:urban+'70000001022675536-fruktovyi-rai', med:urban+'2454918-magazin-po-prodazhe-ovoschej-i-fruktov',
 sim:urban+'2459367-simbeertsev', c40:urban+'2435818-kameya',
 tabib:js+'apteki/apteka-tabib/',econom:'https://polza.ru/novosibirsk/stores/461142/',
 lion:js+'organizatsiya-i-provedenie-korporativnyih-meropriyatij-i-prazdnikov/zolotoi-lev/',
 yarche:js+'supermarketyi/iarche/',cafe:'https://yandex.kz/maps/20107/cherepanovo/category/cafe/184106390/',
 fresh:urban+'2421255-fresh',fresh2:base+'mesto/5146944-fresh-spiryakova-224-k3',
 fuel76:'https://lk.ariscard.com/download/rus_2.pdf#page=22',mi:'https://gdealtai.ru/dorogi-altaya/iz-novosibirska/',
}
const rows=[]
function add(brand,name,category,buildingId,keys,address,hours=null,opts={}){
 const o=buildingId?byId.get(buildingId):null,t=o?.tags
 if(buildingId&&!t?.building)throw Error(brand+' missing building')
 const [x,z]=o?center(o.geometry.map(point)):round(point({lat:opts.pos[0],lon:opts.pos[1]}))
 const references=keys?keys.split(' ').map(key=>{if(!src[key])throw Error(key);return src[key]}):[]
 if(o)references.push('https://www.openstreetmap.org/way/'+buildingId)
 for(const n of [opts.node,opts.door])if(n)references.push('https://www.openstreetmap.org/node/'+n)
 const id=brand+'-'+(buildingId??opts.code)
 if(rows.some(r=>r.id===id)||id.includes('undefined'))throw Error('Bad id '+id)
 if(!address)address=t['addr:street'].replace(/улица /,'').replace(/ улица/,'')+', '+t['addr:housenumber']
 if(address.includes('undefined'))throw Error('Bad address '+id)
 rows.push({id,name,address,category,brand,buildingId,x,z,
   entrance:opts.door?round(point(byId.get(opts.door))):null,parkingEntrance:opts.parkingEntrance??null,
   openingHours:hours,references,verificationStatus:opts.status||(!o?'directory-point':opts.node?'osm-poi':keys?'address-match':'osm-only'),
   sourceDate:t?.check_date??null,osmSnapshot:o?osm.osm3s.timestamp_osm_base:null,researchDate:'2026-12-27',
   coordinatesConfidence:!o?'directory':opts.status?'estimated':'osm-footprint',
   facadePhoto:null,signPhoto:null,facadeStatus:'artistic',parking:opts.parking??null,
   mapVisible:true,navigationEnabled:true,...(opts.aliases?{aliases:opts.aliases}:{}),...(opts.note?{note:opts.note}:{})})
}
const shop=(brand,name,b,k,...rest)=>add(brand,name,'supermarket',b,k,...rest)
shop('pyaterochka','Пятёрочка',78209392,'five2')
shop('pyaterochka','Пятёрочка',200242926,'five32')
shop('pyaterochka','Пятёрочка',altaiId,'five126 five126Local',null,null,{
  parking:true,parkingEntrance:driveway,aliases:'Советская Советскую поворот Красный проспект',note:'Парковка перед фасадом сразу после поворота на одностороннюю Советскую. Контур по OSM. Схема парковки и витрины реконструированы для игры.'
})
shop('pyaterochka','Пятёрочка',107788045,'five70 five70Loc','Пролетарская, 70А')
shop('pyaterochka','Пятёрочка',1535215220,'five97 market','Пролетарская, 97А/1',null,{parking:true,status:'address-conflict',note:'Адрес совпадает. Несколько торговых павильонов под этим номером, контур мал для супермаркета. Проверить корпус у рынка.'})
shop('maria','Мария-Ра',106798196,'maria lease',null,null,{door:2108768990,note:'Вход ТЦ по OSM. Проход в сам супермаркет не проверен.'})
add('dns','DNS','electronics',106798196,'lease')
add('novex','Новэкс','cosmetics',106798196,'lease')
add('kiosk','Шашлык Шаурма','cafe',null,'lease','Романова, 2 · у ТЦ',null,{pos:[lat-477/Z,lon+159/X],code:'romanova',status:'photo-estimate',note:'Надпись видна на фото 4. Положение и адрес по соседству с ТЦ, дата и текущая работа неизвестны.'})
for(const row of rows)if(row.buildingId===106798196||row.brand==='kiosk'){
  row.facadePhoto=src.lease;row.signPhoto=src.lease
  row.facadeStatus='photo-reconstruction'
}
shop('magnit','Магнит',107583314,'supermarket')
shop('magnit','Магнит',200135999,'supermarket')
add('kb','Красное&Белое','alcohol',107788049,'kb supermarket kbLoc','Интернациональная, 1А','09:00–22:05',{status:'address-proxy',note:'Адрес магазина совпадает в двух справочниках. Внутри контура расположена точка Quickpay по тому же адресу.'})
const beer=(brand,name,b,...rest)=>add(brand,name,'beer',b,'beer',...rest)
beer('pivmag','ПивМаг',107045834)
beer('pivmag','ПивМаг',200135999)
beer('medny','Медный великан',188289826)
beer('medny','Медный великан',78142369,null,null,{note:'На этом же адресе указана Заря. Требуется проверка смены бренда.'})
beer('zarya','Заря',1055950015)
beer('probki','Пробки',190372979)
beer('chn','ЧН',107583329)
add('simbeer','СимBeerцев','beer',null,'sim beer','Союза Молодёжи, 75','10:00–22:00',{pos:[54.228635,83.396939],code:'s75',note:'В другом справочнике написание Симбирцев. Проверить вывеску.'})
add('medny','Медный великан','beer',null,'beer med','Романова, 1/3',null,{pos:[54.22128,83.373275],code:'r13',status:'address-proxy'})
add('troih','Сообразим на троих','beer',223175250,'beer c40','Цыцаркина, 40',null,{status:'address-proxy'})
add('fruit','Фруктовый рай','food',null,'fruit','Романова, 1/1',null,{pos:[54.221303,83.372615],code:'r11'})
add('kirov','Кировский','food',106068992,'')
add('lubimy','Любимый','food',78142376,'')
add('yarche','Ярче!','supermarket',107583342,'yarche lion','Партизанская, 71А',null,{node:1236266084,status:'address-proxy'})
add('lion','Золотой лев','cafe',107583342,'lion','Партизанская, 71А',null,{node:1236266084})
add('matreshka','Матрёшка','cafe',107045833,'cafe p10','Партизанская, 10А',null,{status:'address-proxy'})
add('mirazh','Мираж','cafe',94499592,'mi','Пригородный, 2','24/7',{node:760160646})
add('gazprom','Газпромнефть №76','fuel',1414252554,'fuel76','Черепаново — Маслянино, 1 км','24/7',{node:803906193})
add('gazprom','Газпромнефть №74','fuel',168121764,'','Р-256, 104 км','24/7')
add('gazprom','Газпромнефть №93','fuel',168121762,'','Р-256, район 104 км','24/7')
add('gazoil','Газойл','fuel',168121628,'','Р-256, район 104 км')
add('econom','Аптека Эконом','pharmacy',106798196,'pharmacy econom')
add('tabib','Табиб','pharmacy',107583329,'pharmacy tabib',null,'08:00–20:00')
add('ya','Я+аптека','pharmacy',107583330,'pharmacy')
add('ya','Я+аптека','pharmacy',200136054,'pharmacy')
add('april','Апрель','pharmacy',1583676106,'pharmacy')
add('april','Апрель','pharmacy',1055950982,'pharmacy')
add('farma','Фармакопейка','pharmacy',1055950984,'pharmacy market','Пролетарская, 97А/1',null,{node:12096761636,note:'Положение аптеки по узлу OSM. В адресном справочнике также 97А.'})
add('wb','Wildberries','pickup',223804801,'')
add('wb','Wildberries','pickup',107583343,'south67',null,null,{status:'photo-address',note:'Вывеска на западной стене у кирпичной башни, панорама Яндекса 2025 года. Действующий статус и въезд неизвестны.'})
Object.assign(rows.at(-1),{facadePhoto:src.south67,signPhoto:src.south67,facadeStatus:'photo-reconstruction',sourceDate:'2025',coordinatesConfidence:'osm-footprint'})
add('cdek','СДЭК','pickup',200242926,'',null,'Пн–пт 10–19, сб 10–16',{node:8938928964})
for(const b of [223176161,188185170,107788060,188183244,223884798,188431925,78142369]){
 const hours=[188185170,78142369].includes(b)?'09:00–21:00':null
 add('ozon','Ozon','pickup',b,hours?'ozon ozon2':'ozon',null,hours)
}
add('ozon','Ozon','pickup',107583327,'ozon ozon2 p69','Партизанская, 69В','09:00–21:00',{status:'address-proxy'})
add('ozon','Ozon','pickup',200136057,'ozon2',null,'09:00–21:00')
add('virazh','Вираж','other',200247807,'repair')
add('automotiv','Автомотив','other',200247827,'repair')
add('service','Автосервис','repair',200242926,'tyres')
add('tyres','Шиномонтажная мастерская','tyres',200941507,'tyres')
add('fresh','Fresh','wash',null,'fresh fresh2','Спирякова, 224 к3','08:00–22:00',{pos:[54.20557,83.368142],code:'s224k3'})
add('tyres','Шиномонтажная мастерская','tyres',null,'tyres fresh','Спирякова, 224 к3',null,{pos:[54.20557,83.368142],code:'s224k3',status:'address-proxy'})
writeFileSync(new URL('stores.json',import.meta.url),JSON.stringify(rows,null,2)+'\n')
console.log(rows.length,new Set(rows.map(r=>r.buildingId).filter(Boolean)).size,rows.reduce((a,r)=>(a[r.category]=(a[r.category]||0)+1,a),{}))

