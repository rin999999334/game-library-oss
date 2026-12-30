import {useEffect,useState,type ReactNode} from 'react';
import {adminClient,checkAdmin} from './admin/apply';
import {clearArchiveStorage} from './archive-storage';
import {forgetArchives} from './cache';
export default function ArchiveAccess({children}:{children:ReactNode}){
 const [state,setState]=useState<{user?:string;error?:string}>({});
 useEffect(()=>{let active=true;let generation=0;
  async function verify(){const ticket=++generation;try{const user=await checkAdmin();try{sessionStorage.setItem('archive-verified-user',user.id)}catch{/* Storage optional. */}if(active&&ticket===generation)setState({user:user.id});}catch{const {data:{session}}=await adminClient.auth.getSession();let remembered=false;try{remembered=!!session&&sessionStorage.getItem('archive-verified-user')===session.user.id}catch{/* Storage optional. */}if(!navigator.onLine&&remembered&&session&&session.expires_at&&session.expires_at*1000>Date.now()){if(active&&ticket===generation)setState({user:session.user.id});return;}if(active&&ticket===generation)setState({error:'アーカイブの閲覧には管理者ログインが必要です。'});}}
  void verify();const {data}=adminClient.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT'||event==='SIGNED_IN'){generation++;try{sessionStorage.removeItem('archive-verified-user')}catch{/* Storage optional. */}forgetArchives();void clearArchiveStorage();setState({});queueMicrotask(()=>{if(active)void verify()});}});
  return()=>{active=false;generation++;data.subscription.unsubscribe();};
 },[]);
 if(state.error)return <p className="empty-desc">{state.error} <a href="/admin">管理画面でログイン</a></p>;
 if(!state.user)return <p role="status">閲覧権限を確認しています…</p>;
 return <div key={state.user}>{children}</div>;
}
