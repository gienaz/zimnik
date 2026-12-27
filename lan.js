import {networkInterfaces} from 'node:os'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {gzipSync} from 'node:zlib'

// Bind only to a private LAN address. Never expose project files or upload routes.
const nets=Object.values(networkInterfaces()).flat().filter(n=>n.family==='IPv4'&&!n.internal&&
  /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(n.address)&&n.netmask!=='255.255.255.255')
const net=nets.find(n=>n.address.startsWith('192.168.'))||nets[0]
if(!net)throw new Error('Не найден адрес локальной сети')
const url='http://'+net.address+':4173/'
const file=new URL('./dist/index.html',import.meta.url)
let lastPage,packed
createServer(async(req,res)=>{
  if(!['HEAD','GET'].includes(req.method)||!['/','/index.html'].includes(req.url.split('?')[0]))return res.writeHead(404).end()
  try{
    const page=await readFile(file)
    if(!lastPage?.equals(page)){lastPage=page;packed=gzipSync(page)}
    const gzip=/\bgzip\b/.test(req.headers['accept-encoding']||'')
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache','Vary':'Accept-Encoding',
      ...(gzip?{'Content-Encoding':'gzip'}:{})})
    res.end(gzip?packed:page)
  }catch{res.writeHead(503).end('Build unavailable')}
}).listen(4173,net.address,()=>console.log('Открой на телефоне в той же сети: '+url))
