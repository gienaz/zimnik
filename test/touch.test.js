import test from 'node:test'
import assert from 'node:assert/strict'
import {touchControls} from '../src/touch.js'

test('touch steering, throttle and handbrake work independently and release safely',t=>{
  const keys=new Map()
  class Button extends EventTarget{
    classList={add(){},remove(){}}
    style={setProperty(){},removeProperty(){}}
    setPointerCapture(){}
    getBoundingClientRect(){return {left:10,width:200}}
  }
  const win=new EventTarget()
  const doc={body:new Button(),documentElement:{},getElementById(id){
    if(!keys.has(id))keys.set(id,new Button())
    return keys.get(id)
  }}
  for(const [name,value] of Object.entries({location:{search:'?touch'},window:win,document:doc})){
    const old=Object.getOwnPropertyDescriptor(globalThis,name)
    Object.defineProperty(globalThis,name,{configurable:true,value})
    t.after(()=>{if(old)Object.defineProperty(globalThis,name,old);else delete globalThis[name]})
  }
  const p=touchControls(()=>{})
  function send(id,name,pointerId,clientX=0){
    keys.get(id).dispatchEvent(Object.assign(new Event(name),{pointerId,clientX}))
  }
  send('gas','pointerdown',2)
  send('steering','pointerdown',1,20)
  send('hand','pointerdown',3)
  assert.deepEqual([p.gas,p.steer,p.hand],[1,-1,true])
  send('steering','pointermove',1,140)
  assert.ok(p.steer>0&&p.steer<1)
  send('hand','pointercancel',3)
  assert.deepEqual([p.gas,p.hand],[1,false])
  send('gas','lostpointercapture',2)
  assert.equal(p.gas,0)
  send('brake','pointerdown',4)
  assert.equal(p.brake,1)
  win.dispatchEvent(new Event('orientationchange'))
  assert.deepEqual([p.gas,p.brake,p.hand,p.steer],[0,0,false,0])
})
