import type { APIRoute } from "astro";
import { loadCatalogIndex } from "../lib/catalog";

// EmDash のサイトマップに入らない固定ページと、名簿のページ(月別・番号別・区分別)
export const GET: APIRoute = async ({ url }) => {
	const index = await loadCatalogIndex(url.origin);
	const paths = ["/posts", "/monthly", "/number", "/catalog", "/guide"];
	for (const [ym] of index?.months ?? []) paths.push(`/monthly/${ym}`);
	for (let no = 1; no <= 150; no++) paths.push(`/number/${no}`);
	for (const g of index?.groups ?? []) paths.push(`/catalog/${g.slug}`);
	const lastmod = index?.updated ?? "";
	const body =
		`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
		paths.map((p) => `  <url><loc>${url.origin}${p}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}</url>`).join("\n") +
		`\n</urlset>\n`;
	return new Response(body, {
		headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" },
	});
};
