# 2026-12-09 合成 button gets the ChatGPT anvil icon
import sys
HTML=sys.argv[1];s=open(HTML,encoding='utf-8').read()
def rep(a,b,n=1):
    global s;c=s.count(a);assert c==n,(c,a[:80]);s=s.replace(a,b)
rep('<button class="m-go t-fuse">合成</button>','<button class="m-go t-fuse">${this.img(\'ic_fuse\')?`<img src="${this.img(\'ic_fuse\')}">`:\'\'}合成</button>')
rep("#meta .t-fuse{padding:10px 44px!important;font-size:18px!important}","#meta .t-fuse{display:flex!important;align-items:center;padding:8px 40px 8px 26px!important;font-size:18px!important}.t-fuse img{height:34px;margin:-8px 6px -8px 0;filter:drop-shadow(0 1px 2px #000)}")
open(HTML,'w',encoding='utf-8').write(s);print('ok')
