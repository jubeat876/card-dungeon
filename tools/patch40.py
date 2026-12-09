# 2026-12-09 iPhone app: real Apple in-app purchase for the 4 characters when running inside the iOS shell (ios/)
import sys
HTML=sys.argv[1];s=open(HTML,encoding='utf-8').read()
def rep(a,b,n=1):
    global s;c=s.count(a);assert c==n,(c,a[:80]);s=s.replace(a,b)
PID="'jp.gokai.fudatsukai.ch_'+k"
# bridge object (native calls IAP.done / IAP.owned)
rep("const ART={","""const IAP={on:!!(window.webkit&&window.webkit.messageHandlers&&window.webkit.messageHandlers.iap),cb:{},
  buy(pid){return new Promise(r=>{this.cb[pid]=r;try{window.webkit.messageHandlers.iap.postMessage({buy:pid})}catch(e){r(false)}})},
  done(pid,ok){const r=this.cb[pid];delete this.cb[pid];if(r)r(!!ok)},
  owned(ids){let n=0;(ids||[]).forEach(id=>{const m=/\\.ch_(\\w+)$/.exec(id);if(m&&LS.get('k52_ch_'+m[1])!=='1'){LS.set('k52_ch_'+m[1],'1');n++}});if(n)try{if(META.tab)META.go(META.tab)}catch(e){}},
  ask(){if(this.on)try{window.webkit.messageHandlers.iap.postMessage({owned:1})}catch(e){}}};
const ART={""")
# product ids on the character items
rep("chItem(k){const C=CHARS[k];return{id:'ch_'+k,","chItem(k){const C=CHARS[k];return{id:'ch_'+k,pid:"+PID+",")
rep("get ic(){return CHARS[k].img},yen:1100,","get ic(){return CHARS[k].img},pid:"+PID+",yen:1100,")
# purchase button: go through Apple first when in the app
rep("d.querySelector('.m-buy').onclick=()=>{if(short)return;",
    "d.querySelector('.m-buy').onclick=async()=>{if(short)return;if(IAP.on&&it.pid){const bt=d.querySelector('.m-buy');if(bt.disabled)return;bt.disabled=true;bt.textContent='購入中…';const ok=await IAP.buy(it.pid);if(!ok){bt.disabled=false;bt.textContent='購入する';return}}")
rep("${it.yen!=null?'<div class=\"m-note\">テスト中：実際の支払いはありません</div>':''}",
    "${it.yen!=null&&!(IAP.on&&it.pid)?'<div class=\"m-note\">テスト中：実際の支払いはありません</div>':''}")
# in the app, yen items without an Apple product are not sold yet; ask Apple what is already owned
rep("META.css();META.title()});","META.css();META.title();if(IAP.on){META.PAY.forEach(x=>{if(x.yen!=null&&!x.pid)x.soon=true});IAP.ask()}});")
open(HTML,'w',encoding='utf-8').write(s);print('ok')
