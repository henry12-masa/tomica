// タカラトミー公式「トミカ 新製品情報」の月別ページ(new/YYMM.htm)を取得して data/catalog/official/ に保存する。
//   node scripts/catalog/fetch-official.mjs            まだ持っていない月と、直近3か月+先の月を取り直す
//   node scripts/catalog/fetch-official.mjs --all      全部取り直す
// 月別ページは2020年1月(2001.htm)から。2019年以前は404(2026-11-29確認)。1ページごとに1.5秒あける。
import { existsSync, mkdirSync, writeFileSync } from "node:fs";

const OUT = new URL("../../data/catalog/official/", import.meta.url);
const BASE = "https://www.takaratomy.co.jp/products/tomica/new/";
const all = process.argv.includes("--all");
mkdirSync(OUT, { recursive: true });

const now = new Date(Date.now() + 9 * 3600e3);
const months = [];
for (let y = 2020, m = 1; y * 12 + m <= now.getUTCFullYear() * 12 + now.getUTCMonth() + 1 + 4; m++) {
	if (m > 12) { m = 1; y++; }
	months.push(`${String(y).slice(2)}${String(m).padStart(2, "0")}`);
}
// 直近3か月より新しい月は、内容が書き足されるので毎回取り直す
const recent = new Set(months.slice(-7));

let got = 0, missing = [];
for (const ym of months) {
	const file = new URL(`${ym}.htm`, OUT);
	if (!all && existsSync(file) && !recent.has(ym)) continue;
	const res = await fetch(`${BASE}${ym}.htm`, { headers: { "User-Agent": "Mozilla/5.0 (compatible; catalog-builder)" } });
	if (res.ok) {
		writeFileSync(file, Buffer.from(await res.arrayBuffer()));
		got++;
	} else missing.push(`${ym}:${res.status}`);
	await new Promise((r) => setTimeout(r, 1500));
}
console.log(`月別ページ: 取得 ${got}ページ / 取れなかった月 ${missing.length ? missing.join(" ") : "なし"}`);

// 現行の商品ラインナップ(No.1〜150)。毎回取り直す
const LINEUP = new URL("../../data/catalog/lineup/", import.meta.url);
mkdirSync(LINEUP, { recursive: true });
const LBASE = "https://www.takaratomy.co.jp/products/tomica/lineup/regular/";
let lineupGot = 0;
for (const p of ["index", "021-040", "041-060", "061-080", "081-100", "101-120", "121-140", "141-150"]) {
	const res = await fetch(p === "index" ? LBASE : `${LBASE}${p}.htm`, { headers: { "User-Agent": "Mozilla/5.0 (compatible; catalog-builder)" } });
	if (res.ok) {
		writeFileSync(new URL(`${p}.htm`, LINEUP), Buffer.from(await res.arrayBuffer()));
		lineupGot++;
	} else console.log(`ラインナップ ${p}: ${res.status}`);
	await new Promise((r) => setTimeout(r, 1500));
}
console.log(`ラインナップ: ${lineupGot}/8ページ`);
