import { createHash } from 'node:crypto';
import { readFileSync,createReadStream } from 'node:fs';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';
export function localArchive():Plugin {
 return {name:'local-archive',apply:'serve',configureServer(server){
  server.middlewares.use('/__archive',(req,res)=>{
   const path=(req.url ?? '').split('?')[0];
   if(req.method!=='GET'&&req.method!=='HEAD'){res.statusCode=405;res.end();return;}
   try {
    const root=resolve(import.meta.dirname,'../.local-archive');
    res.setHeader('Cache-Control','no-store');
    if(/^\/(?:gotsumori|[a-f0-9-]{36})\.json$/.test(path)){const data=JSON.parse(readFileSync(resolve(root,path.slice(1)),'utf8'));
     const params=new URL(req.url??'', 'http://localhost').searchParams;
     const part=params.get('part');
     const summary=(doc:Record<string,unknown>)=>({...doc,text:'',html:''});
     let payload=data;
     if(part){
      payload={public_event_id:data.public_event_id,canonical:data.canonical,master_articles:part==='index'?data.master_articles:[],docs:[],rule_blocks:[]};
      if(part==='index')payload.docs=data.docs.filter((d:{medium:string})=>d.medium==='blog').map(summary);
      else if(part==='rules')payload.rule_blocks=data.rule_blocks;
      else if(part==='doc')payload.docs=data.docs.filter((d:{id:string})=>d.id===params.get('id'));
      else if(part==='board'||part==='search'){
       const q=(params.get('q')??'').trim().normalize('NFC').toLowerCase();
       const matches=data.docs.filter((d:Record<string,string>)=>(part!=='board'||d.medium==='board')&&[d.title,d.text,d.author,d.date,'#'+d.external.split('/').at(-1)].join('\n').normalize('NFC').toLowerCase().includes(q));
       const limit=Math.min(100,Math.max(1,Number(params.get('limit'))||40));
       payload.docs=matches.slice(0,limit).map(summary);payload.total=matches.length;
       payload.rule_match=data.rule_blocks.some((b:{text:string})=>b.text.normalize('NFC').toLowerCase().includes(q));
      }else {res.statusCode=400;res.end();return;}
     }
     const body=JSON.stringify(payload),etag='"'+createHash('sha256').update(body).digest('hex')+'"';
     res.setHeader('ETag',etag);
     if(req.headers['if-none-match']===etag){res.statusCode=304;res.end();return;}
     res.setHeader('Content-Type','application/json; charset=utf-8');res.end(body);return;}
    if(path.startsWith('/assets/')){
     const key=path.slice(8),assets=JSON.parse(readFileSync(resolve(root,'assets.json'),'utf8')) as Record<string,string>;
     const file=assets[key];if(!file){res.statusCode=404;res.end();return;}
     const mime:Record<string,string>={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',webp:'image/webp',svg:'image/svg+xml'};
     res.setHeader('Cache-Control','public, max-age=31536000, immutable');
     res.setHeader('Content-Type',mime[key.split('.').at(-1)!] ?? 'application/octet-stream');
     const stream=createReadStream(file);stream.on('error',()=>{res.statusCode=404;res.end();});stream.pipe(res);return;
    }
    res.statusCode=404;res.end();
   }catch {res.statusCode=404;res.end('Archive unavailable');}
  });
 }};
}
