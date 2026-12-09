# 2026-12-09 Android app: the same IAP object also talks to Google Play Billing (window.AndroidIAP from android/MainActivity.kt)
import sys
HTML=sys.argv[1];s=open(HTML,encoding='utf-8').read()
def rep(a,b,n=1):
    global s;c=s.count(a);assert c==n,(c,a[:80]);s=s.replace(a,b)
rep("const IAP={on:!!(window.webkit&&window.webkit.messageHandlers&&window.webkit.messageHandlers.iap),cb:{},",
    "const IAP={on:!!((window.webkit&&window.webkit.messageHandlers&&window.webkit.messageHandlers.iap)||window.AndroidIAP),cb:{},")
rep("buy(pid){return new Promise(r=>{this.cb[pid]=r;try{window.webkit.messageHandlers.iap.postMessage({buy:pid})}catch(e){r(false)}})},",
    "buy(pid){return new Promise(r=>{this.cb[pid]=r;try{if(window.AndroidIAP)AndroidIAP.buy(pid);else window.webkit.messageHandlers.iap.postMessage({buy:pid})}catch(e){delete this.cb[pid];r(false)}})},")
rep("ask(){if(this.on)try{window.webkit.messageHandlers.iap.postMessage({owned:1})}catch(e){}}};",
    "ask(){if(this.on)try{if(window.AndroidIAP)AndroidIAP.owned();else window.webkit.messageHandlers.iap.postMessage({owned:1})}catch(e){}}};")
open(HTML,'w',encoding='utf-8').write(s);print('ok')
