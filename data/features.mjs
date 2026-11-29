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

const TODAY = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const NOW_YM = TODAY.slice(0, 7);
const TODAY_JA = `${TODAY.slice(0, 4)}年${Number(TODAY.slice(5, 7))}月${Number(TODAY.slice(8, 10))}日`;
const yen = (n) => `${n.toLocaleString("ja-JP")}円`;
const priceJa = (r) => `${yen(r.price)}(税${r.tax})`;
const monthLink = (ym, label = ymJa(ym)) => `[[/monthly/${ym}|${label}]]`;
const numLink = (no) => `[[/number/${no}|No.${no}]]`;

/** 発売順に見て、価格が変わった最初の行を返す */
function priceSteps(list) {
	const out = [];
	for (const r of list) {
		if (r.price == null) continue;
		const prev = out.at(-1);
		if (!prev || prev.price !== r.price || prev.tax !== r.tax) out.push(r);
	}
	return out;
}
const regular = rows.filter((r) => r.g === "regular");
const longs = rows.filter((r) => r.g === "long");
const regSteps = priceSteps(regular);
const longSteps = priceSteps(longs);
const perMonth = {};
for (const r of regular) perMonth[r.ym] = (perMonth[r.ym] ?? 0) + 1;
const monthsTwo = Object.values(perMonth).filter((n) => n === 2).length;
const monthsAll = Object.keys(perMonth).length;

/** その年の通常・ロングの新車を、月ごとの段落にする */
function yearParagraphs(year) {
	const list = numbered.filter((r) => r.ym.startsWith(`${year}-`));
	const byMonth = new Map();
	for (const r of list) {
		if (!byMonth.has(r.ym)) byMonth.set(r.ym, []);
		byMonth.get(r.ym).push(r);
	}
	return [...byMonth].map(([ym, rs]) => {
		const items = rs.map((r) => {
			const name = r.n.replace(/^No\.\d+\s*/, "");
			const extra = [r.day ? `${Number(r.day.slice(8))}日発売` : "", r.replaces ? `${r.replaces}と入れ替わり` : ""].filter(Boolean).join("、");
			return `${numLink(r.no)} ${name}${extra ? `(${extra})` : ""}`;
		});
		return `${monthLink(ym, `${Number(ym.slice(5))}月`)}${ym > NOW_YM ? "(発売予定)" : ""}:${items.join("、")}`;
	}).join("\n\n");
}
const yearCount = (year) => numbered.filter((r) => r.ym.startsWith(`${year}-`)).length;
const yearLongCount = (year) => longs.filter((r) => r.ym.startsWith(`${year}-`)).length;

// ロングトミカの発売月
const longMonths = [...new Set(longs.map((r) => Number(r.ym.slice(5))))].sort((a, b) => a - b);
const longByYear = {};
for (const r of longs) (longByYear[r.ym.slice(0, 4)] ??= []).push(r);

// トミカプレミアム
const premium = rows.filter((r) => r.g === "premium");
const premiumBySeries = {};
for (const r of premium) premiumBySeries[r.series] = (premiumBySeries[r.series] ?? 0) + 1;
const premiumByYear = {};
for (const r of premium) premiumByYear[r.ym.slice(0, 4)] = (premiumByYear[r.ym.slice(0, 4)] ?? 0) + 1;
// 1台売りのトミカプレミアム(見出しが「トミカプレミアム」で1,100円以下)の、年ごとにいちばん多い価格(税抜は税込みに直して比べる)
const premiumSingle = rows.filter((r) => r.series === "トミカプレミアム" && r.price != null && r.price <= 1100);
const premYearMode = Object.entries(premiumSingle.reduce((acc, r) => {
	const y = r.ym.slice(0, 4);
	const inc = r.tax === "抜" ? Math.round(r.price * 1.1) : r.price;
	(acc[y] ??= {})[inc] = (acc[y][inc] ?? 0) + 1;
	return acc;
}, {})).map(([y, c]) => {
	const [price, n] = Object.entries(c).sort((p, q) => q[1] - p[1])[0];
	return { y, price: Number(price), n, total: Object.values(c).reduce((x, v) => x + v, 0) };
});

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

	feature("price-history", "トミカの値段の移り変わり:450円(税抜)から594円まで",
		"通常のトミカとロングトミカの新車の値段が、いつ変わったのか。タカラトミー公式の新製品情報に載った価格を、発売月の順にたどりました。",
		"history", ["beginner"], `
トミカの値段は、ずっと同じではありません。当サイトの名簿は、タカラトミー公式の「新製品情報」の月別ページに載った新車を集めたもので、どのページにもメーカー希望小売価格が書かれています。新車の価格を発売月の順に並べると、値段が変わった月が分かります。

## 通常のトミカ(No.1〜120)

${regSteps.map((r, i) => i === 0 ? `名簿のはじまりの${monthLink(r.ym)}発売の${r.n}は、${priceJa(r)}です。` : `${monthLink(r.ym)}発売の${r.n}から、${priceJa(r)}になりました。`).join("\n\n")}

${regSteps[0].tax === "抜" ? `最初の${priceJa(regSteps[0])}は税抜きの書き方で、税込みにすると${yen(Math.round(regSteps[0].price * 1.1))}です。次の${priceJa(regSteps[1])}と同じ値段で、書き方が税込みに変わっただけです。` : ""}

## ロングトミカ(No.121〜150)

${longSteps.map((r, i) => i === 0 ? `名簿のはじまりの${monthLink(r.ym)}発売の${r.n}は、${priceJa(r)}です。` : `${monthLink(r.ym)}発売の${r.n}から、${priceJa(r)}になりました。`).join("\n\n")}

## いまの値段

公式の商品ラインナップのページには、No.1〜120が各594円(税込)、No.121〜150(ロングタイプ)が各1,100円(税込)と書かれています(${TODAY_JA}時点)。

## 読むときの注意

ここに書いたのは、新車が出たときに公式の新製品情報に載った値段です。前から売られている車の値段が、同じ月にそろって変わったかどうかは、公式の資料で確かめられないため書いていません。販売店の売り値も、メーカー希望小売価格とは違うことがあります。
`),

	feature("new-cars-2025", `2025年に出たトミカの新車(No.1〜150):全${yearCount(2025)}台`,
		`2025年に発売された番号つきのトミカ${yearCount(2025)}台を、発売月の順に並べました。どの車と入れ替わったかも、公式の新製品情報のとおりに書いています。`,
		"history", ["number"], `
2025年に、番号つきのトミカ(No.1〜150)の新車は${yearCount(2025)}台出ました。うちロングトミカ(No.121〜150)は${yearLongCount(2025)}台です。ここではタカラトミー公式の新製品情報に載った順に、月ごとに並べます。かっこの中は、公式ページに書かれている「入れ替わる車」です。

## 月ごとの新車

${yearParagraphs(2025)}

## 2025年のトミカの値段

2025年は、${regSteps.find((r) => r.ym.startsWith("2025"))
		? `${monthLink(regSteps.find((r) => r.ym.startsWith("2025")).ym)}発売の新車から、通常のトミカが${priceJa(regSteps.find((r) => r.ym.startsWith("2025")))}になりました。それより前の月は${priceJa(regSteps[regSteps.findIndex((r) => r.ym.startsWith("2025")) - 1])}です。くわしくは[[post:price-history]]にまとめています。`
		: "通常のトミカの値段は変わっていません。"}

各車の番号のページでは、2020年からその番号に入った車を順に見られます。
`),

	feature("new-cars-2026", `2026年のトミカの新車(No.1〜150):全${yearCount(2026)}台`,
		`2026年に発売・発売予定の番号つきのトミカ${yearCount(2026)}台を、発売月の順に並べました。入れ替わる車も、公式の新製品情報のとおりに書いています。`,
		"history", ["number"], `
2026年の番号つきのトミカ(No.1〜150)の新車は、${TODAY_JA}時点で公式の新製品情報に載っている分で${yearCount(2026)}台です。うちロングトミカ(No.121〜150)は${yearLongCount(2026)}台です。まだ発売されていない月は「発売予定」と書いています。発売日や内容は、公式の発表で変わることがあります。

## 月ごとの新車

${yearParagraphs(2026)}

## 発売日が変わった車

${numbered.filter((r) => r.ym.startsWith("2026") && r.moved).map((r) => `${r.n}は、公式の新製品情報で発売日が変更され、${r.day ? `${Number(r.day.slice(5, 7))}月${Number(r.day.slice(8))}日` : ymJa(r.ym)}の発売になりました。`).join("\n\n") || "2026年の番号つきの新車で、発売日が変わったものはありません。"}

新しい月の新車は、[[/monthly|月別の新製品]]に順に足していきます。
`),

	feature("long-tomica", `ロングトミカ(No.121〜150)の新車:2020年から${longs.length}台`,
		"バスやトレーラー、機関車など長い車が入るロングトミカ。2020年からの新車を、公式の新製品情報で年ごとにたどりました。",
		"guide", ["beginner", "number"], `
ロングトミカは、タカラトミー公式の商品ラインナップで「No.121〜150(ロングタイプ)」としてまとめられているトミカです。トレーラーやバス、電車、機関車のように車体の長い車が入ります。

## 新車が出る月

当サイトの名簿(公式の新製品情報、${ymJa(first)}〜)にあるロングトミカの新車${longs.length}台は、どれも${longMonths.map((m) => `${m}月`).join("・")}のどれかの発売です。通常のトミカ(No.1〜120)は、${monthsAll}か月のうち${monthsTwo}か月が「1か月に2台」でした。

## 年ごとの新車

${Object.entries(longByYear).map(([y, rs]) => `${y}年(${rs.length}台):${rs.map((r) => `${numLink(r.no)} ${r.n.replace(/^No\.\d+\s*/, "")}(${Number(r.ym.slice(5))}月${r.ym > NOW_YM ? "発売予定" : ""}${r.replaces ? `、${r.replaces}と入れ替わり` : ""})`).join("、")}`).join("\n\n")}

## 値段

ロングトミカの新車の値段は、${longSteps.map((r) => `${ymJa(r.ym)}から${priceJa(r)}`).join("、")}です。くわしくは[[post:price-history]]にまとめています。

番号ごとのいまの車と、入れ替わりの記録は[[/number|番号ごとの移り変わり]]で見られます。
`),

	feature("tomica-premium", `トミカプレミアムの新製品:2020年から${premium.length}件`,
		"大人向けのトミカプレミアムと、その仲間のシリーズの新製品は何件出ているのか。公式の新製品情報から、年ごと・シリーズごとに数えました。",
		"guide", ["premium"], `
当サイトの区分「トミカプレミアム」には、タカラトミー公式の新製品情報で「トミカプレミアム」「トミカプレミアムunlimited」「トミカプレミアムRacing」などの見出しに載った商品をまとめています。見出しが「トミカプレミアム」の商品の多くには、通常のトミカとは別の2桁の番号がついています(例:29 ホンダ S660)。

## シリーズごとの件数

${ymJa(first)}から、${TODAY_JA}時点で公式に載っている発売予定の分までで、${Object.entries(premiumBySeries).sort((a, b) => b[1] - a[1]).map(([s, n]) => `${s}が${n}件`).join("、")}です(区分の合計${premium.length}件)。

## 年ごとの件数

${Object.entries(premiumByYear).map(([y, n]) => `${y}年は${n}件`).join("、")}です。${NOW_YM.slice(0, 4)}年以降の数には、まだ発売されていない予定の分も入っています。

## 1台のトミカプレミアムの値段

見出しが「トミカプレミアム」の1台売りの商品(1,100円以下のもの)の値段を、年ごとにいちばん多かった値段(税込み)で見ると、${premYearMode.map((m) => `${m.y}年は${yen(m.price)}(${m.total}件中${m.n}件)`).join("、")}です。2020年の初めの商品は税抜きの書き方で、税込みに直して数えています。同じ年でも、記念仕様などで値段の違う商品があります。セット品や、ジオラマつきの商品はもっと高くなります。

## 名簿で見る

すべての商品は、[[/catalog/premium|トミカプレミアムの名簿]]で年ごとに見られます。商品ごとに公式の新製品情報へのリンクもつけています。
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
「乗り継ぐ」は、トミカの新製品を、タカラトミー公式の発売情報で月ごと・番号ごとにたどれる名簿サイトです。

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
