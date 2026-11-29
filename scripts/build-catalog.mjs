// トミカ名簿(data/catalog/roster.mjs)を、サイトが読む形に分けて public/catalog-data/ に書き出す。
//   index.json            更新日・件数・月ごとの件数・区分ごとの年別の件数
//   month/YYYY-MM.json    その月に発売の商品(公式の月別ページの順)
//   group/<区分>/<年>.json その年の商品
//   numbers.json          No.1〜150: 現行の車(公式ラインナップ)と、2020年以降にその番号で出た車
//   search.json           検索用 [商品名, 発売月, 区分, 番号]
// 使い方: node scripts/build-catalog.mjs(公式ページの取り直しは scripts/catalog/fetch-official.mjs)
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { loadRoster, loadLineup, GROUPS } from "../data/catalog/roster.mjs";

const rows = loadRoster();
const lineup = loadLineup();
const TODAY = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const OUT = new URL("../public/catalog-data/", import.meta.url);
rmSync(OUT, { recursive: true, force: true });
for (const d of ["month", "group"]) mkdirSync(new URL(`${d}/`, OUT), { recursive: true });

const slim = (r) => ({
	n: r.n, no: r.no, g: r.g, s: r.series, ym: r.ym, day: r.day, price: r.price, tax: r.tax,
	rep: r.replaces || undefined, act: r.action || undefined, first: r.first || undefined, mall: r.mall || undefined, src: r.src,
});

// 月ごと
const months = new Map();
for (const r of rows) {
	if (!months.has(r.ym)) months.set(r.ym, []);
	months.get(r.ym).push(r);
}
const order = Object.keys(GROUPS);
for (const [ym, list] of months) {
	list.sort((a, b) => order.indexOf(a.g) - order.indexOf(b.g) || (a.no ?? 999) - (b.no ?? 999));
	writeFileSync(new URL(`month/${ym}.json`, OUT), JSON.stringify(list.map(slim)));
}

// 区分 × 年
const groups = [];
for (const g of order) {
	const list = rows.filter((r) => r.g === g);
	if (!list.length) continue;
	mkdirSync(new URL(`group/${g}/`, OUT), { recursive: true });
	const years = new Map();
	for (const r of list) {
		const y = r.ym.slice(0, 4);
		if (!years.has(y)) years.set(y, []);
		years.get(y).push(r);
	}
	for (const [y, ys] of years) writeFileSync(new URL(`group/${g}/${y}.json`, OUT), JSON.stringify(ys.map(slim)));
	groups.push({ slug: g, label: GROUPS[g], count: list.length, years: [...years].map(([y, ys]) => [Number(y), ys.length]).sort((a, b) => a[0] - b[0]) });
}

// 番号ごと(通常トミカ・ロングトミカ)
const numbered = rows.filter((r) => r.g === "regular" || r.g === "long");
const numbers = [];
for (let no = 1; no <= 150; no++) {
	const cur = lineup.find((l) => l.no === no);
	const history = numbered.filter((r) => r.no === no).map((r) => ({ n: r.n, ym: r.ym, day: r.day, rep: r.replaces || undefined, first: r.first || undefined, src: r.src }));
	numbers.push({ no, current: cur ? { n: cur.n, act: cur.action || undefined } : null, history });
}
writeFileSync(new URL("numbers.json", OUT), JSON.stringify(numbers));

writeFileSync(new URL("search.json", OUT), JSON.stringify(rows.map((r) => [r.n, r.ym, r.g, r.no ?? 0])));

const monthList = [...months].map(([ym, l]) => [ym, l.length, l.filter((r) => r.g === "regular" || r.g === "long").length]).sort((a, b) => a[0].localeCompare(b[0]));
writeFileSync(new URL("index.json", OUT), JSON.stringify({
	updated: TODAY, total: rows.length, first: monthList[0][0], last: monthList.at(-1)[0],
	withReplaces: rows.filter((r) => r.replaces).length, lineup: lineup.length, months: monthList, groups,
}));
console.log(`トミカ名簿: ${rows.length}件 / ${monthList.length}か月(${monthList[0][0]}〜${monthList.at(-1)[0]}) / 通常・ロング ${numbered.length}件 / 現行ラインナップ ${lineup.length}台`);
console.log(groups.map((g) => `${g.slug}:${g.count}`).join("  "));
