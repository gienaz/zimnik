import {build} from 'esbuild'
import {readFile, mkdir, writeFile} from 'node:fs/promises'
import {createServer} from 'node:http'

const dev = process.argv.includes('--serve')
async function compile() {
  const [template, styles, license, bundle] = await Promise.all([
    readFile('src/index.html','utf8'), readFile('src/ui.css','utf8'),
    readFile('node_modules/three/LICENSE','utf8'),
    build({entryPoints:['src/main.js'],bundle:true,format:'iife',minify:!dev,write:false,
      target:'es2020',legalComments:'inline',define:{DEV:JSON.stringify(dev)}})
  ])
  return template.replace('/*STYLE*/',()=>styles).replace('/*GAME*/',()=>
    '/* Three.js\n'+license+'*/\n'+bundle.outputFiles[0].text.replace(/<\/script/gi,'<\\/script'))
}
if (!dev) {
  await mkdir('dist',{recursive:true})
  await writeFile('dist/index.html',await compile())
  await writeFile('dist/.nojekyll','')
  console.log('Standalone build: dist/index.html')
} else {
  const port = Number(process.env.PORT || 5173)
  const origin = 'http://127.0.0.1:'+port
  createServer(async(req,res)=>{
    try {
      const path = new URL(req.url,origin).pathname
      if(path==='/hold'){
        setTimeout(()=>res.writeHead(204).end(),26000)
        return
      }
      if(req.method==='GET' && ['/', '/index.html'].includes(path)){
        const html = await compile()
        res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}).end(html)
        return
      }
      // Development only. The test drive exports to this machine and nowhere else.
      if(req.method==='POST' && req.headers.origin===origin && req.headers.host===new URL(origin).host &&
        /^\/proof\/(start\.jpg|bend\.jpg|dark\.jpg|drive\.webm|drive\.mp4|timing\.json)$/.test(path)) {
        const chunks=[]
        let size=0
        for await (const data of req) {
          size+=data.length
          if(size>64*1024*1024) return res.writeHead(413).end()
          chunks.push(data)
        }
        await mkdir('proof',{recursive:true})
        await writeFile('.'+path,Buffer.concat(chunks))
        console.log('Saved',path,size)
        return res.writeHead(204).end()
      }
      res.writeHead(404).end()
    } catch(error){
      console.error(error)
      res.writeHead(500,{'Content-Type':'text/plain; charset=utf-8'}).end(String(error))
    }
  }).listen(port,'127.0.0.1',()=>console.log('ЧЕРЕПАНОВО  '+origin))
}
