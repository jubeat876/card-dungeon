# Green-keyed ChatGPT 4x4 icon sheet -> 16 keys (row-major) as 256px WEBP in AIBG (2026-12-09)
# usage: eqimp.py sheet.png key1,key2,...,key16 card-dungeon.html [--dry]
import sys,io,base64,json
from PIL import Image
sheet,keys,HTML=sys.argv[1],sys.argv[2].split(','),sys.argv[3];dry='--dry' in sys.argv;N=int(([a[7:] for a in sys.argv if a.startswith('--grid=')] or ['4'])[0])
im=Image.open(sheet).convert('RGBA');W,H=im.size;px=im.load()
for y in range(H):
    for x in range(W):
        r,g,b,a=px[x,y];d=g-max(r,b)
        if d>60:px[x,y]=(r,g,b,0)
        elif d>20:px[x,y]=(r,min(g,max(r,b)),b,int(255*(60-d)/40))
A=im.getchannel('A').point(lambda v:255 if v>60 else 0);ap=A.load()
def cuts(n,proj):
    out=[]
    for k in range(1,N):
        c=n*k//N;lo,hi=c-n//(2*N),c+n//(2*N)
        best=min(range(lo,hi),key=lambda i:(sum(proj[max(lo,i-6):i+7]),abs(i-c)))
        out.append(best)
    return [0]+out+[n]
col=[sum(1 for y in range(0,H,2) if ap[x,y]) for x in range(W)]
row=[sum(1 for x in range(0,W,2) if ap[x,y]) for y in range(H)]
xs,ys=cuts(W,col),cuts(H,row);print('cuts',xs,ys)
out={};prev=Image.new('RGBA',(N*128,N*128),(40,30,60,255))
for j in range(N):
    for i in range(N):
        key=keys[j*N+i];c=im.crop((xs[i],ys[j],xs[i+1],ys[j+1]));bb=c.getchannel('A').point(lambda v:255 if v>60 else 0).getbbox()
        c=c.crop(bb);s=int(max(c.size)*1.06);sq=Image.new('RGBA',(s,s));sq.paste(c,((s-c.width)//2,(s-c.height)//2));sq=sq.resize((256,256),Image.LANCZOS)
        prev.alpha_composite(sq.resize((128,128)),(i*128,j*128))
        b=io.BytesIO();sq.save(b,'WEBP',quality=88,method=6);out[key]='data:image/webp;base64,'+base64.b64encode(b.getvalue()).decode()
prev.save(sheet.replace('.png','_prev.png'));print('preview saved', sum(len(v) for v in out.values()))
if dry:sys.exit()
s=open(HTML,encoding='utf-8').read();tag='/*AIBG_START*/const AIBG={';a=s.index(tag)+len(tag);end=s.index('/*AIBG_END*/',a);body=s[a:end]
for k in out:
    if '"'+k+'":' in body:raise SystemExit('exists '+k)
s=s[:a]+''.join(json.dumps(k)+':'+json.dumps(v)+',' for k,v in out.items())+s[a:]
open(HTML,'w',encoding='utf-8').write(s);print('inserted',len(out))
