/**
 * Amazonアソシエイトのトラッキングid。
 * TODO(ユーザー): このサイト専用のIDをアソシエイト・セントラルで作ったら差し替える。
 * それまでは共通タグ(遊び継ぐ・糸いろ・声優・加湿器と同じ)。
 */
export const AMAZON_TAG = "hitomi0303-22";

export function amazonSearchUrl(query: string) {
	return `https://www.amazon.co.jp/s?k=${encodeURIComponent(query)}&tag=${AMAZON_TAG}`;
}

export interface AmazonLink {
	label: string;
	url: string;
}

/** 商品名から検索語を作る:括弧の中・初回特別仕様などの注記を外す */
export function cleanName(name: string) {
	return name
		.replace(/[(（][^)）]*[)）]/g, "")
		.replace(/\s+/g, " ")
		.trim();
}

/** 1件のAmazon検索リンク。販売店・モールのオリジナルは店でしか売らないのでリンクしない */
export function amazonForItem(it: { n: string; g: string }): string | null {
	if (it.g === "shop") return null;
	const q = cleanName(it.n);
	return amazonSearchUrl(/トミカ/.test(q) ? q : `トミカ ${q}`);
}

/** ガイドや一覧ページで出す道具・関連商品(検索リンクだけ。商品の良し悪しは書かない) */
export const TOOLS: AmazonLink[] = [
	{ label: "トミカの収納ケースをAmazonで探す", url: amazonSearchUrl("トミカ 収納ケース") },
	{ label: "トミカのギフトセットをAmazonで探す", url: amazonSearchUrl("トミカ ギフトセット") },
	{ label: "トミカタウン・トミカワールドをAmazonで探す", url: amazonSearchUrl("トミカワールド トミカタウン") },
	{ label: "トミカプレミアムをAmazonで探す", url: amazonSearchUrl("トミカプレミアム") },
];
