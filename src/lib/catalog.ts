import { env } from "cloudflare:workers";

/** 名簿の1件(scripts/build-catalog.mjs の slim) */
export interface Item {
	n: string;
	no: number | null;
	g: string;
	/** 公式ページの見出し */
	s: string;
	/** 発売月 YYYY-MM */
	ym: string;
	/** 発売日 YYYY-MM-DD(公式に日付があるものだけ) */
	day: string;
	price: number | null;
	tax: "込" | "抜" | "";
	/** 入れ替わる車(公式の記載) */
	rep?: string;
	act?: string;
	/** 初回特別仕様・初回版の公式の注記 */
	first?: string;
	mall?: string;
	/** 載っていた公式の月別ページ new/YYMM.htm */
	src: string;
}

export interface GroupInfo {
	slug: string;
	label: string;
	count: number;
	years: Array<[number, number]>;
}

export interface CatalogIndex {
	updated: string;
	total: number;
	first: string;
	last: string;
	withReplaces: number;
	lineup: number;
	/** [YYYY-MM, 件数, 通常・ロングの件数] */
	months: Array<[string, number, number]>;
	groups: GroupInfo[];
}

export interface NumberEntry {
	no: number;
	current: { n: string; act?: string } | null;
	history: Array<{ n: string; ym: string; day: string; rep?: string; first?: string; src: string }>;
}

/** public/catalog-data/ のJSONを、Workerのバンドルに含めずに静的アセットから読む */
async function readAsset<T>(path: string, origin: string): Promise<T | null> {
	const assets = (env as unknown as { ASSETS?: { fetch: (r: Request) => Promise<Response> } }).ASSETS;
	const url = new URL(`/catalog-data/${path}`, origin);
	const res = assets ? await assets.fetch(new Request(url)) : await fetch(url);
	if (!res.ok) return null;
	return (await res.json()) as T;
}

export const loadCatalogIndex = (origin: string) => readAsset<CatalogIndex>("index.json", origin);
export const loadMonth = (ym: string, origin: string) => readAsset<Item[]>(`month/${ym}.json`, origin);
export const loadGroupYear = (g: string, year: number, origin: string) => readAsset<Item[]>(`group/${g}/${year}.json`, origin);
export const loadNumbers = (origin: string) => readAsset<NumberEntry[]>("numbers.json", origin);
/** 検索用 [商品名, 発売月, 区分, 番号(なければ0)] */
export const loadSearch = (origin: string) => readAsset<Array<[string, string, string, number]>>("search.json", origin);

/** 公式の月別ページのURL */
export const officialUrl = (src: string) => `https://www.takaratomy.co.jp/products/tomica/${src}`;

/** "2026-11" → "2026年11月" */
export const ymLabel = (ym: string) => `${ym.slice(0, 4)}年${Number(ym.slice(5, 7))}月`;

/** 発売日の表示: 日付があれば「11月28日」、なければ「11月」 */
export function releaseLabel(it: { ym: string; day: string }) {
	if (it.day) return `${it.ym.slice(0, 4)}年${Number(it.day.slice(5, 7))}月${Number(it.day.slice(8, 10))}日`;
	return ymLabel(it.ym);
}

export function priceLabel(it: { price: number | null; tax: string }) {
	if (it.price == null) return "—";
	return `${it.price.toLocaleString("ja-JP")}円(税${it.tax || "込"})`;
}

/** 区分のバッジの色(区分ごとに1色、ブランド色とは別の控えめな色) */
export const GROUP_SHORT: Record<string, string> = {
	regular: "トミカ",
	long: "ロング",
	premium: "プレミアム",
	dream: "ドリーム",
	character: "キャラクター",
	world: "ワールド・セット",
	shop: "販売店・モール",
	other: "そのほか",
};

/** 検索用: 全角半角・大文字小文字・空白・ひらがなとカタカナの違いを無視して比べる */
export function normalizeForSearch(s: string) {
	return s
		.normalize("NFKC")
		.toLowerCase()
		.replace(/\s+/g, "")
		.replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));
}

/** 今日(日本時間)の YYYY-MM */
export function thisMonth() {
	return new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 7);
}

/** 今日(日本時間)の YYYY-MM-DD */
export function today() {
	return new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
}

type HistoryItem = NumberEntry["history"][number];
const same = (a: string, b: string) => a.normalize("NFKC").replace(/\s/g, "") === b.normalize("NFKC").replace(/\s/g, "");
const released = (h: HistoryItem) => (h.day ? h.day <= today() : h.ym < thisMonth());

/**
 * いまの車と、これから入れ替わる車。
 * 公式ラインナップは取得した日の車なので、そのあとに新製品情報の車が発売されていたら、そちらをいまの車にする。
 * was は、ラインナップに載っていた前の車(発売後にだけ入る)。
 */
export function numberStatus(e: NumberEntry): {
	current: { n: string; act?: string; since?: HistoryItem; was?: string } | null;
	next?: HistoryItem;
} {
	const last = e.history.at(-1);
	if (!e.current || !last || !last.rep || !same(last.rep, e.current.n)) return { current: e.current };
	if (released(last)) return { current: { n: last.n, since: last, was: e.current.n } };
	return { current: e.current, next: last };
}
