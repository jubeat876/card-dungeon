/* sw.js ― スマホのアプリ（ホーム画面に入れたとき）用。2026-12-13 オーナー「携帯で開く・ダウンロードできるように・更新したら自動でこっちも更新」
   いつも「新しいほう」を先にとりに行く（GitHub に上げたら、次に開いたときに新しい版になる）。
   電波がないときだけ、前にとっておいたものを使う。 */
const CACHE='cd-app-v1';
self.addEventListener('install',e=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k!==CACHE)await caches.delete(k);await self.clients.claim()})()));
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;
  const u=new URL(r.url);if(u.origin!==location.origin)return;
  e.respondWith(fetch(r).then(res=>{
    if(res.status===200&&res.type==='basic'){const cp=res.clone();caches.open(CACHE).then(c=>c.put(r,cp)).catch(()=>{})}
    return res
  }).catch(async()=>(await caches.match(r))||(await caches.match(r,{ignoreSearch:true}))||Response.error()))
});
