import {lazy,Suspense,useEffect,useRef,useState} from 'react';
import {archiveFor,archives,loadArchive,type ArchiveDoc,type RuleBlock} from './archive';
import {loadEvents} from './api';
import {useDebounced,useResource} from './hooks';
import {orderGames} from './model';
import type {Navigation} from './navigation';
import {Icon,ListRow,Status} from './ui';
import './archive.css';

export function ArchiveLinks({id,nav}:{id:string;nav:Navigation}){
 if(!archiveFor(id))return null;
 return <section className="archive-links"><h2>アーカイブ</h2><div className="list"><ListRow title="ルール" onClick={()=>nav.go('archive-rule/'+id)}/><ListRow title="マスイベ" onClick={()=>nav.go('archive-events/'+id)}/><ListRow title="掲示板アーカイブ" onClick={()=>nav.go('archive-board/'+id)}/><ListRow title="カード" onClick={()=>nav.go('game-cards/'+id)}/></div></section>;
}
export function ArchiveGames(props:{nav:Navigation}){return import.meta.env.DEV?<ArchiveGamesContent {...props}/>:<Suspense fallback={<p role="status">読み込み中…</p>}><ArchiveAccess><ArchiveGamesContent {...props}/></ArchiveAccess></Suspense>;}
function ArchiveGamesContent({nav}:{nav:Navigation}){
 const resource=useResource('events',loadEvents);
 const events=orderGames(resource.data??[]).filter(e=>e.id===archives[0].eventId);
 return <Status {...resource}>{events.map(e=><ArchiveEventGrid key={e.id} id={e.id} name={e.name} nav={nav}/>)}</Status>;
}
function ArchiveEventGrid({id,name,nav}:{id:string;name:string;nav:Navigation}){
 const resource=useResource('archive-index:'+id,()=>loadArchive(id));
 return <section className="home-library-section"><h2 className="home-library-year">{name}</h2><Status {...resource}><div className="grid">{[...(resource.data?.master_articles??[])].sort((a,b)=>a.number-b.number).map(e=><button className="game" key={e.number} aria-label={e.name||e.title} onClick={()=>nav.go('archive-event/'+id+'/'+e.number)}><span className="game-tile"><span className="archive-event-tile">{e.number}次</span></span><span className="label">{e.name||e.title}</span></button>)}</div></Status></section>;
}

function Article({title,meta,html,blocks,source,footer}:{title:string;meta:string;html?:string;blocks?:RuleBlock[];source?:()=>void;footer?:React.ReactNode}){
 const body=useRef<HTMLDivElement>(null);const [toc,setToc]=useState<{id:string;title:string}[]>([]);
 useEffect(()=>{const headings=[...body.current!.querySelectorAll('h1,h2,h3,h4')];setToc(headings.map((h,i)=>{h.id='archive-heading-'+i;return{id:h.id,title:h.textContent??''};}));},[html,blocks]);
 useEffect(()=>{if(!html||import.meta.env.DEV)return;let active=true;const urls:string[]=[];const images=[...body.current!.querySelectorAll<HTMLImageElement>('img[src^="/__archive/assets/"]')];const observer=new IntersectionObserver(entries=>{for(const entry of entries){if(!entry.isIntersecting)continue;const image=entry.target as HTMLImageElement;observer.unobserve(image);const key=image.getAttribute('src')!.split('/').at(-1)!;image.removeAttribute('src');void import('./archive-remote').then(m=>m.archiveImage(key)).then(url=>{if(active){urls.push(url);image.src=url}else URL.revokeObjectURL(url)}).catch(()=>{if(active)image.alt='画像は準備中です。'});}});images.forEach(image=>{image.style.minHeight='40px';observer.observe(image)});return()=>{active=false;observer.disconnect();urls.forEach(URL.revokeObjectURL)};},[html]);
 const first=blocks?.findIndex(b=>b.level===1&&b.text.startsWith('第一編'))??-1;
 return <article className="archive-article"><h2 className="archive-title">{title}</h2><div className="archive-byline"><span>{meta}</span>{source?<button onClick={source}>出典</button>:null}</div><details className="archive-toc"><summary>目次</summary><nav>{toc.map(h=><button key={h.id} onClick={()=>body.current?.querySelector('#'+h.id)?.scrollIntoView({block:'start',behavior:'smooth'})}>{h.title}</button>)}</nav></details>
 {html!==undefined?<div ref={body} className="archive-body" dangerouslySetInnerHTML={{__html:html}}/>:<div ref={body} className="archive-body">{blocks?.slice(Math.max(0,first)).map((b,i)=>b.level===1?<h2 key={i}>{b.text}</h2>:b.level===2?<h3 key={i}>{b.text}</h3>:b.level?<h4 key={i}>{b.text}</h4>:<p key={i}>{b.text.replace(/\\\n/g,'\n').replace(/\\([&@])/g,'$1')}</p>)}</div>}
 {footer}</article>;
}
function DocRow({doc,eventId,nav}:{doc:ArchiveDoc;eventId:string;nav:Navigation}){return <ListRow title={doc.title||'無題'} sub={(doc.medium==='board'?'#'+doc.external.split('/').at(-1)+' · '+doc.author:'ブログ')+' · '+doc.date} onClick={()=>nav.go('archive-source/'+eventId+'/'+doc.id)}/>;}
const ArchiveAccess=lazy(()=>import('./ArchiveAccess'));
export function ArchivePage(props:{kind:string;eventId:string;extra?:string;nav:Navigation}){return import.meta.env.DEV?<ArchivePageContent {...props}/>:<Suspense fallback={<p role="status">読み込み中…</p>}><ArchiveAccess><ArchivePageContent {...props}/></ArchiveAccess></Suspense>;}
function ArchivePageContent({kind,eventId,extra,nav}:{kind:string;eventId:string;extra?:string;nav:Navigation}){
 const [query,setQuery]=useState(''),[limit,setLimit]=useState(40);
 const index=useResource('archive-index:'+eventId,()=>loadArchive(eventId));
 const part=kind==='archive-rule'?'rules':kind==='archive-source'?'doc':kind==='archive-board'?'board':'index';
 const params=part==='doc'?{id:extra??''}:part==='board'?{q:query,limit:String(limit)}:{};
 const key='archive-part:'+eventId+':'+part+':'+JSON.stringify(params);
 const resource=useResource(key,()=>loadArchive(eventId,part,params as Record<string,string>));
 const eventIdToLoad=index.data?.master_articles.find(e=>e.number===Number(extra))?.source_id;
 const detail=useResource('archive-doc:'+eventId+':'+(kind==='archive-event'?eventIdToLoad:''),()=>kind==='archive-event'&&eventIdToLoad?loadArchive(eventId,'doc',{id:eventIdToLoad}):Promise.resolve(undefined));
 const data=resource.data;
 let contents:React.ReactNode=null;
 if(data){
  if(kind==='archive-events')contents=<><h2>マスイベ</h2><div className="list archive-event-list">{data.master_articles.map(e=><ListRow key={e.number} title={e.name||e.title} sub={e.number+'次'} onClick={()=>nav.go('archive-event/'+eventId+'/'+e.number)}/>)}</div></>;
  else if(kind==='archive-rule')contents=<Article title="本ルール" meta="清書ルール" blocks={data.rule_blocks} source={()=>nav.go('archive-rule-source/'+eventId)}/>;
  else if(kind==='archive-rule-source')contents=<><h2>ルールの出典</h2><p className="empty-desc">清書済みのルール本文を掲載しています。</p><p className="archive-metadata">{data.canonical}</p><button className="search-text-btn" onClick={()=>nav.go('archive-rule/'+eventId)}>本文を読む</button></>;
  else if(kind==='archive-event'){
   const event=data.master_articles.find(e=>e.number===Number(extra)),doc=detail.data?.docs.find(d=>d.id===event?.source_id);
   if(event&&doc)contents=<Article title={event.name||event.title} meta={event.number+'次 · '+doc.date} html={doc.held?'<p>本文は確認待ちです。</p>':doc.html} source={()=>nav.go('archive-source/'+eventId+'/'+doc.id)} footer={event.number===19?<section className="archive-related"><h2>関連資料</h2><div className="list">{['スポット公開①','スポット公開②','スポット公開③'].map(title=>data.docs.find(d=>d.title===title)).filter((d):d is ArchiveDoc=>!!d).map(d=><DocRow key={d.id} doc={d} eventId={eventId} nav={nav}/>)}</div></section>:undefined}/>;
   else contents=<Status {...detail}><p className="empty-desc">マスイベを読み込んでいます。</p></Status>;
  }else if(kind==='archive-source'){
   const doc=data.docs.find(d=>d.id===extra);
   if(doc)contents=<><h2 className="archive-title">{doc.title}</h2><p className="empty-desc">{doc.date}{doc.author?' · '+doc.author:''}</p><a href={doc.url} target="_blank" rel="noopener noreferrer">元ページを開く</a><details className="archive-source-details"><summary>出典・保存版の情報</summary><p className="archive-metadata">{doc.url}<br/>{doc.revision_id}<br/>{doc.extraction_id}<br/>SHA-256 {doc.sha}</p></details>{doc.held?<p className="empty-desc">本文表示は確認待ちです。</p>:doc.html?<div className="archive-body" dangerouslySetInnerHTML={{__html:doc.html}}/>:<div className="archive-body"><p>{doc.text}</p></div>}</>;
   else contents=<p className="empty-desc">資料が見つかりません。</p>;
  }else if(kind==='archive-board'){
   const list=data.docs;const total=data.total??list.length;
   contents=<><h2>掲示板アーカイブ</h2><div className="archive-search"><Icon name="search"/><input type="search" value={query} aria-label="掲示板の投稿番号・投稿者・本文を検索" placeholder="投稿番号・投稿者・本文を検索" onChange={e=>{setQuery(e.target.value);setLimit(40);}}/></div><p className="empty-desc">{total}件</p><div className="list">{list.slice(0,limit).map(d=><DocRow key={d.id} doc={d} eventId={eventId} nav={nav}/>)}</div>{!list.length?<p className="empty-desc">一致する投稿はありません。</p>:null}{total>limit?<button className="search-text-btn" onClick={()=>setLimit(n=>n+40)}>続きを表示</button>:null}</>;
  }
 }
 return <Status {...resource}>{contents}</Status>;
}
export function ArchiveSearch({query,nav}:{query:string;nav:Navigation}){
 const settled=useDebounced(query.trim());
 return settled?<ArchiveSearchMatches key={settled} query={settled} nav={nav}/>:null;
}
function ArchiveSearchMatches({query,nav}:{query:string;nav:Navigation}){
 const [limit,setLimit]=useState(20);
 const meta=archives[0],resource=useResource('archive-search:'+meta.eventId+':'+query+':'+limit,()=>loadArchive(meta.eventId,'search',{q:query,limit:String(limit)})),data=resource.data;
 if(resource.error)return null;
 const list=data?.docs??[],rule=data?.rule_match,total=data?.total??0;
 return <section className="results-group"><h2 className="group-header">ルール・アーカイブ</h2><Status {...resource}>
  {rule?<div className="list"><ListRow title="ゴツモリ · 本ルール" onClick={()=>nav.go('archive-rule/'+meta.eventId)}/></div>:null}
  <div className="list">{list.slice(0,limit).map(doc=><DocRow key={doc.id} doc={doc} eventId={meta.eventId} nav={nav}/>)}</div>
  {!list.length&&!rule?<p className="empty-desc">一致する資料はありません。</p>:null}
  {total>limit?<button className="search-text-btn" onClick={()=>setLimit(n=>n+20)}>続きを表示（{total}件）</button>:null}
 </Status></section>;
}
