import test from 'node:test'
import assert from 'node:assert/strict'
import {vkTarget,widgetUrl,songTitle,metadata,playOrder,advance} from '../src/music.js'
import {phonePlacement} from '../src/handset.js'

test('Shared VK playlists, direct and encoded mobile links use the same player',()=>{
  for(const url of [
    'https://vk.com/music/playlist/-100_42_abc123?from=share',
    'https://m.vk.ru/audio?z=audio_playlist-100_42_abc123%2Fmore',
    'vk.com/audio_playlist-100_42?access_key=abc123',
    'https://music.vk.com/playlist/-100_42_abc123',
    'Слушай https://vk.ru/music/album/-100_42_abc123'
  ]){
    const p=vkTarget(url)
    assert.equal(p.kind,'playlist',url)
    const frame=new URL(widgetUrl(p,320,'https://example.org/play/'))
    assert.equal(frame.origin,'https://vk.com')
    assert.equal(frame.pathname,'/widget_playlist.php')
    assert.equal(frame.searchParams.get('oid'),'-100')
    assert.equal(frame.searchParams.get('pid'),'42')
    assert.equal(frame.searchParams.get('hash'),'abc123')
  }
})
test('Search escapes special characters, arbitrary links cannot create frames',()=>{
  const title='Кино & Цой + 1989'
  const t=vkTarget(title)
  assert.equal(t.kind,'search')
  assert.equal(new URL(t.href).pathname,'/search/audio')
  assert.equal(new URL(t.href).searchParams.get('q'),title)
  assert.equal(vkTarget('https://vk.cc/abcdef').kind,'external')
  for(const s of ['','javascript:alert(1)','https://vk.com.example.org/playlist/10_10','https://vk.com@example.org/music/playlist/10_10','https://vk.com/foo','https://vk.com/playlist/123_0'])assert.equal(vkTarget(s),null)
})
test('The stereo reads Cyrillic ID3 artist/title and falls back to a local filename',async()=>{
  const frame=(id,value)=>{
    const data=Buffer.from(value)
    return Buffer.concat([Buffer.from(id),Buffer.from([0,0,0,data.length+1,0,0,3]),data])
  }
  const payload=Buffer.concat([frame('TIT2','Вокзал'),frame('TPE1','Зимник')])
  const tagged=new File([Buffer.from('ID3'),new Uint8Array([4,0,0,0,0,0,payload.length]),payload],'01.mp3')
  assert.equal(await songTitle(tagged),'Зимник — Вокзал')
  assert.equal(await songTitle(new File(['no tags'],'Без метаданных.wav')),'Без метаданных')
})

test('Album art is extracted only as a supported embedded image and file names retain artist/title',async()=>{
  const tagged=type=>{
    const picture=Buffer.concat([Buffer.from([3]),Buffer.from(type),Buffer.from([0,3,0,5,8,1])])
    const frame=Buffer.concat([Buffer.from('APIC'),Buffer.from([0,0,0,picture.length,0,0]),picture])
    return new File([Buffer.from('ID3'),new Uint8Array([3,0,0,0,0,0,frame.length]),frame],'Маяк — Переезд.mp3')
  }
  const song=await metadata(tagged('image/png'))
  assert.equal(song.artist,'Маяк')
  assert.equal(song.title,'Переезд')
  assert.equal(song.art.type,'image/png')
  assert.deepEqual([...new Uint8Array(await song.art.arrayBuffer())],[5,8,1])
  assert.equal((await metadata(tagged('text/html'))).art,null)
})
test('Shuffle preserves the current song, repeat applies only to natural endings',()=>{
  const order=playOrder(8,5,true,()=>.16)
  assert.equal(order[0],5)
  assert.deepEqual([...order].sort(),playOrder(8,3,false))
  const last=order.at(-1)
  assert.equal(advance(order,last,1,true,'off'),null)
  assert.equal(advance(order,last,1,true,'all'),5)
  assert.equal(advance(order,last,1,true,'one'),last)
  assert.equal(advance(order,last,1,false,'one'),5)
  assert.equal(advance(order,5,-1,false,'off'),last)
  assert.equal(advance([],0,1,true,'all'),null)
})
test('The raised handset keeps road centre and touch pedals reachable',()=>{
  for(const [w,h,touch,left,top] of [[1280,720,false],[1920,1080,false],[844,390,true,687,228],[667,375,true,542,236],[390,844,true,233,694]]){
    const {x,y,scale}=phonePlacement(w,h,touch,left,top)
    assert.ok(x-155*scale>w*.52)
    assert.ok(y-274*scale>52)
    assert.ok(y+274*scale<h)
    if(touch)assert.ok(x+155*scale<left-14||y+274*scale<top-14)
  }
})
