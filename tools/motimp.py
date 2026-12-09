# world bg (from title candidate 1) + idle loop frames for the intro page (2026-12-09)
import json,base64,io,sys,os
from PIL import Image
D='/private/tmp/claude-501/s/503585373702/scratchpad/sheets/';HTML=sys.argv[1]
def enc(im,q=82):
    b=io.BytesIO();im.save(b,'WEBP',quality=q,method=6);return 'data:image/webp;base64,'+base64.b64encode(b.getvalue()).decode()
def key(im):
    im=im.convert('RGBA');px=[]
    for r,g,b,a in im.getdata():
        mx=max(r,b)
        if g>140 and g-mx>60:px.append((0,0,0,0))
        elif g>mx:px.append((r,mx,b,a))
        else:px.append((r,g,b,a))
    o=Image.new('RGBA',im.size);o.putdata(px);return o
out={}
for src,k in [('g_wt2','w_trump'),('g_wm2','w_mahjong'),('g_wta2','w_tarot'),('g_wh2','w_hana'),('g_wc2','w_colors')]:
    if os.path.exists(D+src+'.png') and (len(sys.argv)<3 or k in sys.argv[2:]):
        out[k]=enc(Image.open(D+src+'.png').convert('RGB').resize((1440,960),Image.LANCZOS),80)
if os.path.exists(D+'g_loop_trump.png') and len(sys.argv)<3:
    im=Image.open(D+'g_loop_trump.png').convert('RGB');W,H=im.size;C,R=4,2;cw,ch=W//C,H//R
    cells=[key(im.crop((c*cw+3,r*ch+3,(c+1)*cw-3,(r+1)*ch-3))) for r in range(R) for c in range(C)]
    # drop specks: keep alpha>0 only
    info=[]
    for c in cells:
        a=c.split()[3];bb=a.getbbox();x0,y0,x1,y1=bb
        h=y1-y0;band=a.crop((x0,y1-max(4,h//10),x1,y1));fb=band.getbbox()
        fx=x0+((fb[0]+fb[2])/2 if fb else (x1-x0)/2)
        info.append((bb,fx,y1))
    mx=sorted(i[1] for i in info)[len(info)//2];my=sorted(i[2] for i in info)[len(info)//2]
    shifted=[]
    for c,(bb,fx,y1) in zip(cells,info):
        n=Image.new('RGBA',(cw+200,ch+200));n.alpha_composite(c,(int(100+mx-fx),int(100+my-y1)));shifted.append(n)
    U=None
    for n in shifted:
        b=n.split()[3].getbbox();U=b if U is None else (min(U[0],b[0]),min(U[1],b[1]),max(U[2],b[2]),max(U[3],b[3]))
    print('cells',[i[0] for i in info],'union',U)
    for i,n in enumerate(shifted):
        f=n.crop(U);
        if f.height>520:f=f.resize((round(f.width*520/f.height),520),Image.LANCZOS)
        out[f'mo_trump_l{i}']=enc(f,84)
s=open(HTML,encoding='utf-8').read()
a=s.find('/*AIBG_START*/const AIBG=')+len('/*AIBG_START*/const AIBG=');e=s.find('/*AIBG_END*/')
d=json.loads(s[a:e].rstrip().rstrip(';'));d.update(out)
s=s[:a]+json.dumps(d,ensure_ascii=False,indent=0)+';'+s[e:]
open(HTML,'w',encoding='utf-8').write(s);print({k:len(v)//1024 for k,v in out.items()})
