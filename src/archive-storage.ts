// Only responses a person has opened are cached. Storage failure leaves online reading available.
const NAME='game-archive-read-v1',MAX_ITEMS=64,MAX_BYTES=20*1024*1024,TTL=5*60*1000;
export async function readArchiveJSON<T>(url:string,request?:()=>Promise<Response>):Promise<T>{
 let cache:Cache|undefined,hit:Response|undefined;
 try{cache=await caches.open(NAME);hit=(await cache.match(url))??undefined;}catch{/* CacheStorage requires a supported secure context. */}
 if(hit&&Date.now()-Number(hit.headers.get('X-Archive-Cached-At'))<TTL)return hit.json() as Promise<T>;
 try{
  const etag=hit?.headers.get('ETag');
  const response=request?await request():await fetch(url,{headers:etag?{'If-None-Match':etag}:undefined});
  if(response.status===304&&hit)return hit.json() as Promise<T>;
  if(!response.ok)throw new Error('アーカイブを読み込めませんでした。');
  const body=await response.text();
  const parsed=JSON.parse(body) as T;
  if(cache&&new Blob([body]).size<MAX_BYTES){
   try{
    const headers=new Headers(response.headers);headers.set('X-Archive-Cached-At',String(Date.now()));headers.set('X-Archive-Bytes',String(new Blob([body]).size));
    await cache.delete(url);await cache.put(url,new Response(body,{headers}));
    const keys=await cache.keys();let size=0;
    for(const key of [...keys].reverse()){const r=await cache.match(key);size+=Number(r?.headers.get('X-Archive-Bytes')??0);if(size>MAX_BYTES||keys.indexOf(key)<keys.length-MAX_ITEMS)await cache.delete(key);}
   }catch{/* Browser quota and private browsing must not prevent reading. */}
  }
  return parsed;
 }catch(error){if(hit&&error instanceof TypeError)return hit.json() as Promise<T>;throw error;}
}
export async function clearArchiveStorage(){try{await caches.delete(NAME);}catch{/* Unavailable storage. */}}

export async function readArchiveImage(url:string,request:()=>Promise<Blob>):Promise<Blob>{
 let cache:Cache|undefined;
 try{cache=await caches.open(NAME);const hit=await cache.match(url);if(hit)return hit.blob();}catch{/* Local storage is optional. */}
 const blob=await request();
 if(cache&&blob.size<MAX_BYTES){try{
  await cache.put(url,new Response(blob,{headers:{'X-Archive-Bytes':String(blob.size)}}));
  const keys=await cache.keys();let bytes=0;
  for(const key of [...keys].reverse()){const response=await cache.match(key);bytes+=Number(response?.headers.get('X-Archive-Bytes')??0);if(bytes>MAX_BYTES||keys.indexOf(key)<keys.length-MAX_ITEMS)await cache.delete(key);}
 }catch{/* Online image remains available even if the cache is full. */}}
 return blob;
}
