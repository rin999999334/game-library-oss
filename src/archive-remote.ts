import {adminClient} from './admin/apply';
import {readArchiveJSON,readArchiveImage} from './archive-storage';
export async function remoteArchive<T>(id:string,part:string,query:Record<string,string>):Promise<T>{
 const {data:{session}}=await adminClient.auth.getSession();
 if(!session)throw new Error('アーカイブの閲覧には管理者ログインが必要です。設定の管理画面からログインしてください。');
 const key='/archive-private/'+session.user.id+'/'+id+'?'+new URLSearchParams({part,...query});
 return readArchiveJSON<T>(key,async()=>{
  // Server-side RPC enforces existing admin membership and returns only the requested section.
  const {data,error}=await adminClient.rpc('read_game_archive',{game:id,section:part,document:query.id??'',query:query.q??'',page_size:Number(query.limit)||40});
  if(error&&/fetch|network/i.test(error.message))throw new TypeError('アーカイブに接続できません。');
  if(error)throw new Error(error.code==='42501'?'アーカイブを閲覧する権限がありません。':'アーカイブを読み込めませんでした。');
  return new Response(JSON.stringify(data),{headers:{'Content-Type':'application/json'}});
 });
}
export async function archiveImage(key:string):Promise<string>{
 if(!/^[a-f0-9]{64}\.[a-zA-Z0-9]+$/.test(key))throw new Error('Invalid archive image');
 const {data:{session}}=await adminClient.auth.getSession();if(!session)throw new Error('ログインが必要です。');
 const blob=await readArchiveImage('/archive-private/'+session.user.id+'/media/'+key,async()=>{
 const {data,error}=await adminClient.storage.from('archive-internal').download('reading-assets/'+key);
 if(error||!data)throw new Error('画像は準備中です。');return data;});
 return URL.createObjectURL(blob);
}
