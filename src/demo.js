// Timed inputs for a drive along Partizanskaya.
// There is no autopilot or change in physics during capture.
const commands=[[0,1],[8],[12,0,0,1],[13.04],[14.5,1]]
export function keyFrame(t){
  for(let i=commands.length-1;i>=0;i--){
    const [start,gas=0,steer=0,h=0]=commands[i]
    if(t>=start) return {gas,steer,handbrake:!!h,brake:0,assist:true}
  }
  return {}
}
const upload=async(file,body)=>{
  const response=await fetch('/proof/'+file,{method:'POST',body})
  if(!response.ok) throw new Error('Ошибка записи '+file)
}
export function startCapture(canvas,motor,done){
  const shots=[[0,'start'],[6.8,'dark'],[9.96,'bend']]
  const frames=[],chunks=[],tasks=[]
  const type=['video/webm;codecs=vp8,opus','video/webm;codecs=vp9,opus','video/mp4'].find(t=>window.MediaRecorder?.isTypeSupported(t))
  let recorder
  if(type&&canvas.captureStream){
    const stream=canvas.captureStream(30)
    if(motor.ctx?.state==='running') for(const track of motor.recording())stream.addTrack(track)
    recorder=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:6400000})
    recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
    tasks.push(new Promise((resolve,reject)=>{
      recorder.onstop=()=>{
        for(const track of stream.getVideoTracks())track.stop()
        upload(type.includes('webm')?'drive.webm':'drive.mp4',new Blob(chunks,{type})).then(resolve,reject)
      }
    }))
    recorder.start()
  }
  let stopping=false
  return (time,s,ms)=>{
    if(stopping) return
    if(shots.length&&time>=shots[0][0]){
      const name=shots.shift()[1]
      tasks.push(new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.96)).then(b=>upload(name+'.jpg',b)))
    }
    frames.push({time,ms,speed:s.speed,slip:s.slip,x:s.x,z:s.z})
    if(time>=16){
      stopping=true
      recorder?.stop()
      tasks.push(upload('timing.json',JSON.stringify({width:canvas.width,height:canvas.height,frames})))
      Promise.all(tasks).then(()=>done(true),e=>{console.error(e);done(false)})
    }
  }
}
