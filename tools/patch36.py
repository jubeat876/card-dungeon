# The other 4 characters can be bought for ¥1,100 each (test purchase, like the other paid items) (2026-12-09)
import sys
HTML=sys.argv[1];s=open(HTML,encoding='utf-8').read()
def rep(a,b,n=1):
    global s;c=s.count(a);assert c==n,(c,a[:80]);s=s.replace(a,b)
# lock = not trump and not bought
rep("locked(k){return k!=='trump'},",
    "locked(k){return k!=='trump'&&LS.get('k52_ch_'+k)!=='1'},CH_YEN:1100,chItem(k){const C=CHARS[k];return{id:'ch_'+k,n:C.n+'（'+C.t+'）',ic:C.img,yen:this.CH_YEN,own:()=>!this.locked(k),buy:()=>LS.set('k52_ch_'+k,'1')}},")
# tapping a chained character: rattle, then open the purchase popup
rep("if(this.locked(d.dataset.k)){d.classList.remove('rattle');void d.offsetWidth;d.classList.add('rattle');return}",
    "if(this.locked(d.dataset.k)){d.classList.remove('rattle');void d.offsetWidth;d.classList.add('rattle');const it=this.chItem(d.dataset.k);setTimeout(()=>this.confirm(it),420);return}")
# also listed at the top of the 購入 tab
rep("PAY:[","PAY:[\n    ...['mahjong','tarot','colors','hana'].map(k=>({get id(){return 'ch_'+k},get n(){return META.chItem(k).n},get ic(){return CHARS[k].img},yen:1100,own:()=>!META.locked(k),buy:()=>LS.set('k52_ch_'+k,'1')})),")
open(HTML,'w',encoding='utf-8').write(s);print('ok')
