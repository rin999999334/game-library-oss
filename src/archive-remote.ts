import {supabase} from './supabase';
import {readArchiveJSON,readArchiveImage} from './archive-storage';
export async function remoteArchive<T>(id:string,part:string,query:Record<string,string>):Promise<T>{
 const key='/archive-reader-v2/'+id+'?'+new URLSearchParams({part,...query});
 return readArchiveJSON<T>(key,async()=>{
  // Read-only RPC returns the requested section. Raw captures stay private.
  const {data,error}=await supabase.rpc('read_game_archive',{game:id,section:part,document:query.id??'',query:query.q??'',page_size:Number(query.limit)||40});
  if(error&&/fetch|network/i.test(error.message))throw new TypeError('アーカイブに接続できません。');
  if(error)throw new Error(error.code==='42501'?'アーカイブを閲覧する権限がありません。':'アーカイブを読み込めませんでした。');
  return new Response(JSON.stringify(data),{headers:{'Content-Type':'application/json'}});
 });
}
export async function archiveImage(key:string):Promise<string>{
 if(!/^[a-f0-9]{64}\.[a-zA-Z0-9]+$/.test(key))throw new Error('Invalid archive image');
 const blob=await readArchiveImage('/archive-reader-v2/media/'+key,async()=>{
 const {data,error}=await supabase.storage.from('archive-internal').download('reading-assets/'+key);
 if(error||!data)throw new Error('画像は準備中です。');return data;});
 return URL.createObjectURL(blob);
}
