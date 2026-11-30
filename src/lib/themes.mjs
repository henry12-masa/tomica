// 商品名で車を分ける表(当サイトの分け方で、公式の分類ではない)。
// 特集の本文(data/features.mjs)と、名簿のページの「関連する特集」の両方が使う。
// 表を変えたら、特集の本文も作り直して本番DBに反映すること。

export const noName = (n) => n.replace(/^No\.\d+\s*/, "");
const tableOf = (table) => (n) => table.find(([, re]) => re.test(n))?.[0];

// パトカー・消防車・救急車など
export const EMERGENCY = [
	["パトロールカー", /パトロ.ルカー|パトカー|警察/],
	["消防車・救急車・救助の車", /消防|救急|アンビュランス|はしご|救助|スクラムフォース/],
	["海上保安庁・自衛隊", /海上保安|自衛隊/],
];
export const emergencyOf = tableOf(EMERGENCY);

// 国産メーカー(商品名にメーカー名が入っている車だけ)
export const MAKERS_JP = [
	["トヨタ", /トヨタ/], ["レクサス", /レクサス/], ["日産", /日産|NISSAN/], ["ホンダ", /ホンダ|Honda/], ["マツダ", /マツダ/],
	["スバル", /スバル|SUBARU/], ["スズキ", /スズキ/], ["ダイハツ", /ダイハツ/], ["三菱", /三菱(?!ふそう)/], ["光岡", /光岡/],
	["いすゞ", /いすゞ/], ["日野", /日野/], ["UDトラックス", /UDトラックス/], ["三菱ふそう", /三菱ふそう/],
];
// 日野のトレーラーに日産のコンテナを積んだ車のように、2社の名前が入る車は、商品名で先に出てくる会社に入れる
export const makerJp = (n) => MAKERS_JP.map(([label, re]) => [label, noName(n).search(re)]).filter(([, i]) => i >= 0).sort((a, b) => a[1] - b[1])[0]?.[0];
export const MAKERS_INT = [
	["フェラーリ", /フェラーリ/], ["ランボルギーニ", /ランボルギーニ/], ["メルセデス", /メルセデス/], ["BMW", /BMW/], ["アウディ", /アウディ/],
	["ポルシェ", /ポルシェ/], ["アストンマーティン", /アストンマーティン/], ["ブガッティ", /ブガッティ/], ["ロータス", /ロータス/], ["ミニ", /ミニクーパー|MINI/],
	["フィアット", /フィアット/], ["ボルボ", /ボルボ/], ["ジープ", /ジープ/], ["フォード", /フォード/], ["シボレー", /シボレー/], ["ハマー", /ハマー/], ["テスラ", /テスラ/],
];
export const makerInt = tableOf(MAKERS_INT);

// 乗り物の種類
export const RIDES = [
	["バス", /(?<!キャン)バス|エルガ|ポンチョ|シターロ|コースター/],
	["電車・きかんしゃ", /電車|江ノ電|電鉄|きかんしゃ/],
	["ヘリコプター・飛行機", /ヘリ|スーパーピューマ|ジェット/],
	["船", /巡視船/],
	["バイク", /白バイ|ハンターカブ|スーパーカブ|CB1000F|KATANA|二輪/],
];
export const rideOf = (n) => /輸送車|搬送車/.test(n) ? undefined : tableOf(RIDES)(n);

// はたらく車(パトカーなどと、バス・電車などは除く)
export const WORK = [
	["建設機械・農業機械・フォークリフト", /日立建機|コマツ|コベルコ|ショベル|ブルドーザ|(?<!カ)ローラ|クレーン|リジッドダンプ|ロックドリル|ボルティンガー|ヤンマー|トラクター|ジェネオ|アスタコ/],
	["トラック・トレーラー", /トラック|トレーラ|ダンプカー|ミキサー|タンクローリー|運搬車|輸送車|搬送車|キャリアカー|配送|集配|郵便車|清掃車|散水車|ポンプ車|レッカー|標識車|軌陸車|点検車|散布車|スーパーグレート|プロフィア|ギガ|エルフ/],
];
export const workOf = (n) => emergencyOf(n) || rideOf(n) ? undefined : tableOf(WORK)(n);

// 特集の題名(リンクの文字)。slug は data/features.mjs の特集と合わせる
export const FEATURE_LABELS = {
	"number-system": "トミカの番号と入れ替わり",
	"price-history": "トミカの値段の移り変わり",
	"long-tomica": "ロングトミカの新車",
	"emergency-vehicles": "パトカー・消防車・救急車のトミカ",
	"working-vehicles": "はたらく車のトミカ",
	"rides-other": "バス・電車・ヘリコプター・船・バイクのトミカ",
	"makers-japan": "メーカー別に見るトミカ(国産車)",
	"makers-import": "外国車のトミカ",
	"tomica-premium": "トミカプレミアムの新製品",
	"dream-tomica": "ドリームトミカの新製品",
	"character-tomica": "キャラクタートミカ",
	"tomica-world": "トミカワールド・ギフトセット",
	"transforming-series": "ジョブレイバーなど変形・合体するトミカ",
	"shop-original": "販売店・モールのオリジナルトミカ",
	"new-year-tomica": "お正月のトミカ",
	"anniversary-tomica": "トミカの周年記念の商品",
};
// 年ごとの新車の特集がある年
export const NEW_CAR_YEARS = [2020, 2021, 2022, 2023, 2024, 2025, 2026];
const yearFeature = (y) => NEW_CAR_YEARS.includes(Number(y)) ? [`new-cars-${y}`, `${y}年に出たトミカの新車`] : null;

/** 番号つきの車の名前と発売年から、関連する特集 [slug, 題名] を出す */
export function featuresForCars(cars, no) {
	const out = new Map();
	const add = (slug, label = FEATURE_LABELS[slug]) => { if (slug && !out.has(slug)) out.set(slug, label); };
	for (const { n } of cars) {
		if (emergencyOf(n)) add("emergency-vehicles");
		if (workOf(n)) add("working-vehicles");
		if (rideOf(n)) add("rides-other");
		if (makerJp(n)) add("makers-japan");
		if (makerInt(n)) add("makers-import");
	}
	if (no >= 121) add("long-tomica");
	for (const y of [...new Set(cars.map((c) => c.ym?.slice(0, 4)).filter(Boolean))].sort().reverse()) {
		const f = yearFeature(y);
		if (f) add(...f);
	}
	add("number-system");
	return [...out];
}

/** 区分(名簿の group)に合う特集 */
export const GROUP_FEATURES = {
	regular: ["number-system", "price-history"],
	long: ["long-tomica", "price-history"],
	premium: ["tomica-premium"],
	dream: ["dream-tomica"],
	character: ["character-tomica"],
	world: ["tomica-world"],
	shop: ["shop-original", "new-year-tomica"],
	other: ["transforming-series", "anniversary-tomica", "new-year-tomica"],
};
export const yearFeatureOf = yearFeature;

/** 番号のない商品(プレミアム・ドリーム・販売店など)から、関連する特集を出す。区分は名簿の g */
export function featuresForItems(items) {
	const out = new Map();
	const add = (slug) => { if (!out.has(slug)) out.set(slug, FEATURE_LABELS[slug]); };
	for (const it of items) {
		const one = { premium: "tomica-premium", dream: "dream-tomica", character: "character-tomica", world: "tomica-world", shop: "shop-original" }[it.g];
		if (one) add(one);
		// 名簿のページのデータでは見出しは s、data/catalog/roster.mjs では series
		const text = `${it.n} ${it.s ?? it.series ?? ""}`;
		if (/ジョブレイバー|アースグランナー|クロスレスキュー/.test(text)) add("transforming-series");
		if (!/ハローキティ\d+周年/.test(it.n) && /50周年|55周年|100周年|チャンピオンレーサー/.test(text)) add("anniversary-tomica");
		if (/^\S*福\S*トミカ$/.test(it.n) ||(it.g === "shop" && /-01-01$/.test(it.day ?? ""))) add("new-year-tomica");
	}
	return [...out];
}
