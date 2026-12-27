"""Extract source membership candidates from the scanned kanji index (pages 139–158).
Require the bold index glyph to occur in its neighboring example on the same row.
The generated candidates need visual review before use.
"""
import os,json,pathlib,collections,sys
tmp=pathlib.Path(os.environ['TEMP'])/'soumatome-n1-kanji-index-ocr'
known={k['character']:k for k in json.loads(pathlib.Path('src/data/kanji-all.json').read_text(encoding='utf8'))['kanji']}
accepted={}
for line in (tmp/'pages.jsonl').read_text(encoding='utf8').splitlines():
 p=json.loads(line)
 if p['page']>158:continue
 words=[w for l in p['lines'] for w in l['words']]
 keys=[w for w in words if 19<=w['height']<=27 and w['text'] in known and 110<=w['y']<=1570]
 def match(w):
  return next((v for v in words if 23<=v['x']-w['x']<=105 and abs(v['y']-w['y'])<=5 and w['text'] in v['text'] and v['height']>=15),None)
 candidates=[(w,match(w)) for w in keys]
 candidates=[(w,v) for w,v in candidates if v]
 def aligned(w,offset):
  return any(abs(w['x']-(77+offset+204*n))<=4 for n in range(5))
 offset=max(range(-20,81),key=lambda off:sum(aligned(w,off) for w,v in candidates))
 selected=[(w,v) for w,v in candidates if aligned(w,offset)]
 print(p['page'],offset,len(selected),''.join(w['text'] for w,v in sorted(selected,key=lambda a:(a[0]['x']//204,a[0]['y']))))
 for w,v in selected:
  accepted.setdefault(w['text'],{'page':p['page'],'x':round(w['x']),'y':round(w['y']),'example':v['text']})
(tmp/'candidates.json').write_text(json.dumps(accepted,ensure_ascii=False,indent=2),encoding='utf8')
print('unique',len(accepted),collections.Counter(known[c]['level'] for c in accepted))
if '--write' in sys.argv:
 items=[{'id':'kanji-'+ch,'page':v['page']} for ch,v in sorted(accepted.items(),key=lambda kv:(kv[1]['page'],kv[1]['x']//204,kv[1]['y']))]
 data={'source':'Nihongo Sou Matome N1 - Kanji.pdf','method':'OCR index glyph plus same-row example match; canonical kanji records supply readings and meanings. Partial extraction, not manually verified. Page numbers are zero-based PDF indices.','entries':items}
 pathlib.Path('src/data/soumatome-n1-kanji-index.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
