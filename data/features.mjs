// 特集記事と「このサイトについて」。
// 本文の書き方: "## 見出し" は h2、"> " は引用、それ以外は段落。
//   [[post:slug]]          特集へのリンク(題名が入る)
//   [[/path|表示する文字]]  サイト内のページへのリンク(/monthly/2026-11、/number/85 など)
// 数字は名簿(data/catalog/roster.mjs)から計算して入れる。名簿で確かめられないことは書かない。
import { loadRoster, loadLineup } from "./catalog/roster.mjs";

let keyCounter = 0;
const postLinks = [];
const key = () => `k${(keyCounter++).toString(36)}`;

function block(style, text) {
	const children = [];
	const markDefs = [];
	const re = /\[\[(?:post:([a-z0-9-]+)|(\/[^|\]]+)\|([^\]]+))\]\]/g;
	let last = 0;
	let m;
	while ((m = re.exec(text))) {
		if (m.index > last) children.push({ _type: "span", _key: key(), text: text.slice(last, m.index), marks: [] });
		const linkKey = key();
		if (m[1]) {
			markDefs.push({ _type: "link", _key: linkKey, href: `/posts/${m[1]}` });
			const span = { _type: "span", _key: key(), text: "", marks: [linkKey] };
			postLinks.push({ span, slug: m[1] });
			children.push(span);
		} else {
			markDefs.push({ _type: "link", _key: linkKey, href: m[2] });
			children.push({ _type: "span", _key: key(), text: m[3], marks: [linkKey] });
		}
		last = m.index + m[0].length;
	}
	if (last < text.length) children.push({ _type: "span", _key: key(), text: text.slice(last), marks: [] });
	return { _type: "block", _key: key(), style, markDefs, children };
}

function doc(source) {
	const content = source
		.trim()
		.split(/\n\s*\n/)
		.map((para) => para.trim())
		.map((para) => {
			if (para.startsWith("## ")) return block("h2", para.slice(3));
			if (para.startsWith("> ")) return block("blockquote", para.slice(2));
			return block("normal", para.replace(/\n/g, ""));
		});
	return { content };
}

const feature = (slug, title, excerpt, category, tags, source) => ({ slug, title, excerpt, category, tags, ...doc(source) });

// ---- 名簿から数字を出す
const rows = loadRoster();
const lineup = loadLineup();
const numbered = rows.filter((r) => r.g === "regular" || r.g === "long");
const first = rows[0]?.ym ?? "";
const last = rows.at(-1)?.ym ?? "";
const ymJa = (ym) => `${ym.slice(0, 4)}年${Number(ym.slice(5, 7))}月`;
const withRep = numbered.filter((r) => r.replaces);
const firstRep = withRep[0]?.ym ?? "";
const fullYears = [2021, 2022, 2023, 2024, 2025].map((y) => [y, numbered.filter((r) => r.ym.startsWith(`${y}-`)).length]);
const sample = withRep.filter((r) => r.ym.startsWith("2025-06"));
const reused = [...new Set(numbered.map((r) => r.no))].map((no) => [no, numbered.filter((r) => r.no === no).length]).sort((a, b) => b[1] - a[1]);
const top = reused.filter(([, n]) => n === reused[0][1]).map(([no]) => no);
const untouched = lineup.filter((l) => !numbered.some((r) => r.no === l.no)).length;

export const features = [
	feature("number-system", "トミカの番号と入れ替わり:公式の新製品情報で読む",
		"トミカはNo.1〜150の番号が決まっていて、新しい車が出ると同じ番号の車と入れ替わります。公式の新製品情報から、そのしくみを数字で確かめました。",
		"guide", ["beginner", "number"], `
トミカの通常品には番号がついています。タカラトミー公式の商品ラインナップでは、No.1〜120が通常のトミカ、No.121〜150が「ロングタイプ」として、別々のページにまとめられています。番号の数は決まっているので、新しい車が出ると、同じ番号のそれまでの車と入れ替わります。

## 毎月、何台くらい入れ替わるのか

当サイトの名簿は、公式の「新製品情報」の月別ページ(${ymJa(first)}〜${ymJa(last)})から作っています。その中で、番号つきの通常のトミカとロングトミカの新車は${numbered.length}台でした。年ごとに数えると、${fullYears.map(([y, n]) => `${y}年は${n}台`).join("、")}です。

月ごとの一覧は[[/monthly|月別の新製品]]で見られます。

## 公式に「入れ替わる車」が書かれている

公式の月別ページには、${ymJa(firstRep)}分から、新しい車ごとに「入れ替わる車」が書かれています。たとえば2025年6月は、${sample.map((r) => `${r.n}が${r.replaces}と入れ替わり`).join("、")}です。

この記録は、番号ごとのページ([[/number|番号ごとの移り変わり]])で、新しい順に並べています。

## 同じ番号に何台も

${ymJa(first)}からの間に、いちばん多く新車が出た番号は${top.map((no) => `No.${no}`).join("・")}で、それぞれ${reused[0][1]}台でした。反対に、いまの公式ラインナップ150台のうち${untouched}台は、${ymJa(first)}以降に新車が出ていない番号です。その番号の車は、公式の月別ページができる前に発売されたものです。

## このサイトで載せていないこと

公式は、通常のトミカの絶版(生産終了)の日付を出していません。そのため当サイトでは「前の車がいつ絶版になったか」は書かず、「その番号に新しい車が入った月」だけを載せています。また、2019年以前の発売は、公式の月別ページがないため名簿に入っていません。
`),
];

// 特集リンクの題名を入れる
const titleOf = new Map(features.map((f) => [f.slug, f.title]));
for (const { span, slug } of postLinks) {
	if (!titleOf.has(slug)) throw new Error(`存在しない特集: ${slug}`);
	span.text = `「${titleOf.get(slug)}」`;
}

export const aboutPage = (() => {
	const { content } = doc(`
「転がし継ぐ」は、トミカの新製品を、タカラトミー公式の発売情報で月ごと・番号ごとにたどれる名簿サイトです。

## 名簿の出典

名簿は、タカラトミー公式サイトの「トミカ 新製品情報」の月別ページ(takaratomy.co.jp/products/tomica/new/)に載っている商品から作っています。公式の月別ページは${ymJa(first)}分からあるので、名簿も${ymJa(first)}からです。いまの車は、公式の「商品ラインナップ」(No.1〜150)によります。

発売月・発売日・価格(メーカー希望小売価格)・機能・入れ替わる車・初回特別仕様の注記は、どれも公式ページに書かれている内容です。発売日の変更があった商品は、変更後の月に入れています。区分(通常・ロング・プレミアムなど)は、公式ページの見出しをもとに当サイトでまとめたものです。

{updated}時点の情報です。

## 載せていないもの

2019年以前に発売された商品の発売月と、絶版の日付は載せていません。公式で確かめられないためです。商品の写真も載せていません。

## 情報について

誤りに気づいたら、ぜひ教えてください。当サイトはファンによる非公式のサイトで、株式会社タカラトミーとは関係ありません。「トミカ」は株式会社タカラトミーの登録商標です。
`.replace("{updated}", new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10)));
	return { id: "about", slug: "about", status: "published", data: { title: "このサイトについて", content } };
})();
