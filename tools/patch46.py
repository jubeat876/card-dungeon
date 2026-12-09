# 2026-12-09 gacha banner taller on phones
import sys
HTML=sys.argv[1];s=open(HTML,encoding='utf-8').read()
def rep(a,b,n=1):
    global s;c=s.count(a);assert c==n,(c,a[:80]);s=s.replace(a,b)
rep(".g-ban img{display:block;width:100%;height:min(420px,calc(100vh - 380px));min-height:220px;object-fit:cover}",".g-ban img{display:block;width:100%;height:min(520px,calc(100vh - 330px));min-height:220px;object-fit:cover;object-position:center 35%}")
rep(".g-rate{display:flex;gap:12px;margin:8px 0 6px;font-size:12px;",".g-rate{display:flex;gap:12px;margin:8px 0 6px;font-size:14px;")
open(HTML,'w',encoding='utf-8').write(s);print('ok')
