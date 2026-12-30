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
    if(/^\/(?:gotsumori|[a-f0-9-]{36})\.json$/.test(path)){res.setHeader('Content-Type','application/json; charset=utf-8');res.end(readFileSync(resolve(root,path.slice(1))));return;}
    if(path.startsWith('/assets/')){
     const key=path.slice(8),assets=JSON.parse(readFileSync(resolve(root,'assets.json'),'utf8')) as Record<string,string>;
     const file=assets[key];if(!file){res.statusCode=404;res.end();return;}
     const mime:Record<string,string>={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',webp:'image/webp',svg:'image/svg+xml'};
     res.setHeader('Content-Type',mime[key.split('.').at(-1)!] ?? 'application/octet-stream');
     const stream=createReadStream(file);stream.on('error',()=>{res.statusCode=404;res.end();});stream.pipe(res);return;
    }
    res.statusCode=404;res.end();
   }catch {res.statusCode=404;res.end('Archive unavailable');}
  });
 }};
}
