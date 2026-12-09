# Build github-upload/: card-dungeon.html (code) + data/<block>-N.js chunks (<7.5MB each) (2026-12-09)
import json,re,os,glob
SRC='card-dungeon.html';OUT='github-upload';LIM=7_500_000
s=open(SRC,encoding='utf-8').read()
for f in glob.glob(OUT+'/data/*.js'):os.remove(f)
os.makedirs(OUT+'/data',exist_ok=True);scripts=[]
for name in ('AIBG','AIIMG','DOTPX'):
    st='/*%s_START*/'%name;en='/*%s_END*/'%name;a=s.index(st);b=s.index(en,a)
    blk=s[a+len(st):b];m=re.match(r'\s*const '+name+r'=(.*);\s*$',blk,re.S);obj=json.loads(m.group(1))
    nested=all(isinstance(v,dict) for v in obj.values())
    items=[((sub,k),v) for sub,d in obj.items() for k,v in d.items()] if nested else list(obj.items())
    chunks=[[]];size=0
    for k,v in items:
        l=len(json.dumps(v))+40
        if size+l>LIM and chunks[-1]:chunks.append([]);size=0
        chunks[-1].append((k,v));size+=l
    for i,c in enumerate(chunks,1):
        fn='data/%s-%d.js'%(name.lower(),i)
        if nested:
            g={}
            for (sub,k),v in c:g.setdefault(sub,{})[k]=v
            body='(function(D){var P=%s;for(var k in P)D[k]=Object.assign(D[k]||{},P[k])})(window.__%s=window.__%s||{});\n'%(json.dumps(g,ensure_ascii=False,separators=(',',':')),name,name)
        else:body='window.__%s=Object.assign(window.__%s||{},%s);\n'%(name,name,json.dumps(dict(c),ensure_ascii=False,separators=(',',':')))
        open(OUT+'/'+fn,'w',encoding='utf-8').write(body)
        scripts.append(fn);print(fn,os.path.getsize(OUT+'/'+fn),len(c))
    s=s[:a]+st+'const %s=window.__%s||{};'%(name,name)+en+s[b+len(en):]
tags=''.join('<script src="%s"></script>\n'%f for f in scripts)
i=s.index('<script');s=s[:i]+tags+s[i:]
open(OUT+'/card-dungeon.html','w',encoding='utf-8').write(s);print('html',len(s.encode()))
