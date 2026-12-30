import json,csv,os,re,requests
from pathlib import Path
r=Path('/Users/rin/game-library-archive');vault=Path('/Users/rin/Downloads/ルール')
env=dict(l.split('=',1) for l in (r/'.env.local').read_text().splitlines() if '=' in l)
events=requests.get(env['VITE_SUPABASE_URL']+'/rest/v1/events?select=id,name',headers={'apikey':env['VITE_SUPABASE_PUBLISHABLE_KEY']},timeout=20).json()
byname={e['name']:e for e in events};groups={}
for row in csv.DictReader((vault/'40_作業管理/処理台帳.csv').open()):groups.setdefault(row['game'],[]).append(row)
registry=[{'eventId':'a08634e1-6230-5750-b70b-5dbcbdabf070','name':'ゴツモリ','endpoint':'/__archive/gotsumori.json'}];unmatched=[]
for name,rows in groups.items():
 if name=='ゴツモリ':continue
 event=byname.get(name)
 if not event:unmatched.append(name);continue
 blocks=[]
 for row in sorted(rows,key=lambda x:int(x['chapter_order'] or 0)):
  text=(vault/row['canonical_note']).read_text().split('---',2)[-1].strip()
  for paragraph in text.split('\n\n'):
   m=re.match(r'^(#{1,6}) (.+)$',paragraph)
   if paragraph.strip():blocks.append({'level':len(m[1]) if m else 0,'text':m[2] if m else paragraph})
 key=event['id'];data={'public_event_id':key,'docs':[],'master_articles':[],'rule_blocks':blocks,'canonical':'; '.join(x['canonical_note'] for x in rows)}
 (r/'.local-archive'/f'{key}.json').write_text(json.dumps(data,ensure_ascii=False))
 registry.append({'eventId':key,'name':name,'endpoint':f'/__archive/{key}.json'})
p=r/'src/archive.ts';s=p.read_text();s=re.sub(r'export const archives = .*?;', 'export const archives = '+json.dumps(registry,ensure_ascii=False)+';',s,count=1);p.write_text(s)
p=r/'build/local-archive.ts';s=p.read_text().replace("if(path==='/gotsumori.json')","if(/^\\/(?:gotsumori|[a-f0-9-]{36})\\.json$/.test(path))").replace("resolve(root,'gotsumori.json')","resolve(root,path.slice(1))");p.write_text(s)
(r/'.local-archive/expansion-report.json').write_text(json.dumps({'games':len(registry),'unmatched':unmatched},ensure_ascii=False,indent=2))
print('Registered',len(registry),'games; unmatched names',unmatched)
