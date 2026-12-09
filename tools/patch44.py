# 2026-12-09 育成: taller character area; bigger slots
import sys
HTML=sys.argv[1];s=open(HTML,encoding='utf-8').read()
def rep(a,b,n=1):
    global s;c=s.count(a);assert c==n,(c,a[:80]);s=s.replace(a,b)
rep(".t-body{display:flex;width:100%;max-width:520px;height:min(400px,calc(100% - 230px));min-height:300px;margin-top:6px}",
    ".t-body{display:flex;width:100%;max-width:520px;height:min(480px,calc(100% - 205px));min-height:300px;margin-top:4px}")
rep("width:64px;height:64px;margin:0 auto 14px;","width:68px;height:68px;margin:0 auto 14px;")
open(HTML,'w',encoding='utf-8').write(s);print('ok')
