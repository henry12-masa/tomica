// トミカ名簿を組み立てる。build-catalog / find-kit / check-years が共通で使う。
// 出典: タカラトミー公式「トミカ 新製品情報」の月別ページ(data/catalog/official/YYMM.htm、2020年1月〜)。
//   取り直しは node scripts/catalog/fetch-official.mjs
// 1件の形:
//   { n: 商品名, no: 番号(通常トミカ・ドリームトミカなど、ないときは null), g: 区分slug, series: 公式の見出し,
//     ym: "YYYY-MM"(発売月), day: "YYYY-MM-DD" か "", price: 税込価格(円) か null, tax: "込"|"抜",
//     priceText: 公式の価格の書き方, replaces: 入れ替わる車(公式の記載、2022年12月から) か "",
//     action: 機能(公式の記載), first: 初回特別仕様の公式の注記 か "", mall: タカラトミーモールの商品コード か "",
//     src: "new/YYMM.htm"(載っていた月別ページ。延期でいくつかの月に載ったものは最後のページ) }
import { readFileSync, readdirSync, existsSync } from "node:fs";

const DIR = new URL("./official/", import.meta.url);

const nfkc = (s) => s.normalize("NFKC").replace(/\s+/g, " ").trim();
const ENTITIES = { amp: "&", nbsp: " ", lt: "<", gt: ">", quot: '"', apos: "'", rsquo: "'", lsquo: "'", rdquo: '"', ldquo: '"', reg: "®", copy: "©", trade: "™", times: "×", middot: "・", hellip: "…", ndash: "–", mdash: "—", uuml: "ü", ouml: "ö", auml: "ä", eacute: "é", egrave: "è" };
const decode = (s) => s
	.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
	.replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
	.replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m);
const text = (html) => nfkc(decode(html.replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, " ")));

// 区分(タクソノミー grade)。公式の見出しから決める
export const GROUPS = {
	regular: "トミカ(No.1〜120)",
	long: "ロングトミカ(No.121〜150)",
	premium: "トミカプレミアム",
	dream: "ドリームトミカ",
	character: "キャラクター(カーズ・ディズニー・トーマスなど)",
	world: "トミカワールド・ギフトセット",
	shop: "販売店・モールのオリジナル",
	other: "そのほか(ジョブレイバー・クロスレスキューなど)",
};

function groupOf(series, name, no) {
	const s = nfkc(series);
	if (/販売店|イベントオリジナル|タカラトミーモール/.test(s)) return "shop";
	if (/プレミアム|REBORN|custom works/i.test(s)) return "premium";
	if (/ドリーム/.test(s)) return "dream";
	if (/カーズ|ディズニー|トーマス|鬼滅|プロ野球|ガンダム|シンカリオン|びーくるずー|のりのりタイムズ|ドライブセーバー/.test(s)) return "character";
	if (/ワールド|ギフト|プラレール(ブロック|パッド)/.test(s)) return "world";
	if (/^トミカシリーズ$/.test(s) || ((/周年|予約対象|^その他$|トミカ ?その他|^$/.test(s)) && no != null && /^No\.\s?\d+/.test(name))) {
		// 「トミカシリーズ」の見出しの下にもドリームトミカ・セット・タウンが入る月がある
		if (/ドリームトミカ/.test(name)) return "dream";
		if (no != null && /^No\.\s?\d+/.test(name)) return no >= 121 ? "long" : "regular";
		if (/トーマス|ディズニー/.test(name)) return "character";
		return /^トミカシリーズ$/.test(s) ? "world" : "other";
	}
	if (/トミカプレミアム/.test(name)) return "premium";
	return "other";
}

/** 価格の書き方から 税込の円・発売月・発売日 を取り出す */
function parsePrice(raw, pageYm) {
	const t = nfkc(raw);
	// 延期は「2026年10月発売予定→2026年11月28日(土)発売予定」。矢印の後ろを使う
	const last = t.includes("→") ? t.slice(t.lastIndexOf("→") + 1) : t;
	const dm = last.match(/(20\d\d)年(\d{1,2})月(?:(\d{1,2})日)?/);
	const ym = dm ? `${dm[1]}-${dm[2].padStart(2, "0")}` : pageYm;
	const day = dm && dm[3] ? `${ym}-${dm[3].padStart(2, "0")}` : "";
	const pm = t.match(/([\d,]+)円\s*[(（]?税(込|抜)[)）]?/);
	return { ym, day, price: pm ? Number(pm[1].replace(/,/g, "")) : null, tax: pm ? pm[2] : "", moved: t.includes("→") };
}

/** 1ページを読む */
export function parsePage(html, file) {
	const yymm = file.replace(/\.htm$/, "");
	const pageYm = `20${yymm.slice(0, 2)}-${yymm.slice(2)}`;
	const items = [];
	let series = "";
	let cur = null;
	const re = /<h2 class="series-titles">([\s\S]*?)<\/h2>|<(?:p|h3) class="CarName">([\s\S]*?)<\/(?:p|h3)>|<p class="CarPrice">([\s\S]*?)<\/p>|<div class="mark-irekae[^"]*">([\s\S]*?)<\/div>|<p class="mark-action">([\s\S]*?)<\/p>|href="https:\/\/takaratomymall\.jp\/shop\/g\/g(\d+)\/?"[^>]*class="mallLink"|<(?:p|div) class="mark-(?:point|attention|copy)[^"]*">([\s\S]*?)<\/(?:p|div)>/g;
	for (const m of html.matchAll(re)) {
		if (m[1] != null) { series = text(m[1]); continue; }
		if (m[2] != null) {
			const name = text(m[2]);
			if (!name) continue;
			const no = name.match(/(?:^|ドリームトミカ\s?)No\.\s?(\d{1,3})(?!\d)/)?.[1];
			cur = { n: name, no: no ? Number(no) : null, series, prices: [], replaces: "", action: "", first: "", mall: "", src: `new/${file}` };
			items.push(cur);
			continue;
		}
		if (!cur) continue;
		if (m[3] != null) cur.prices.push(text(m[3]));
		else if (m[4] != null) cur.replaces = text(m[4]);
		else if (m[5] != null) cur.action = text(m[5]);
		else if (m[6] != null) cur.mall ||= m[6];
		else if (m[7] != null) {
			const t = text(m[7]);
			// 説明文の中の「初回…」の文だけを残す
			if (/初回特別仕様|初回版/.test(t) && !cur.first) cur.first = (t.match(/(※\s?)?初回[^。!！●]*[。!！]?/g) ?? []).join(" ").trim();
		}
	}
	return items.map((it) => {
		const priceText = it.prices.filter(Boolean).join(" ");
		const p = parsePrice(priceText, pageYm);
		// 価格の行が「→」だけの延期の書き方で、価格が別の行にあるときも priceText に含まれる
		return {
			n: it.n, no: it.no, g: groupOf(it.series, it.n, it.no), series: it.series,
			ym: p.ym, day: p.day, price: p.price, tax: p.tax, priceText, moved: p.moved,
			replaces: it.replaces, action: it.action, first: it.first, mall: it.mall, src: it.src, page: pageYm,
		};
	});
}

/** 名前の比較用キー */
export const nameKey = (s) => nfkc(s).toLowerCase().replace(/[\s・\-()（）]/g, "");

let cache;
export function loadRoster() {
	if (cache) return cache;
	if (!existsSync(DIR)) return (cache = []);
	const files = readdirSync(DIR).filter((f) => /^\d{4}\.htm$/.test(f)).sort();
	const byKey = new Map();
	for (const f of files) {
		for (const it of parsePage(readFileSync(new URL(f, DIR), "utf8"), f)) {
			// 延期の商品は前後の月のページに両方載る。モールの商品コード(なければ名前)で1件にまとめ、後のページを優先する
			const key = it.mall ? `m:${it.mall}` : `n:${nameKey(it.n)}`;
			const prev = byKey.get(key);
			if (prev) {
				// 入れ替え・初回の注記は、どちらかに書いてあれば残す
				it.replaces ||= prev.replaces;
				it.first ||= prev.first;
				it.action ||= prev.action;
				if (it.price == null) { it.price = prev.price; it.tax = prev.tax; }
			}
			byKey.set(key, it);
		}
	}
	cache = [...byKey.values()].sort((a, b) => a.ym.localeCompare(b.ym) || (a.no ?? 999) - (b.no ?? 999) || a.n.localeCompare(b.n, "ja"));
	return cache;
}

/** 公式の現行ラインナップ(data/catalog/lineup/*.htm、No.1〜150)。[{ no, n, action }] */
export function loadLineup() {
	const dir = new URL("./lineup/", import.meta.url);
	if (!existsSync(dir)) return [];
	const out = new Map();
	for (const f of readdirSync(dir).filter((f) => f.endsWith(".htm")).sort()) {
		const html = readFileSync(new URL(f, dir), "utf8");
		let cur = null;
		for (const m of html.matchAll(/<(?:p|h3) class="CarName[^"]*">([\s\S]*?)<\/(?:p|h3)>|<p class="mark-action">([\s\S]*?)<\/p>/g)) {
			if (m[1] != null) {
				const n = text(m[1]);
				const no = Number(n.match(/^No\.\s?(\d{1,3})/)?.[1]);
				cur = no ? { no, n, action: "" } : null;
				if (cur && !out.has(no)) out.set(no, cur);
			} else if (cur && !cur.action) cur.action = text(m[2]);
		}
	}
	return [...out.values()].sort((a, b) => a.no - b.no);
}
