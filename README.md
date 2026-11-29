# 転がし継ぐ(仮称)

トミカの新製品を、タカラトミー公式の発売情報で月ごと・番号ごとにたどれる名簿サイト。2020年1月からの全件と、No.1〜150の入れ替わりの記録つき。

公開予定URL: https://tomica.napoblog.com(まだ公開していない)

[EmDash](https://github.com/emdash-cms/emdash)(Astro製CMS)で作り、Cloudflare Workers + D1 + R2 で動かす。巻き継ぐ(reel-curation)を複製して作った。ほかの継ぐシリーズと違い、解説つきの厳選ページ(kits)はまだない。名簿が中心。企画と調査の記録は `企画書.md`。

## ページ

| ページ | パス |
|---|---|
| トップ(今月と来月の通常トミカ) | `/` |
| 月別の新製品 | `/monthly`, `/monthly/YYYY-MM` |
| 番号ごとの移り変わり | `/number`, `/number/1`〜`/number/150` |
| 区分別の名簿 | `/catalog`, `/catalog/:区分` |
| 区分ガイド | `/guide` |
| 特集 | `/posts`, `/posts/:slug` |
| 検索(名簿の商品名+特集) | `/search` |
| このサイトについて | `/pages/about` |

## 出典と、載せないもの(大事)

- **名簿**: タカラトミー公式「トミカ 新製品情報」の月別ページ `takaratomy.co.jp/products/tomica/new/YYMM.htm`。**2020年1月(2001.htm)から**ある。2019年以前は404(2026-11-29確認)
- **いまの車**: 公式「商品ラインナップ」`lineup/regular/`(No.1〜150、8ページ)
- 公式ページの `CarName`・`CarPrice`・`mark-irekae`(入れ替わる車、2022年12月分から)・`mark-action`(機能)・モールのリンクの商品コードを読む
- 価格は2020年1〜6月が税抜、それ以降は税込。名簿では税抜・税込を分けて持つ
- 発売日の変更(「2026年10月発売予定→2026年11月28日(土)発売予定」)は矢印の後ろを使う。延期で2つの月に載った商品は、モールの商品コード(なければ名前)で1件にまとめる
- 初回特別仕様は、公式に注記がある商品だけ載せる
- **載せない**: 2019年以前の発売月、絶版の日付(公式が出していない)、公式の商品画像
- 区分(通常・ロング・プレミアム・ドリーム・キャラクター・ワールド・販売店・そのほか)は、公式の見出しから `data/catalog/roster.mjs` の `groupOf()` で決める

## データの更新

```bash
node scripts/catalog/fetch-official.mjs   # 公式ページを取り直す(直近と先の月+ラインナップ。--all で全部)
node scripts/build-catalog.mjs            # public/catalog-data/ を作り直す
node scripts/build-seed.mjs               # 特集・固定ページを変えたとき
```

名簿は静的ファイル(`public/catalog-data/`)なので、デプロイすれば反映される。特集と固定ページを公開中のサイトに反映するのは `node scripts/sync-remote.mjs --url https://tomica.napoblog.com`(先に `npx emdash login`)。

特集の本文は `data/features.mjs`。数字は名簿から計算して入れる。

## 開発

```bash
npx astro dev --port 4410
```

初回はデータベースが空なので、`http://localhost:4410/_emdash/api/setup/dev-bypass?redirect=/` を開くと seed(特集・固定ページ・メニュー)が入る。

`node_modules` は `game-curation\node_modules` へのジャンクション。

## 公開の前にやること

- (済 2026-11-29)D1「tomica-curation」・KV「tomica-curation-session」・R2「tomica-curation-media」を作成し、`wrangler.jsonc` に記入。`EMDASH_ENCRYPTION_KEY` は wrangler secret に登録済み(控えは .dev.vars、git に入れない)。`wrangler deploy --dry-run` で確認済み
- (済 2026-11-29)`npm run deploy` で公開。管理者作成済み、trigram検索を posts・pages で有効化、Search Console に URLプレフィックスで登録(自動確認)、sitemap.xml 成功・sitemap-catalog.xml(247件)送信済み
- (済 2026-11-29)GitHub henry12-masa/tomica の main への push で Cloudflare Workers Builds が自動デプロイ(ビルド `npm run build`、デプロイ `npx wrangler deploy`、プレビューのビルドは無効)。火・金の curation-sites-update に追加済み
- Amazonの専用トラッキングID(`src/lib/amazon.ts`)、AdSenseの専用ユニット(`src/lib/ads.ts`)を差し替える
- サイト名が決まったら「転がし継ぐ」を置き換える(`grep -r 転がし継ぐ`)

当サイトはファンによる非公式のサイトで、株式会社タカラトミーとは関係ありません。「トミカ」は株式会社タカラトミーの登録商標です。
