import * as T from 'three'

export function createMirrors(){
  const build=(w,h,fov)=>{
    const target=new T.WebGLRenderTarget(w,h)
    target.texture.repeat.set(-1,1)
    target.texture.offset.set(1,0)
    return {target,camera:new T.PerspectiveCamera(fov,w/h,.12,160)}
  }
  const rear=build(448,106,17),left=build(192,106,28)
  let next=0,side=0
  function render(renderer,scene,cabin,weather,s,time,force){
    if(!force && time<next) return
    next=time+1/32
    cabin.root.visible=weather.glass.visible=weather.film.visible=false
    for(const m of (force?[rear,left]:[side++%2?left:rear])){
      const shift=m===rear?-.04:-1.03
      m.camera.position.set(s.x+shift*Math.cos(s.heading),s.y+(m===rear?1.29:1.04),s.z+shift*Math.sin(s.heading))
      m.camera.rotation.set(-.075-s.pitch,Math.PI-s.heading-(m===rear?0:.21),s.roll,'YXZ')
      renderer.setRenderTarget(m.target)
      renderer.render(scene,m.camera)
    }
    renderer.setRenderTarget(null)
    cabin.root.visible=weather.glass.visible=weather.film.visible=true
  }
  return {rear:rear.target.texture,left:left.target.texture,render}
}
