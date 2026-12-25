import { chromium } from '@playwright/test'
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'
const root=path.resolve(import.meta.dirname,'../..'), page=process.argv[2], out=process.argv[3], q=process.argv[4]||''
const srv=http.createServer((rq,r)=>{const u=decodeURIComponent(rq.url.split('?')[0]);if(rq.method==='POST'){const c=[];rq.on('data',d=>c.push(d));rq.on('end',()=>{fs.writeFileSync(path.join(root,u.slice(1)),Buffer.concat(c));r.end('ok')});return}
let p=u.startsWith('/three/')?path.join(root,'node_modules',u):path.join(root,u);try{const b=fs.readFileSync(p);r.writeHead(200,{'content-type':p.endsWith('.js')?'text/javascript':p.endsWith('.html')?'text/html':'application/octet-stream'});r.end(b)}catch{r.writeHead(404);r.end()}}).listen(5335)
const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});const pg=await b.newPage({viewport:{width:1600,height:1050}});pg.on('pageerror',e=>console.log('ERR',e.message));pg.on('console',m=>console.log(m.text()))
await pg.goto('http://127.0.0.1:5335/scripts/shell/'+page+q);await pg.waitForFunction(()=>window.DONE,null,{timeout:300000});await pg.waitForTimeout(300)
console.log(JSON.stringify(await pg.evaluate(()=>window.INFO)));await pg.screenshot({path:out});await b.close();srv.close()
