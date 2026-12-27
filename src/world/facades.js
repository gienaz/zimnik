import * as T from 'three'

// Four columns by four rows of original facade modules. RGB here encodes
// paint, light trim and transmitted light, not the final colour of the wall.
// One texture, one material and one draw per occupied city tile.
export const styles=[
  {name:'Сруб',bay:2.55,palette:[0x755338,0x523b32,0x8a6442,0x644737]},
  {name:'Тёс',bay:2.8,palette:[0x5a7670,0x667e99,0x99a181,0x69816d,0x8c6849]},
  {name:'Коттедж',bay:3.35,palette:[0xcb9984,0xc1a57e,0xb48466,0xcaaf97]},
  {name:'Двухэтажка',bay:3.15,palette:[0x8a8477,0xc0a286,0xaa8e78,0x817b71]},
  {name:'Кирпичный дом',bay:3.4,palette:[0x994b33,0xb66245,0xb19d82,0xc2ae92]},
  {name:'Общественное здание',bay:3.6,palette:[0xd6c6aa,0xc9ac93,0xb9afa7,0xd9bb92]},
  {name:'Сайдинг',bay:3.6,palette:[0xc9c4a9,0xbdb8a3,0xc3c5b1]},
  {name:'Мастерская',bay:4.5,palette:[0x7d807b,0x68635b,0x586462,0x8e8275]},
  {name:'Дом с резной короной',bay:2.38,palette:[0x614330,0x634938,0x80553e,0x455755]},
  {name:'Обшивка в разбежку',bay:2.87,palette:[0x658888,0x69809a,0x828d63,0x599285]},
  {name:'Кирпич с расшивкой',bay:3.07,palette:[0xa06247,0xb58968,0x9a5942,0xc6ad8a]},
  {name:'Виниловый сайдинг',bay:3.28,palette:[0xd9ccae,0x94b3ae,0x94a8b6,0xc8bf93]},
  {name:'Старый сруб со ставнями',bay:2.84,palette:[0x43362c,0x4d4237,0x524537]},
  {name:'Двухквартирный дом',bay:3.05,palette:[0x8e836b,0x746657,0x6a7773,0xa5a087]},
  {name:'Панельный дом с поясами',bay:3.54,palette:[0xa39e91,0xa4a298,0xac9a86,0x9e8980]},
  {name:'Гаражи с распашными воротами',bay:3.91,palette:[0x824c3c,0x476461,0x565965,0x706654]}
]
export const isSmall=style=>style<3||style>=8&&style<=12
export const isWorkshop=style=>style===7||style===15

// Bay width, height, lintel position in the 256px cell. Shared by the
// masks and projecting trim, so a sill will stay aligned on narrow houses.
export const windows=[
  [96,121,57],[104,121,57],[101,121,57],[109,121,57],
  [126,121,57],[145,145,42],[112,121,57],null,
  [91,127,53],[104,113,64],[111,119,59],[135,114,61],
  [87,111,66],[122,119,55],[148,112,67],null
]

// Short code in the geographic data when building use or a sighting is known.
// Otherwise pick a stable local family from the footprint, not tile load order.
export function houseStyle(h,area){
  const [outline,floors,name,observed]=h
  const [x,z]=outline[0]
  const hash=Math.imul(Math.round(x*10),73856093)^Math.imul(Math.round(z*10),19349663)
  const choice=(hash>>>0)/4294967296
  // Vary materials independently of colour within a neighbourhood. Retain
  // all explicit overrides, including style zero and manually mapped sheds.
  const style=observed??(name?5:floors>2?choice>.79?6:choice<.27?14:4:
    floors===2?(area<270&&choice<.42?13:area>520&&choice>.62?14:3):
    area>245||area<29?(area<80&&choice>.27?15:7):
    area>130?(choice<.3?10:choice<.51?11:choice<.85?2:9):
    choice<.03&&area<80&&h[6]==='yes'?12:choice<.29?0:choice<.48?8:choice<.62?9:
    choice<.75?11:choice<.83?10:1)
  const colors=styles[style].palette
  return {style,choice,paint:colors[(hash>>>0)%colors.length]}
}

export function facadeAtlas(){
  const canvas=document.createElement('canvas')
  canvas.width=1024;canvas.height=1024
  const c=canvas.getContext('2d')
  const ink=(r,g=0,b=0)=>'rgb('+r+','+g+','+b+')'
  const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)}
  const frame=(x,y,w,h,col,bold=1)=>{
    c.strokeStyle=col;c.lineWidth=bold;c.strokeRect(x,y,w,h)
  }
  const polygon=(pts,col)=>{
    c.beginPath();for(const [x,y] of pts)c.lineTo(x,y)
    c.closePath();c.fillStyle=col;c.fill()
  }
  // Draw in pixel coordinates from the cornice down to the foundation.
  for(let i=0;i<styles.length;i++){
    c.save();c.translate(i%4*256,Math.floor(i/4)*256)
    c.beginPath();c.rect(0,0,256,256);c.clip()
    rect(0,0,256,256,ink(218))
    if([0,1,6,8,11,12].includes(i)){
      const period=i===0||i===8||i===12?16:i===1?12.8:8
      for(let y=0;y<255;y+=period){
        const light=c.createLinearGradient(0,y,0,y+period)
        for(const [k,v] of [[0,95],[.1,218],[.3,250],[.83,i===0||i===8||i===12?136:201],[1,65]])light.addColorStop(k,ink(v))
        rect(0,y,256,period,light)
        if(i===8||i===12){
          const u=(y*3.519)%173
          rect(u,y+7,37,1,ink(137))
          rect(u+6,y+9,53,1,ink(159))
          rect(u+20,y+6,4,3,ink(99))
        }
      }
      if(i===6){
        rect(0,220,256,20,ink(54,14))
        rect(0,217,256,3,ink(0,230))
      }
      if(i===11)for(const x of [4,248])rect(x,0,4,256,ink(45,157))
    }else if(i>=2&&i<=4||i===10){
      const step=i===3?6.4:i===10?8:256/36
      for(let row=0;row<256/step;row++)for(let k=-1;k<12;k++){
        const w=256/12,x=(k+row%2*.5)*w,y=row*step
        const brick=195+Math.floor(52*(.5+.5*Math.cos(row*12.1+k*49.4)))
        rect(x,y,w,step,ink(98,48))
        rect(x+1,y+1,w-1,step-1,ink(brick))
        rect(x+1,y+1,w-1,.6,ink(171,56))
      }
      if(i===4)for(const y of [218,226])rect(0,y,256,5.8,ink(28,166))
      if(i===10){
        for(const y of [9,25,218])rect(0,y,256,6,ink(106,78))
        for(let x=66;x<198;x+=9)rect(x,32,8,16,ink(55,122))
      }
    }else if(i===9||i===13){
      for(let x=0;x<256;x+=16){
        const shade=202+Math.round(31*Math.sin(x*.44))
        rect(x,0,16,256,ink(shade));rect(x,0,2,256,ink(99));rect(x+2,0,1,256,ink(250))
        rect(x+7,46,1,73+45*Math.sin(x),ink(shade-34))
      }
      for(const y of [14,200,224])rect(0,y,256,8,ink(98,74))
      if(i===13)for(let y=208;y<=255;y+=8)rect(0,y,256,2,ink(111))
    }else if(i===14){
      rect(0,0,256,4,ink(67));rect(0,4,256,2,ink(134,82))
      rect(0,0,3,256,ink(71));rect(3,4,2,252,ink(176))
      rect(0,204,256,43,ink(116));rect(0,204,256,5,ink(12,180))
      for(let x=9;x<252;x+=9)rect(x,210,1,31,ink(58))
    }else if(i===15){
      rect(0,0,256,256,ink(47,46))
      rect(11,39,234,217,ink(42))
      for(const x of [16,131]){
        rect(x,44,110,207,ink(202))
        frame(x+4,48,102,198,ink(99),3)
        for(const y of [57,229])rect(x===16?10:235,y,11,13,ink(58))
        const r=x===16?118:134
        rect(r,136,5,19,ink(35))
      }
      frame(148,77,80,168,ink(77),3);rect(154,145,6,11,ink(33))
      rect(20,56,42,24,ink(0,140));rect(23,60,36,16,ink(60))
      rect(0,0,256,9,ink(101));rect(0,251,256,5,ink(35))
      c.restore();continue
    }else if(i===5){
      rect(0,0,256,12,ink(182));rect(0,12,256,2,ink(100))
      rect(0,15,256,5,ink(8,191))
    }else{
      for(let x=0;x<256;x+=8){
        rect(x,0,3,256,ink(128));rect(x+4,0,1,256,ink(243))
      }
      rect(6,60,244,194,ink(62));rect(12,68,232,186,ink(120))
      for(let y=73;y<254;y+=14){
        rect(12,y,232,2,ink(73));rect(12,y+2,232,1,ink(165))
      }
      rect(16,81,224,23,ink(24,0,53))
      for(let x=16;x<240;x+=32)rect(x,81,3,23,ink(19))
      rect(11,249,234,7,ink(22));c.restore();continue
    }
    const [width,height,y]=windows[i]
    const x=128-width/2
    const trim=i===0||i===1?ink(0,170):ink(0,205)
    rect(x-10,y-9,width+22,height+27,ink(77))
    rect(x-8,y-8,width+16,height+16,i===2?ink(82,10):trim)
    if(i<2||i===8){
      // Ornamental timber head, carved apron and side pilasters.
      rect(x-16,y-14,width+32,6,ink(0,235))
      rect(x-13,y-18,width+26,5,ink(12,90))
      polygon([[x-11,y-18],[128,y-33],[x+width+11,y-18]],trim)
      for(const v of [-1,1]){
        const r=128+(width/2+6)*v
        rect(r-2,y-7,4,height+23,ink(0,236))
        for(let j=0;j<7;j++)rect(r-2,y+8+j*17,4,5,ink(10,81))
      }
      for(let n=0;n<9;n++)polygon([[x+n*12,y+10+height],[x+n*12+5,y+16+height],[x+n*12+10,y+10+height]],trim)
      if(i===8){
        for(let j=-3;j<=3;j++){
          const a=128+j*14,b=y-34+Math.abs(j)*4
          polygon([[a-7,b],[a,b-10],[a+7,b],[a,b+7]],ink(7,233))
          rect(a-2,b-3,4,4,ink(47))
        }
      }
    }else if(i===2||i===3||i===10){
      for(let j=0;j<8;j++){
        rect(x-13,y+j*15,8,8,ink(80,20))
        rect(x+width+5,y+j*15,8,8,ink(80,20))
      }
      rect(x-17,y-10,width+34,6,ink(62,24))
    }else if(i===13){
      polygon([[x-15,y-10],[128,y-32],[x+width+15,y-10]],ink(5,216))
      polygon([[x-4,y-13],[128,y-26],[x+width+4,y-13]],ink(23,55))
      for(const side of [-1,1])rect(126+side*(width/2+11),y-10,5,height+31,ink(5,214))
    }
    rect(x-3,y-3,width+6,height+6,ink(17))
    rect(x,y,width,height,ink(0,215));rect(x+4,y+4,width-8,height-8,ink(0,0,207))
    for(let a=6;a<width-6;a++){
      const shade=Math.min(1,Math.min(a,width-a)*.037)
      rect(x+a,y+4,1,height-8,ink(0,0,Math.round(71+shade*140+15*Math.sin(a*.83))))
    }
    rect(x+4,y+4,width-8,6,ink(0,0,84))
    const panes=i===9?4:i>=4&&i!==8&&i!==12&&i!==10?3:2
    for(let j=1;j<panes;j++){
      const px=x+width*j/panes
      rect(px-3,y,6,height,ink(4,35));rect(px-2,y,4,height,ink(0,188))
    }
    rect(x,y+30,width,5,ink(0,205));rect(x+4,y+35,width-8,2,ink(5,44))
    frame(x+4,y+4,width-8,height-8,ink(0,52),2)
    rect(x-12,y+height+6,width+24,6,ink(0,255))
    rect(x-8,y+height+12,width+16,2,ink(0,81))
    if(i===12){
      for(const side of [-1,1]){
        const sx=128+side*70-16
        rect(sx,y-1,32,height+2,ink(68))
        for(let b=1;b<32;b+=7)rect(sx+b,y,6,height,ink(173,21))
        for(const t of [y+14,y+height-18])rect(sx,t,32,5,ink(86))
      }
      polygon([[x-9,y+55],[x+width+8,y+81],[x+width+8,y+94],[x-9,y+69]],ink(178,13))
      polygon([[x-6,y+84],[x+width+11,y+40],[x+width+11,y+54],[x-6,y+98]],ink(132,20))
    }
    c.restore()
  }
  const tex=new T.CanvasTexture(canvas)
  tex.anisotropy=2
  return tex
}
