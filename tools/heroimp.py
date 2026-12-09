# hero motion frames (2x2 sheet, shared scale) + chain lock icon (2026-12-09)
import json, base64, io, sys, os
from PIL import Image
D='/private/tmp/claude-501/s/503585373702/scratchpad/sheets/'
HTML=sys.argv[1]
def enc(im,q=82):
    b=io.BytesIO();im.save(b,'WEBP',quality=q,method=6);return 'data:image/webp;base64,'+base64.b64encode(b.getvalue()).decode()
def key(im):
    im=im.convert('RGBA');px=[]
    for r,g,b,a in im.getdata():
        mx=max(r,b)
        if g>140 and g-mx>60:px.append((0,0,0,0))
        elif g>mx:px.append((r,mx,b,a))
        else:px.append((r,g,b,a))
    out=Image.new('RGBA',im.size);out.putdata(px);bb=out.getbbox();return out.crop(bb) if bb else out
out={}
for ch in ['trump','mahjong','tarot','colors','hana']:
    f=D+'g_mo_'+ch+'.png'
    if not os.path.exists(f):continue
    im=Image.open(f).convert('RGB');W,H=im.size;cw,chh=W//2,H//2
    for i,p in enumerate(['idle','cast','slash','hurt']):
        c,r=i%2,i//2;cell=key(im.crop((c*cw+3,r*chh+3,(c+1)*cw-3,(r+1)*chh-3)))
        s=0.8;cell=cell.resize((int(cell.width*s),int(cell.height*s)),Image.LANCZOS)
        out['mo_'+ch+'_'+p]=enc(cell)
if os.path.exists(D+'g_chain.png'):
    c=key(Image.open(D+'g_chain.png'));c.thumbnail((420,630),Image.LANCZOS);out['ic_chain']=enc(c,85)
s=open(HTML,encoding='utf-8').read()
a=s.find('/*AIBG_START*/const AIBG=')+len('/*AIBG_START*/const AIBG=');e=s.find('/*AIBG_END*/')
d=json.loads(s[a:e].rstrip().rstrip(';'));d.update(out)
s=s[:a]+json.dumps(d,ensure_ascii=False,indent=0)+';'+s[e:]
open(HTML,'w',encoding='utf-8').write(s);print({k:len(v)//1024 for k,v in out.items()})
