# Title / home / shop art import (2026-12-09)
import json, base64, io, sys
from PIL import Image
D='/private/tmp/claude-501/s/503585373702/scratchpad/sheets/'
HTML=sys.argv[1]
def enc(im,q=80,fmt='WEBP'):
    b=io.BytesIO();im.save(b,fmt,quality=q,method=6);return 'data:image/webp;base64,'+base64.b64encode(b.getvalue()).decode()
def key(im):
    im=im.convert('RGBA');px=[]
    for r,g,b,a in im.getdata():
        mx=max(r,b)
        if g>150 and g-mx>70:px.append((0,0,0,0))
        elif g>mx:px.append((r,mx,b,a))
        else:px.append((r,g,b,a))
    out=Image.new('RGBA',im.size);out.putdata(px);bb=out.getbbox();return out.crop(bb) if bb else out
def fit(im,mx):
    w,h=im.size;s=min(1,mx/max(w,h));return im.resize((max(1,int(w*s)),max(1,int(h*s))),Image.LANCZOS)
out={}
out['title_bg']=enc(Image.open(D+'title_bg.png').convert('RGB').resize((1440,960),Image.LANCZOS),78)
out['title_logo']=enc(fit(key(Image.open(D+'title_logo.png')),900),85)
im=Image.open(D+'ui_icons.png').convert('RGB');W,H=im.size;cw,ch=W/4,H/3
names=['cr_1','cr_2','cr_3','cr_4','cr_5','ic_noads','ic_gift','ic_check','tab_shop','tab_home','tab_gem','ic_gold']
for i,n in enumerate(names):
    c,r=i%4,i//4;cell=im.crop((int(c*cw+4),int(r*ch+4),int((c+1)*cw-4),int((r+1)*ch-4)))
    out[n]=enc(fit(key(cell),256),82)
s=open(HTML,encoding='utf-8').read()
a=s.find('/*AIBG_START*/const AIBG=')+len('/*AIBG_START*/const AIBG=');e=s.find('/*AIBG_END*/')
body=s[a:e].rstrip().rstrip(';');d=json.loads(body);d.update(out)
s=s[:a]+json.dumps(d,ensure_ascii=False,indent=0)+';'+s[e:]
open(HTML,'w',encoding='utf-8').write(s);print({k:len(v)//1024 for k,v in out.items()})
