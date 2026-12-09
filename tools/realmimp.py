# 五界の札使い art import: title, logo, home bg, 5 world bgs (2026-12-09)
import json, base64, io, sys, os
from PIL import Image
D='/private/tmp/claude-501/s/503585373702/scratchpad/sheets/'
HTML=sys.argv[1]
def enc(im,q=78):
    b=io.BytesIO();im.save(b,'WEBP',quality=q,method=6);return 'data:image/webp;base64,'+base64.b64encode(b.getvalue()).decode()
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
bg=lambda f:enc(Image.open(D+f).convert('RGB').resize((1440,960),Image.LANCZOS))
out={}
for k,f in [('title_bg','t4.png'),('home_bg','g_home.png')]+[('w_'+c,'g_w_'+c+'.png') for c in ['trump','mahjong','tarot','colors','hana']]:
    if os.path.exists(D+f):out[k]=bg(f)
if os.path.exists(D+'g_logo.png'):out['title_logo']=enc(fit(key(Image.open(D+'g_logo.png')),900),85)
s=open(HTML,encoding='utf-8').read()
a=s.find('/*AIBG_START*/const AIBG=')+len('/*AIBG_START*/const AIBG=');e=s.find('/*AIBG_END*/')
body=s[a:e].rstrip().rstrip(';');d=json.loads(body);d.update(out)
s=s[:a]+json.dumps(d,ensure_ascii=False,indent=0)+';'+s[e:]
open(HTML,'w',encoding='utf-8').write(s);print({k:len(v)//1024 for k,v in out.items()})
