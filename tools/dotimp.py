# ChatGPT pixel monsters (16 frames: idle4/attack8/death4) + pixel battle bgs (4-frame loops) -> DOTPX block (2026-12-09)
import glob,re,os,io,base64,json,sys
from PIL import Image
S='/private/tmp/claude-501/s/503585373702/scratchpad/';HTML=sys.argv[1]
jp=open(S+'jpnames.txt').read().split()
def enc(im):
    b=io.BytesIO();im.save(b,'WEBP',lossless=True,quality=100,method=6);return 'data:image/webp;base64,'+base64.b64encode(b.getvalue()).decode()
m={}
for f in glob.glob(S+'px/**/*16frame-sheet.png',recursive=True):
    n=int(re.match(r'(\d+)-',os.path.basename(os.path.dirname(f))).group(1))
    im=Image.open(f).convert('RGBA');assert im.size==(512,512)
    m[jp[n-1]]=enc(im)
BGMAP=[('gear-factory','bg_mecha'),('volcanic','bg_dragon'),('temple-ruins','bg_chimera'),('moonlit','bg_beast'),('mushroom','bg_slime'),('quarry','bg_golem'),('graveyard','bg_undead'),('demon-castle','bg_demon'),('jungle','bg_insect'),('spirit-lake','bg_spirit'),('fallen-angel','bg_sin'),('heavenly','bg_god'),('circus','bg_joker'),('throne','bg_king'),('labyrinth-corridor','bg_walk'),('card-ruins-menu','bg_menu')]
b={}
for f in glob.glob(S+'px/**/*sheet-horizontal.png',recursive=True):
    for kw,k in BGMAP:
        if kw in os.path.basename(f):b[k]=enc(Image.open(f).convert('RGBA'))
print(len(m),'monsters',len(b),'bgs',sorted(set(k for _,k in BGMAP)-set(b)))
blk='/*DOTPX_START*/const DOTPX='+json.dumps({'m':m,'b':b},ensure_ascii=False)+';/*DOTPX_END*/'
s=open(HTML,encoding='utf-8').read()
if '/*DOTPX_START*/' in s:
    a=s.find('/*DOTPX_START*/');e=s.find('/*DOTPX_END*/')+len('/*DOTPX_END*/');s=s[:a]+blk+s[e:]
else:
    i=s.find('/*AIIMG_END*/')+len('/*AIIMG_END*/');s=s[:i]+'\n'+blk+s[i:]
open(HTML,'w',encoding='utf-8').write(s);print('size',len(s)>>20,'MB')
