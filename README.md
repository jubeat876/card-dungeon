# 五界の札使い

トランプ・麻雀・タロット・カラーズ・花札、五つの世界の札で戦うカードダンジョンRPG。ブラウザだけで動きます。

## 遊び方
- `card-dungeon.html` をブラウザで開く（スマホ縦画面向け）
- GitHub Pages: https://jubeat876.github.io/card-dungeon/

## おもな機能
- 全15階層のダンジョン、5人のキャラ（エース以外は解放式）
- ホーム：1画面1キャラのスワイプ選択
- 育成：武器・頭・体・手袋・靴・指輪・加護（ペット）・デッキの8枠に装備。強化（+10まで）と合成
- ガチャ：装備を召喚（N/R/SR/SSR、10連はSR以上1つ確定）
- ダンジョンで装備がドロップ

## ファイル
| ファイル | 内容 |
|---|---|
| card-dungeon.html | ゲーム本体（コード） |
| data/*.js | 画像データ（GitHubの1ファイル上限に合わせて分割） |
| fx/ | 戦闘エフェクトとカットイン（コードで描く光・粒子・斬撃）。`game-fx.js` がゲームとのつなぎ、ほかはエフェクト集そのまま |
| card-dungeon-ドット版.html | ドット絵時代の旧版 |
| index.html | 本体へ飛ぶ入口（GitHub Pages用） |
| tools/ | 画像取り込み・パッチ用の補助スクリプトとメモ |
| docs/設計メモ_五界の札使い.md | ゲームの仕様・セーブ・保留中のことのまとめ |
| ios/ | iOSアプリの殻（Xcode、WKWebView＋StoreKit）。`sync.sh` でゲームを取り込む |
| android/ | Androidアプリの殻（Kotlin WebView＋Play Billing）。`sync.sh` でゲームを assets に取り込む |
| title-candidates.html, title-candidates/ | タイトル画面の候補案 |

## メモ
- ゲーム内の絵はすべて ChatGPT で生成（キャラ・敵・背景）。コードで描くのは攻撃エフェクトの光・粒子・斬撃だけで、カットインの立ち絵もゲームの絵（ChatGPT）を使う
- エフェクトはメニューの「エフェクト：ON/OFF」で切り替え（`k52_fx`）
- セーブデータはブラウザの localStorage（`k52_*`）に保存
