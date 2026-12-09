# ChatGPT picture -> one AIBG key as WEBP (no keying). usage: bannerimp.py img.png key maxW card-dungeon.html
import sys,io,base64,json
from PIL import Image
src,key,mw,HTML=sys.argv[1],sys.argv[2],int(sys.argv[3]),sys.argv[4]
im=Image.open(src).convert('RGB')
if im.width>mw:im=im.resize((mw,round(im.height*mw/im.width)),Image.LANCZOS)
b=io.BytesIO();im.save(b,'WEBP',quality=84,method=6);v='data:image/webp;base64,'+base64.b64encode(b.getvalue()).decode()
s=open(HTML,encoding='utf-8').read();tag='/*AIBG_START*/const AIBG={';a=s.index(tag)+len(tag);end=s.index('/*AIBG_END*/',a)
if '"'+key+'":' in s[a:end]:raise SystemExit('exists '+key)
s=s[:a]+json.dumps(key)+':'+json.dumps(v)+','+s[a:];open(HTML,'w',encoding='utf-8').write(s);print('inserted',key,im.size,len(v))
