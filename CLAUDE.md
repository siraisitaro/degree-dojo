# ディグリー道場

**ゴール: 曲を聴くと、コード進行の数字が浮かぶ。** 機能の要不要はこれで決める。

コードを数字（1, 2m, 3m, 4, 5, 6m, 7dim）で聴き取る音感トレーニングPWA。使うのは作者本人、端末は Android。

## 決めたこと
- **ローマ数字は使わない。** 文章中の 5 の 7th は「5(7)」と書く（57 と読み違えるため）。
- **マイナー曲も平行長調で数え、6m を中心にする**（小室進行 = 6m 4 5 1）。
- **クイズの音はすべて Web Audio で合成する。** 自動解析の結果は間違いを含むので、正解としては使わない。
- **YouTube の音声は取得・分離しない。** 利用規約と API ポリシーの制限のため。
- **1問あたりの待ち時間とタップを減らす。** 同じキーが続くときは基準を1のコードだけに縮め、正解したら自動で次へ進む。
- **卒業の基準は、20回答以上で正答率8割。** おまかせはこれで次のレベルを決める（`lib/stats.ts`）。
- **道のり（`PATH`）は、コードを増やす前に、少ないコードのまま流しまで一度通す。**
- **1探しは、1が理屈でも一つに決まる進行だけ出す**（6m始まり・終わりは除く）。
- データは localStorage（`degreeDojo_v1`）だけ。サーバーなし。

## 段階
1. 単音・コード・進行・1探し・流し、学ぶ、成績 ← いまここ
2. 曲ノート: YouTube の公式プレーヤーで再生しながら 1〜7 をタップして進行を記録し、クイズにも出す
3. 自動解析（実験）: 手持ちの音源かマイクから候補を出し、自分で直す

2 に進む目安は、流し Lv.1 の卒業。

## 構成
- `lib/theory.ts` 音名・コード・ボイシング / `lib/quiz.ts` レベル・出題・定番進行 / `lib/stats.ts` 集計
- `lib/audio.ts` フレーズ作成と発音 / `lib/storage.ts` 保存
- `components/Session.tsx` 単音・コード・進行・流し / `components/KeySession.tsx` 1探し / `app/make/page.tsx` 進行をつくる（1手前と聴き比べる） / `components/Stairs.tsx` 階段鍵盤（段差＝半音の数）
- `scripts/build-sw.mjs` ビルド後に全ファイル先読みの Service Worker を生成

## コマンド
```bash
npm run dev
npm test
NEXT_PUBLIC_BASE_PATH=/degree-dojo npm run build   # Pages と同じ条件
npm run e2e        # 上のビルド後。要 playwright。鳴った周波数から答えを割り出して画面と照合する
```

main への push で GitHub Actions が `gh-pages` ブランチへ配信する。

## Android アプリ（`android/`）
公開サイトを全画面で開くだけの TWA。画面や機能を直しても APK の作り直しは不要。

- 全画面になる条件: `https://siraisitaro.github.io/.well-known/assetlinks.json`（`siraisitaro.github.io` リポジトリ）に、署名鍵の SHA-256 が載っていること。載っていなければ上にアドレスバーが出る
- 署名鍵はこのリポジトリに入れない（公開のため）。鍵は作者が保管。失くしたら新しい鍵で作り直し、assetlinks.json の指紋を差し替えて入れ直す。成績はブラウザ側にあるので消えない

```bash
cd android
ANDROID_HOME=... KEYSTORE_FILE=/path/degree-dojo.jks KEYSTORE_PASSWORD=... gradle :app:assembleRelease
```
