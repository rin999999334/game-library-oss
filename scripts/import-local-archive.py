#!/usr/bin/env python3
"""Import the existing generated archive for local development, without copying assets."""
import argparse, json, hashlib, re
from pathlib import Path
from urllib.parse import unquote
from bs4 import BeautifulSoup
p=argparse.ArgumentParser();p.add_argument('--vault',required=True);args=p.parse_args()
vault=Path(args.vault).resolve(); repo=Path(__file__).resolve().parents[1]
source=vault/'40_作業管理/試行_ゴツモリ/generated/game.html'
text=source.read_text();start=text.index('const DATA=')+len('const DATA=');data,_=json.JSONDecoder().raw_decode(text[start:])
assets={}
for doc in data['docs']:
 doc.pop('raw',None)
 if not doc['html']:continue
 soup=BeautifulSoup(doc['html'],'html.parser')
 for tag in soup.find_all(['a','img']):
  attr='src' if tag.name=='img' else 'href';url=tag.get(attr,'')
  if not url or re.match(r'https?://',url):continue
  file=(source.parent/unquote(url)).resolve()
  if not file.is_relative_to(vault) or not file.is_file():raise ValueError('Asset missing or outside the archive')
  key=hashlib.sha256(file.read_bytes()).hexdigest()+file.suffix
  assets[key]=str(file);tag[attr]='/__archive/assets/'+key
 doc['html']=str(soup)
data['canonical']='10_ルール/その他/ゴツモリ/ゴツモリ/50_本ルール.md'
folder=repo/'.local-archive';folder.mkdir(exist_ok=True)
(folder/'gotsumori.json').write_text(json.dumps(data,ensure_ascii=False))
(folder/'assets.json').write_text(json.dumps(assets))
print(f'Imported {len(data["docs"])} sources and {len(assets)} asset references. No AI or database writes.')
