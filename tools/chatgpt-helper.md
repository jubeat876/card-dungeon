# ChatGPT画像の取り込み手順（このゲーム用）

1. 内蔵ブラウザのChatGPTタブで、入力欄をクリック → プロンプトを入力 → Enter。
   - 透過が必要な素材は「背景は真っ緑（#00FF00）の単色」と指定する。
2. ChatGPTのページに注入したヘルパー（ページを再読み込みすると消える）:
   - `__big()` … ページ内の大きい画像（naturalWidth>500）を列挙
   - `__cdwait2(ms)` … 最新の大きい画像が6秒間変わらなくなるまで待つ。引数はミリ秒（40000など）。"done" か "wait" を返す
   - `#__cdbtn` ボタン … クリックすると、最新画像を `CDIMG:<tag>:<dataURL>` の形でクリップボードに書く（`window.__cdtag` がタグ）
   - 使い方: `window.__cdtag='TAG';document.getElementById('__cdbtn').textContent='CDCOPY';await __cdwait2(40000)` → ボタンをクリック
3. `venv/bin/python tools/grab.py` でクリップボードから sheets/TAG.png に保存。
4. Pillowで切り出し・緑抜き（g>150 かつ g-max(r,b)>70 を透明、残りの緑かぶりを抑える）→ WEBPのdata URLにして、
   card-dungeon.html の `/*AIBG_START*/const AIBG={...};/*AIBG_END*/` に key で追加（例: tools/sysimp.py）。
5. ゲーム側は `BGPIC[key]` で読む（起動時に bgReady() が読み込む）。
