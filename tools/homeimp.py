# home UI art: icons, frames, event banner, motion fx (2026-12-09)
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
def fit(im,mx):
    im=im.copy();im.thumbnail((mx,mx),Image.LANCZOS);return im
out={}
if os.path.exists(D+'g_hicons.png'):
    im=Image.open(D+'g_hicons.png').convert('RGB');W,H=im.size;cw,ch=W/3,H/2
    for i,n in enumerate(['ic_quest','ic_rank','ic_fund','ic_event','ic_menu','ic_stam']):
        c,r=i%3,i//3;out[n]=enc(fit(key(im.crop((int(c*cw+4),int(r*ch+4),int((c+1)*cw-4),int((r+1)*ch-4)))),220))
if os.path.exists(D+'g_frames.png'):
    im=Image.open(D+'g_frames.png').convert('RGB');W,H=im.size
    for n,m,x0,x1 in [('fr_med',220,0,432),('fr_pill',420,434,1094),('fr_panel',420,1096,W)]:
        out[n]=enc(fit(key(im.crop((x0,4,x1,H-4))),m),85)
if os.path.exists(D+'g_evb.png'):
    im=Image.open(D+'g_evb.png').convert('RGB');W,H=im.size;h=int(W/2.1);t=(H-h)//2
    out['ev_banner']=enc(im.crop((0,t,W,t+h)).resize((640,int(640*h/W)),Image.LANCZOS),78)
if os.path.exists(D+'g_fx.png'):
    im=Image.open(D+'g_fx.png').convert('RGB');W,H=im.size;cw,ch=W//2,H//2
    for i,n in enumerate(['fx_snow','fx_spark','fx_orb','fx_card']):
        c,r=i%2,i//2;cell=im.crop((c*cw+6,r*ch+6,(c+1)*cw-6,(r+1)*ch-6))
        g=cell.convert('L').point(lambda v:255 if v>24 else 0);bb=g.getbbox()
        if bb:cell=cell.crop(bb)
        out[n]=enc(fit(cell,160),80)
s=open(HTML,encoding='utf-8').read()
a=s.find('/*AIBG_START*/const AIBG=')+len('/*AIBG_START*/const AIBG=');e=s.find('/*AIBG_END*/')
d=json.loads(s[a:e].rstrip().rstrip(';'));d.update(out)
s=s[:a]+json.dumps(d,ensure_ascii=False,indent=0)+';'+s[e:]
open(HTML,'w',encoding='utf-8').write(s);print({k:len(v)//1024 for k,v in out.items()})
