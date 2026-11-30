// 特集記事と「このサイトについて」。
// 本文の書き方: "## 見出し" は h2、"> " は引用、それ以外は段落。
//   "### 見出し" は h3、"- " で始まる行だけの段落は箇条書き。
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
		.flatMap((para) => {
			if (para.startsWith("### ")) return block("h3", para.slice(4));
			// "- " で始まる行の段落は箇条書き
			if (para.startsWith("- ")) return para.split(/\n/).map((line) => ({ ...block("normal", line.replace(/^- /, "")), listItem: "bullet", level: 1 }));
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

/** 箇条書きの段落にする */
const bullets = (items) => items.map((x) => `- ${x}`).join("\n");

/** その年の通常・ロングの新車を、月ごとの小見出しと箇条書きにする */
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
		return `### ${monthLink(ym, `${Number(ym.slice(5))}月`)}${ym > NOW_YM ? "(発売予定)" : ""}\n\n${bullets(items)}`;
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

const countBy = (list, f) => list.reduce((acc, r) => ((acc[f(r)] = (acc[f(r)] ?? 0) + 1), acc), {});
const yearsOf = (list) => [...new Set(list.map((r) => r.ym.slice(0, 4)))].sort();
const futureNote = (list) => list.some((r) => r.ym > NOW_YM) ? `${TODAY_JA}時点で公式に載っている発売予定の分も入っています。` : "";
const itemLine = (r) => `${r.n}(${monthLink(r.ym, `${r.ym.slice(0, 4)}年${Number(r.ym.slice(5))}月`)}${r.ym > NOW_YM ? "発売予定" : ""}${r.price != null ? `、${priceJa(r)}` : ""})`;

/** 年ごとの新車の記事(2020〜2024年)。2025・2026年は下に個別に書いている */
function newCarsYear(year) {
	const list = numbered.filter((r) => r.ym.startsWith(`${year}-`));
	const hasRep = list.some((r) => r.replaces);
	const changes = [...regSteps.slice(1).map((r) => ["通常のトミカ", r]), ...longSteps.slice(1).map((r) => ["ロングトミカ", r])].filter(([, r]) => r.ym.startsWith(`${year}-`));
	const startNote = year === Number(first.slice(0, 4))
		? `名簿のはじまりの${monthLink(first)}は、通常のトミカが${priceJa(regSteps[0])}、ロングトミカが${priceJa(longSteps[0])}です。` : "";
	return feature(`new-cars-${year}`, `${year}年に出たトミカの新車(No.1〜150):全${list.length}台`,
		`${year}年に発売された番号つきのトミカ${list.length}台を、発売月の順に並べました。タカラトミー公式の新製品情報に載ったとおりに書いています。`,
		"history", ["number"], `
${year}年に、番号つきのトミカ(No.1〜150)の新車は${list.length}台出ました。うちロングトミカ(No.121〜150)は${yearLongCount(year)}台です。タカラトミー公式の新製品情報に載った順に、月ごとに並べます。${hasRep ? `かっこの中は、公式ページに書かれている「入れ替わる車」です。${list.some((r) => !r.replaces) ? `公式に「入れ替わる車」が書かれるのは${ymJa(firstRep)}分からなので、それより前の月の車には書いていません。` : ""}` : `公式の月別ページに「入れ替わる車」が書かれるのは${ymJa(firstRep)}分からなので、この年の車の入れ替わりは書いていません。どの車と入れ替わったかは、番号ごとのページで前後の車を見てください。`}

## 月ごとの新車

${yearParagraphs(year)}

## ${year}年のトミカの値段

${startNote}${changes.length ? changes.map(([label, r]) => `${monthLink(r.ym)}発売の${r.n}から、${label}が${priceJa(r)}になりました。`).join("") : `${year}年は、通常のトミカとロングトミカの新車の値段は変わっていません。`}くわしくは[[post:price-history]]にまとめています。

ほかの年の新車は、${[2020, 2021, 2022, 2023, 2024, 2025, 2026].filter((y) => y !== year).map((y) => `[[post:new-cars-${y}]]`).join("、")}で見られます。
`);
}

// パトカー・消防車・救急車など(名前で分ける)
const EMERGENCY = [
	["パトロールカー", /パトロ.ルカー|パトカー|警察/],
	["消防車・救急車・救助の車", /消防|救急|アンビュランス|はしご|救助|スクラムフォース/],
	["海上保安庁・自衛隊", /海上保安|自衛隊/],
];
const emergencyOf = (n) => EMERGENCY.find(([, re]) => re.test(n))?.[0];
const emergencyNew = numbered.filter((r) => emergencyOf(r.n));
const emergencyNow = lineup.filter((l) => emergencyOf(l.n));

// ドリームトミカ
const dream = rows.filter((r) => r.g === "dream");
const dreamNo = dream.filter((r) => /ドリームトミカ\s?No\.\s?\d+/i.test(r.n));
const dreamSp = dream.filter((r) => /ドリームトミカ\s?SP\s/.test(r.n));
const modePrice = (list) => {
	const c = countBy(list.filter((r) => r.price != null && r.tax === "込"), (r) => r.price);
	const top = Object.entries(c).sort((a, b) => b[1] - a[1])[0];
	return top ? { price: Number(top[0]), n: top[1], total: Object.values(c).reduce((x, v) => x + v, 0) } : null;
};

// キャラクター
const character = rows.filter((r) => r.g === "character");
const charSeries = Object.entries(countBy(character, (r) => r.series)).sort((a, b) => b[1] - a[1]);

// 販売店・モールのオリジナル(商品名に書かれた店の名前で分ける)
const SHOPS = [
	["イオン", /AEON|イオン/i], ["トミカショップ", /トミカショップ/], ["タカラトミーモール", /タカラトミーモール/], ["トイザらス", /トイザらス/],
	["アピタ・ピアゴ", /アピタ|ピアゴ/], ["イトーヨーカドー・セブン&アイ", /イトーヨーカドー|セブン&アイ/], ["TCN", /^TCN/],
	["スヌーピータウンショップ", /スヌーピータウン/], ["ヤマダデンキ", /ヤマダデンキ/], ["エディオン", /エディオン/], ["ジョーシン", /ジョーシン/],
	["ローソン", /ローソン/], ["キデイランド", /キデイランド/], ["ドン・キホーテ", /ドン・キホーテ/],
];
const shop = rows.filter((r) => r.g === "shop");
const shopOf = (r) => SHOPS.find(([, re]) => re.test(r.n))?.[0] ?? (/タカラトミーモール/.test(r.series) ? "タカラトミーモール" : "そのほか");
const shopCount = Object.entries(countBy(shop, shopOf)).sort((a, b) => (a[0] === "そのほか") - (b[0] === "そのほか") || b[1] - a[1]);

// ---- 2026-11-30 追加分(名前で分ける特集は、どれも当サイトの分け方)
const noName = (n) => n.replace(/^No\.\d+\s*/, "");
const nowLine = (l) => `${numLink(l.no)} ${noName(l.n)}`;
const newLine = (r) => `${numLink(r.no)} ${noName(r.n)}(${monthLink(r.ym)}${r.ym > NOW_YM ? "発売予定" : ""})`;
/** [ラベル, 正規表現] の表で分けて、ラベルごとの段落にする */
const groupParas = (table, list, of, line) => table.map(([label]) => {
	const xs = list.filter((x) => of(x.n, x) === label);
	return xs.length ? `### ${label}(${xs.length}台)\n\n${bullets(xs.map(line))}` : "";
}).filter(Boolean).join("\n\n");
const tableOf = (table) => (n) => table.find(([, re]) => re.test(n))?.[0];

// 国産メーカー(商品名にメーカー名が入っている車だけ)
const MAKERS_JP = [
	["トヨタ", /トヨタ/], ["レクサス", /レクサス/], ["日産", /日産|NISSAN/], ["ホンダ", /ホンダ|Honda/], ["マツダ", /マツダ/],
	["スバル", /スバル|SUBARU/], ["スズキ", /スズキ/], ["ダイハツ", /ダイハツ/], ["三菱", /三菱(?!ふそう)/], ["光岡", /光岡/],
	["いすゞ", /いすゞ/], ["日野", /日野/], ["UDトラックス", /UDトラックス/], ["三菱ふそう", /三菱ふそう/],
];
// 日野のトレーラーに日産のコンテナを積んだ車のように、2社の名前が入る車は、商品名で先に出てくる会社に入れる
const makerJp = (n) => MAKERS_JP.map(([label, re]) => [label, noName(n).search(re)]).filter(([, i]) => i >= 0).sort((a, b) => a[1] - b[1])[0]?.[0];
const MAKERS_INT = [
	["フェラーリ", /フェラーリ/], ["ランボルギーニ", /ランボルギーニ/], ["メルセデス", /メルセデス/], ["BMW", /BMW/], ["アウディ", /アウディ/],
	["ポルシェ", /ポルシェ/], ["アストンマーティン", /アストンマーティン/], ["ブガッティ", /ブガッティ/], ["ロータス", /ロータス/], ["ミニ", /ミニクーパー|MINI/],
	["フィアット", /フィアット/], ["ボルボ", /ボルボ/], ["ジープ", /ジープ/], ["フォード", /フォード/], ["シボレー", /シボレー/], ["ハマー", /ハマー/], ["テスラ", /テスラ/],
];
const makerInt = tableOf(MAKERS_INT);
const rank = (list, of) => Object.entries(countBy(list.filter((x) => of(x.n)), (x) => of(x.n))).sort((a, b) => b[1] - a[1]);

// 乗り物の種類
const RIDES = [
	["バス", /(?<!キャン)バス|エルガ|ポンチョ|シターロ|コースター/],
	["電車・きかんしゃ", /電車|江ノ電|電鉄|きかんしゃ/],
	["ヘリコプター・飛行機", /ヘリ|スーパーピューマ|ジェット/],
	["船", /巡視船/],
	["バイク", /白バイ|ハンターカブ|スーパーカブ|CB1000F|KATANA|二輪/],
];
const rideOf = (n) => /輸送車|搬送車/.test(n) ? undefined : tableOf(RIDES)(n);
const WORK = [
	["建設機械・農業機械・フォークリフト", /日立建機|コマツ|コベルコ|ショベル|ブルドーザ|(?<!カ)ローラ|クレーン|リジッドダンプ|ロックドリル|ボルティンガー|ヤンマー|トラクター|ジェネオ|アスタコ/],
	["トラック・トレーラー", /トラック|トレーラ|ダンプカー|ミキサー|タンクローリー|運搬車|輸送車|搬送車|キャリアカー|配送|集配|郵便車|清掃車|散水車|ポンプ車|レッカー|標識車|軌陸車|点検車|散布車|スーパーグレート|プロフィア|ギガ|エルフ/],
];
const workOf = (n) => emergencyOf(n) || rideOf(n) ? undefined : tableOf(WORK)(n);

// トミカワールド・ギフトセット
const world = rows.filter((r) => r.g === "world");
const WORLD_KIND = [
	["トミカ・プラレールブロック、プラレールパッド", /プラレール(ブロック|パッド)/],
	["ギフトセット", /ギフト|セット/],
	["トミカワールド(タウン・道路・駐車場など)", /./],
];
const worldKind = (r) => WORLD_KIND.find(([, re]) => re.test(`${r.series}`))?.[0];

// ジョブレイバーなど、変形・合体するシリーズ
const ROBOTS = [["ジョブレイバー", /ジョブレイバー/], ["アースグランナー", /アースグランナー/], ["クロスレスキュー", /クロスレスキュー/]];
const robotOf = tableOf(ROBOTS);
const robots = rows.filter((r) => robotOf(r.n) || robotOf(r.series));
const robotKind = (r) => robotOf(r.n) ?? robotOf(r.series);

// 年末の福トミカと、元日発売の販売店オリジナル
const fuku = rows.filter((r) => /^\S*福\S*トミカ$/.test(r.n));
const fukuGap = [];
for (let y = Number(first.slice(0, 4)); y < Number(NOW_YM.slice(0, 4)); y++) if (!fuku.some((r) => r.ym.startsWith(String(y)))) fukuGap.push(y);
const newYear = rows.filter((r) => r.g === "shop" && /-01-01$/.test(r.day));
const newYearShop = (r) => SHOPS.find(([, re]) => re.test(r.n))?.[0] ?? "そのほか";

// 周年記念
const ANNIV = [["トミカ50周年", /50周年/], ["トミカ55周年", /55周年/], ["タカラトミー創業100周年", /100周年|チャンピオンレーサー/]];
// ハローキティ50周年のように、トミカ以外の周年の商品は入れない
const annivOf = (r) => /ハローキティ\d+周年/.test(r.n) ? undefined : ANNIV.find(([, re]) => re.test(`${r.n} ${r.series}`))?.[0];
const anniv = rows.filter(annivOf);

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

ほかの年の新車は、${[2020, 2021, 2022, 2023, 2024, 2026].map((y) => `[[post:new-cars-${y}]]`).join("、")}で見られます。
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

これまでの年の新車は、${[2020, 2021, 2022, 2023, 2024, 2025].map((y) => `[[post:new-cars-${y}]]`).join("、")}で見られます。
`),

	feature("long-tomica", `ロングトミカ(No.121〜150)の新車:2020年から${longs.length}台`,
		"バスやトレーラー、機関車など長い車が入るロングトミカ。2020年からの新車を、公式の新製品情報で年ごとにたどりました。",
		"guide", ["beginner", "number"], `
ロングトミカは、タカラトミー公式の商品ラインナップで「No.121〜150(ロングタイプ)」としてまとめられているトミカです。トレーラーやバス、電車、機関車のように車体の長い車が入ります。

## 新車が出る月

当サイトの名簿(公式の新製品情報、${ymJa(first)}〜)にあるロングトミカの新車${longs.length}台は、どれも${longMonths.map((m) => `${m}月`).join("・")}のどれかの発売です。通常のトミカ(No.1〜120)は、${monthsAll}か月のうち${monthsTwo}か月が「1か月に2台」でした。

## 年ごとの新車

${Object.entries(longByYear).map(([y, rs]) => `### ${y}年(${rs.length}台)\n\n${bullets(rs.map((r) => `${numLink(r.no)} ${r.n.replace(/^No\.\d+\s*/, "")}(${Number(r.ym.slice(5))}月${r.ym > NOW_YM ? "発売予定" : ""}${r.replaces ? `、${r.replaces}と入れ替わり` : ""})`))}`).join("\n\n")}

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

	...[2024, 2023, 2022, 2021, 2020].map(newCarsYear),

	feature("emergency-vehicles", `パトカー・消防車・救急車のトミカ(No.1〜150):いまの${emergencyNow.length}台と2020年からの新車${emergencyNew.length}台`,
		"いまの公式ラインナップに入っているパトカー・消防車・救急車などのトミカと、2020年から出た新車を、公式の商品名のとおりに並べました。",
		"guide", ["beginner", "number"], `
パトカーや消防車は、トミカの中でも人気のある車です。ここでは、タカラトミー公式の商品ラインナップ(No.1〜150)と新製品情報から、商品名に「パトロールカー」「消防」「救急」「救助」「はしご」「海上保安庁」「自衛隊」などが入っている車を集めました。分け方は商品名による当サイトのもので、公式の分類ではありません。

## いまのラインナップにある車(${emergencyNow.length}台)

${EMERGENCY.map(([label]) => {
	const ls = emergencyNow.filter((l) => emergencyOf(l.n) === label);
	return ls.length ? `### ${label}(${ls.length}台)\n\n${bullets(ls.map((l) => `${numLink(l.no)} ${l.n.replace(/^No\.\d+\s*/, "")}`))}` : "";
}).filter(Boolean).join("\n\n")}

これは${TODAY_JA}時点の公式の商品ラインナップによります。番号の車は新車が出ると入れ替わるので、買うときは公式のページでも確かめてください。

## 2020年から出た新車(${emergencyNew.length}台)

${EMERGENCY.map(([label]) => {
	const rs = emergencyNew.filter((r) => emergencyOf(r.n) === label);
	return rs.length ? `### ${label}(${rs.length}台)\n\n${bullets(rs.map((r) => `${numLink(r.no)} ${r.n.replace(/^No\.\d+\s*/, "")}(${monthLink(r.ym)}${r.ym > NOW_YM ? "発売予定" : ""})`))}` : "";
}).filter(Boolean).join("\n\n")}

当サイトの名簿(公式の新製品情報、${ymJa(first)}〜${ymJa(last)}、発売予定の分を含む)にある番号つきの新車${numbered.length}台のうちの${emergencyNew.length}台です。

## もっとくわしく

番号のページでは、その番号に入った車を2020年から順に見られます。ほかの番号は[[/number|番号ごとの移り変わり]]から探せます。トミカの番号のしくみは[[post:number-system]]にまとめています。
`),

	feature("dream-tomica", `ドリームトミカの新製品:2020年から${dream.length}件`,
		"アニメやキャラクターの乗り物をトミカにしたドリームトミカ。2020年から公式の新製品情報に載った商品を、年ごとに数えました。",
		"guide", ["beginner"], `
ドリームトミカは、アニメやキャラクター、お菓子などの乗り物をトミカの大きさにしたシリーズです。当サイトの区分「ドリームトミカ」には、タカラトミー公式の新製品情報で「ドリームトミカ」の見出しに載った商品と、「トミカシリーズ」の見出しの下に載ったドリームトミカをまとめています。「ディズニートミカ」の見出しに載ったディズニーのドリームトミカは[[post:character-tomica]]に、販売店のオリジナルのドリームトミカは[[post:shop-original]]に入れています。

## 年ごとの件数

${Object.entries(countBy(dream, (r) => r.ym.slice(0, 4))).map(([y, n]) => `${y}年は${n}件`).join("、")}で、合わせて${dream.length}件です。${futureNote(dream)}

## 番号つきと「SP」

ドリームトミカには、通常のトミカと同じように番号がついたもの(例:ドリームトミカ No.160 トムとジェリー)と、商品名に「SP」がつくものがあります。名簿の${dream.length}件のうち、商品名に番号があるものは${dreamNo.length}件、「SP」がつくものは${dreamSp.length}件です。

## 値段

年ごとにいちばん多かった値段(税込み)は、${yearsOf(dream).map((y) => [y, modePrice(dream.filter((r) => r.ym.startsWith(y)))]).filter(([, m]) => m).map(([y, m]) => `${y}年は${yen(m.price)}(${m.total}件中${m.n}件)`).join("、")}です。2020年の初めの商品は税抜きの書き方なので、この数には入れていません。光る・鳴る仕掛けの商品や、セット品は高くなります。

## ${NOW_YM.slice(0, 4)}年の新製品

${bullets(dream.filter((r) => r.ym.startsWith(NOW_YM.slice(0, 4))).map(itemLine))}

すべての商品は[[/catalog/dream|ドリームトミカの名簿]]で年ごとに見られます。
`),

	feature("character-tomica", `ディズニー・カーズ・トーマスなどのキャラクタートミカ:新製品${character.length}件`,
		"ディズニートミカ、カーズ トミカ、トーマストミカ、プロ野球トミカなど、キャラクターのトミカのシリーズごとの件数を、公式の新製品情報で数えました。",
		"guide", ["beginner"], `
当サイトの区分「キャラクター」には、タカラトミー公式の新製品情報で、ディズニーやカーズ、きかんしゃトーマス、鬼滅の刃、プロ野球などのシリーズの見出しに載った商品をまとめています。アニメやキャラクターの乗り物でも、見出しが「ドリームトミカ」のものは[[post:dream-tomica]]の区分に入れています。

## シリーズごとの件数

${charSeries.map(([s, n]) => `${s}が${n}件`).join("、")}です(合わせて${character.length}件)。${futureNote(character)}名簿のはじまりの${first.slice(0, 4)}年には、これらの見出しの商品は載っていません。${yearsOf(character)[0]}年からです。

## 年ごとの移り変わり

${charSeries.filter(([, n]) => n >= 10).map(([s]) => {
	const c = countBy(character.filter((r) => r.series === s), (r) => r.ym.slice(0, 4));
	return `${s}:${Object.entries(c).map(([y, n]) => `${y}年${n}件`).join("、")}`;
}).join("\n\n")}

公式の見出しは年によって変わることがあり、たとえばディズニーの商品は、2022年までは「ディズニーモータース」、2023年からは「ディズニートミカ」の見出しで載っています。

## ${NOW_YM.slice(0, 4)}年の新製品

${charSeries.map(([s]) => {
	const rs = character.filter((r) => r.series === s && r.ym.startsWith(NOW_YM.slice(0, 4)));
	return rs.length ? `### ${s}(${rs.length}件)\n\n${bullets(rs.map(itemLine))}` : "";
}).filter(Boolean).join("\n\n")}

すべての商品は[[/catalog/character|キャラクターの名簿]]で年ごとに見られます。
`),

	feature("shop-original", `販売店・モールのオリジナルトミカ:2020年から${shop.length}件`,
		"イオン、トイザらス、トミカショップ、タカラトミーモールなど、お店でしか買えないオリジナルトミカ。公式の新製品情報に載った商品を、お店ごとに数えました。",
		"guide", ["beginner"], `
タカラトミー公式の新製品情報には、ふつうのお店で売るトミカのほかに、決まったお店やタカラトミーモールだけで売る「オリジナル」のトミカも載っています。当サイトの区分「販売店・モールのオリジナル」は、見出しが「販売店オリジナルトミカ」「タカラトミーモールオリジナル」などの商品です。

## お店ごとの件数

商品名に書かれたお店の名前で分けると、${shopCount.map(([s, n]) => `${s}が${n}件`).join("、")}です(合わせて${shop.length}件)。「そのほか」は、商品名にお店の名前が書かれていないものです。${futureNote(shop)}

## 年ごとの件数

${Object.entries(countBy(shop, (r) => r.ym.slice(0, 4))).map(([y, n]) => `${y}年は${n}件`).join("、")}です。

## 買うときの注意

オリジナルのトミカは、そのお店やモールでしか売られません。そのため当サイトでは、この区分の商品にはAmazonの検索リンクをつけていません。発売日や買える数は、お店ごとに決まっていることがあります。公式の新製品情報や、お店のお知らせで確かめてください。

## 名簿で見る

すべての商品は[[/catalog/shop|販売店・モールのオリジナルの名簿]]で年ごとに見られます。
`),
	feature("makers-japan", `メーカー別に見るトミカ:トヨタ・日産・ホンダなど国産車`,
		"いまの公式ラインナップと2020年からの新車を、商品名に入っているメーカーの名前で分けて数えました。トヨタ、日産、ホンダのほか、トラックのいすゞや日野も入っています。",
		"guide", ["beginner", "number"], `
トミカの番号つきの車(No.1〜150)には、乗用車からトラック、バスまで、いろいろなメーカーの車があります。ここでは、タカラトミー公式の商品名に「トヨタ」「日産」「ホンダ」などのメーカーの名前が入っている車を、メーカーごとに数えました。分け方は商品名による当サイトのもので、公式の分類ではありません。

商品名にメーカーの名前が書かれていない車(たとえば「${noName(lineup.find((l) => /GR スープラ/.test(l.n))?.n ?? "GR スープラ GT4 EVO")}」)は、数に入れていません。2社の名前が入る車は、商品名で先に出てくる会社に入れています。「三菱」には三菱ふそうのトラックを入れず、「三菱ふそう」として別に数えています。

## いまのラインナップ(${TODAY_JA}時点)

国産メーカーの名前が入っている車は、150台のうち${lineup.filter((l) => makerJp(l.n)).length}台です。多い順に、${rank(lineup, makerJp).map(([k, n]) => `${k}${n}台`).join("、")}です。

${groupParas(MAKERS_JP, lineup, makerJp, nowLine)}

## 2020年からの新車

当サイトの名簿(公式の新製品情報、${ymJa(first)}〜${ymJa(last)}、発売予定の分を含む)にある番号つきの新車${numbered.length}台のうち、${numbered.filter((r) => makerJp(r.n)).length}台に国産メーカーの名前が入っています。多い順に、${rank(numbered, makerJp).map(([k, n]) => `${k}${n}台`).join("、")}です。

年ごとの上位3つは、${yearsOf(numbered).map((y) => {
	const top3 = rank(numbered.filter((r) => r.ym.startsWith(y)), makerJp).slice(0, 3);
	return `${y}年${y > NOW_YM.slice(0, 4) ? "(発売予定の分)" : ""}が${top3.map(([k, n]) => `${k}${n}台`).join("・")}`;
}).join("、")}です。

外国のメーカーの車は[[post:makers-import]]にまとめています。番号ごとの移り変わりは[[/number|番号ごとの移り変わり]]で見られます。
`),

	feature("makers-import", `外国車のトミカ:フェラーリ・ランボルギーニ・メルセデスなど`,
		"いまの公式ラインナップと2020年からの新車のうち、商品名に外国のメーカーやブランドの名前が入っている車を集めました。",
		"guide", ["beginner", "number"], `
トミカの番号つきの車(No.1〜150)には、外国の車もあります。ここでは、タカラトミー公式の商品名に「フェラーリ」「ランボルギーニ」「メルセデス」「BMW」などの名前が入っている車を集めました。分け方は商品名による当サイトのもので、公式の分類ではありません。商品名にメーカーの名前がない車は入れていません。

## いまのラインナップ(${TODAY_JA}時点)

${lineup.filter((l) => makerInt(l.n)).length}台です。多い順に、${rank(lineup, makerInt).map(([k, n]) => `${k}${n}台`).join("、")}です。

${groupParas(MAKERS_INT, lineup, makerInt, nowLine)}

## 2020年からの新車

当サイトの名簿(公式の新製品情報、${ymJa(first)}〜${ymJa(last)}、発売予定の分を含む)にある番号つきの新車${numbered.length}台のうち、${numbered.filter((r) => makerInt(r.n)).length}台です。多い順に、${rank(numbered, makerInt).map(([k, n]) => `${k}${n}台`).join("、")}です。

${groupParas(MAKERS_INT, numbered, makerInt, newLine)}

国産メーカーの車は[[post:makers-japan]]にまとめています。
`),

	feature("working-vehicles", `はたらく車のトミカ:建設機械とトラック・トレーラー`,
		"ショベルカーやクレーン、ダンプ、トレーラーなど、はたらく車のトミカを、いまの公式ラインナップと2020年からの新車で集めました。",
		"guide", ["beginner", "number"], `
トミカには、工事現場や物流で使われる「はたらく車」がたくさんあります。ここでは、タカラトミー公式の商品名から、建設機械と、トラック・トレーラーの車を集めました。パトカーや消防車、救急車は[[post:emergency-vehicles]]に、バスや電車は[[post:rides-other]]に分けています。分け方は商品名による当サイトのもので、公式の分類ではありません。

## いまのラインナップ(${TODAY_JA}時点)

${groupParas(WORK, lineup, workOf, nowLine)}

建設機械は、日立建機やコマツ、コベルコなど、実際のメーカーの名前と型式が商品名に入っているものが多くあります。

## 2020年からの新車

当サイトの名簿(公式の新製品情報、${ymJa(first)}〜${ymJa(last)}、発売予定の分を含む)の番号つきの新車${numbered.length}台のうち、${numbered.filter((r) => workOf(r.n)).length}台です。

${groupParas(WORK, numbered, workOf, newLine)}

ロングトミカ(No.121〜150)には、トレーラーや大きな建設機械が多く入ります。くわしくは[[post:long-tomica]]にまとめています。
`),

	feature("rides-other", `バス・電車・ヘリコプター・船・バイクのトミカ`,
		"トミカは車だけではありません。バスや電車、ヘリコプター、船、バイクのトミカを、いまの公式ラインナップと2020年からの新車で集めました。",
		"guide", ["beginner", "number"], `
トミカの番号つきの商品(No.1〜150)には、乗用車やトラックのほかに、バスや電車、ヘリコプター、船、バイクもあります。ここでは、タカラトミー公式の商品名から、それらを集めました。分け方は商品名による当サイトのもので、公式の分類ではありません。トラックに積まれた新幹線のように、運ぶ車の商品は[[post:working-vehicles]]のほうに入れています。

## いまのラインナップ(${TODAY_JA}時点)

${groupParas(RIDES, lineup, rideOf, nowLine)}

## 2020年からの新車

当サイトの名簿(公式の新製品情報、${ymJa(first)}〜${ymJa(last)}、発売予定の分を含む)の番号つきの新車${numbered.length}台のうち、${numbered.filter((r) => rideOf(r.n)).length}台です。

${groupParas(RIDES, numbered, rideOf, newLine)}

ヘリコプターや船には、海上保安庁の機体もあります。パトカーや消防車などは[[post:emergency-vehicles]]にまとめています。
`),

	feature("tomica-world", `トミカワールド・ギフトセット・プラレールブロック:2020年から${world.length}件`,
		"トミカを走らせて遊ぶトミカタウンやトミカビークルタウン、何台かが入ったギフトセットなど、車1台ではない商品を、公式の新製品情報で数えました。",
		"guide", ["beginner"], `
トミカには、車1台の商品のほかに、町や道路、駐車場をつくって遊ぶ「トミカワールド」や、何台かのトミカが入った「ギフトセット」があります。当サイトの区分「トミカワールド・ギフトセット」には、タカラトミー公式の新製品情報で「トミカワールド」「ギフトセット」「トミカ・プラレールブロック」などの見出しに載った商品をまとめています。

## 種類ごとの件数

公式の見出しで分けると、${WORLD_KIND.map(([k]) => [k, world.filter((r) => worldKind(r) === k).length]).filter(([, n]) => n).map(([k, n]) => `${k}が${n}件`).join("、")}です(合わせて${world.length}件)。${futureNote(world)}

## 年ごとの件数

${Object.entries(countBy(world, (r) => r.ym.slice(0, 4))).map(([y, n]) => `${y}年は${n}件`).join("、")}です。

## 商品名に多い言葉

商品名に「トミカタウン」が入るものは${world.filter((r) => /トミカタウン/.test(r.n)).length}件、「トミカビークルタウン」が入るものは${world.filter((r) => /ビークルタウン/.test(r.n)).length}件、「トミカ付き」などトミカが付くと書かれたものは${world.filter((r) => /トミカ(\d台)?付き|トミカ、/.test(r.n)).length}件です。トミカが付いていない商品もあるので、買うときは公式の商品ページで中身を確かめてください。

## ${NOW_YM.slice(0, 4)}年の新製品

${bullets(world.filter((r) => r.ym.startsWith(NOW_YM.slice(0, 4))).map(itemLine))}

すべての商品は[[/catalog/world|トミカワールド・ギフトセットの名簿]]で年ごとに見られます。
`),

	feature("transforming-series", `ジョブレイバー・アースグランナー・クロスレスキュー:変形・合体するトミカ${robots.length}件`,
		"トミカがロボットに変形する「トミカ ジョブレイバー」や、合体する「アースグランナー」「クロスレスキュー」の新製品を、公式の新製品情報で数えました。",
		"guide", ["beginner"], `
トミカには、車がロボットに変形したり、何台かで合体したりするシリーズがあります。ここでは、タカラトミー公式の新製品情報で、商品名か見出しに「ジョブレイバー」「アースグランナー」「クロスレスキュー」が入っている商品を集めました。

## シリーズごとの件数

${ROBOTS.map(([k]) => {
	const rs = robots.filter((r) => robotKind(r) === k);
	return `${k}:${rs.length}件(${Object.entries(countBy(rs, (r) => r.ym.slice(0, 4))).map(([y, n]) => `${y}年${n}件`).join("、")})`;
}).join("\n\n")}

${futureNote(robots)}名簿は${ymJa(first)}からなので、それより前に出た商品は入っていません。

## ジョブレイバーのもとになった車

ジョブレイバーの商品名には、もとになったトミカの車の名前が入っているものがあります。たとえば${robots.filter((r) => robotKind(r) === "ジョブレイバー").slice(0, 3).map((r) => `「${r.n}」`).join("、")}です。

## ${NOW_YM.slice(0, 4)}年の新製品

${bullets(robots.filter((r) => r.ym.startsWith(NOW_YM.slice(0, 4))).map(itemLine))}

これらの商品は、[[/catalog/other|そのほかの名簿]]で年ごとに見られます。
`),

	feature("new-year-tomica", `お正月のトミカ:年末の「福」のトミカと元日発売の販売店オリジナル`,
		"毎年の年末に出る万福トミカ・福ものトミカなどと、1月1日に発売される販売店オリジナルのトミカを、公式の新製品情報で年ごとに並べました。",
		"history", ["beginner"], `
トミカには、お正月に合わせた商品があります。ここでは、タカラトミー公式の新製品情報から、年末に出る「福」の字がつくトミカと、1月1日発売の販売店オリジナルのトミカを集めました。

## 年末の「福」のトミカ

商品名に「福」の字が入るトミカは、名簿に${fuku.length}件あります。

${bullets(fuku.map((r) => `${r.ym.slice(0, 4)}年:${r.n}(${monthLink(r.ym, `${Number(r.ym.slice(5))}月`)}${r.day ? `${Number(r.day.slice(8))}日` : ""}${r.ym > NOW_YM ? "発売予定" : "発売"}、${priceJa(r)})`))}

${fukuGap.length ? `${fukuGap.map((y) => `${y}年`).join("・")}には、名簿に「福」の字のトミカはありません。` : ""}

## 1月1日に発売される販売店オリジナル

公式の新製品情報で発売日が1月1日の販売店オリジナルは、${newYear.length}件です。どの年も、イオン・イトーヨーカドー・トイザらスなどのお店ごとに1台ずつです。

${yearsOf(newYear).map((y) => `### ${y}年\n\n${bullets(newYear.filter((r) => r.ym.startsWith(y)).map((r) => `${r.n}(${priceJa(r)})`))}`).join("\n\n")}

イオンの商品名にある「NO.48」「NO.53」などの番号は、通常のトミカ(No.1〜120)の同じ番号の車とは別のものです。

## 買うときの注意

販売店オリジナルは、そのお店でしか売られません。発売日や買える数はお店ごとに決まっていることがあるので、お店のお知らせで確かめてください。ほかの販売店オリジナルは[[post:shop-original]]にまとめています。
`),

	feature("anniversary-tomica", `トミカの周年記念の商品:50周年・55周年・タカラトミー創業100周年`,
		"トミカ50周年(2020年)と55周年(2025年)、タカラトミー創業100周年(2024年)の記念の商品を、公式の新製品情報から集めました。",
		"history", ["beginner"], `
トミカは2020年に50周年、2025年に55周年をむかえました。ここでは、タカラトミー公式の新製品情報で、商品名か見出しに「50周年」「55周年」「100周年」が入っている商品を集めました(ハローキティの50周年の商品は入れていません)。55周年には、その年の見出しに載ったトミカプレミアム10周年の復刻商品も入っています。タカラトミー創業100周年の見出しに載ったチャンピオンレーサートミカも入れています。

${ANNIV.map(([k]) => {
	const rs = anniv.filter((r) => annivOf(r) === k);
	return rs.length ? `## ${k}(${rs.length}件)\n\n${bullets(rs.map(itemLine))}` : "";
}).filter(Boolean).join("\n\n")}

## 読むときの注意

ここに入れたのは、商品名か公式の見出しに周年の言葉がある商品だけです。記念の仕掛けがあっても、商品名に書かれていないものは入っていません。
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
