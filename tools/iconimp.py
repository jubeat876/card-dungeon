# Green-keyed ChatGPT sheet (left=coin, right=buff) -> it_coin / it_buff in AIBG (2026-12-09)
import sys,io,base64,json,re
from PIL import Image
sheet,HTML=sys.argv[1],sys.argv[2]
im=Image.open(sheet).convert('RGBA');W,H=im.size;px=im.load()
for y in range(H):
    for x in range(W):
        r,g,b,a=px[x,y]
        d=g-max(r,b)
        if d>60:px[x,y]=(r,g,b,0)
        elif d>20:  # soft edge + despill
            px[x,y]=(r,min(g,max(r,b)),b,int(255*(60-d)/40))
out={}
for key,box in (('it_coin',(0,0,W//2,H)),('it_buff',(W//2,0,W,H))):
    c=im.crop(box);bb=c.getchannel('A').point(lambda v:255 if v>40 else 0).getbbox();c=c.crop(bb)
    s=max(c.size);sq=Image.new('RGBA',(s,s));sq.paste(c,((s-c.width)//2,(s-c.height)//2));sq=sq.resize((256,256),Image.LANCZOS)
    sq.save('/private/tmp/claude-501/s/503585373702/scratchpad/icons/'+key+'.png')
    b=io.BytesIO();sq.save(b,'WEBP',quality=90,method=6);out[key]='data:image/webp;base64,'+base64.b64encode(b.getvalue()).decode()
    print(key,bb,len(out[key]))
s=open(HTML,encoding='utf-8').read()
a=s.index('/*AIBG_START*/const AIBG={')+len('/*AIBG_START*/const AIBG={')
for k in out:
    assert '"'+k+'":' not in s[a:a+60000000].split('/*AIBG_END*/')[0], 'exists '+k
ins=''.join(json.dumps(k)+':'+json.dumps(v)+',' for k,v in out.items())
s=s[:a]+ins+s[a:]
open(HTML,'w',encoding='utf-8').write(s);print('inserted')
