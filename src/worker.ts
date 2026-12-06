import handler, { createScheduledHandler, PluginBridge } from "@emdash-cms/cloudflare/worker";

export { PluginBridge };

// EmDash の robots.txt とサイトマップの目次には、名簿のページのサイトマップ(sitemap-catalog.xml)が入らない。
// 検索エンジンが名簿のページ(月別・番号ごと・区分別)を見つけられるように、ここで足す。
const CATALOG_SITEMAP = "/sitemap-catalog.xml";

// 本文を変えるので、長さ(Content-Length)は付け直させる
const remake = (body: string, res: Response) => {
	const headers = new Headers(res.headers);
	headers.delete("Content-Length");
	return new Response(body, { status: res.status, statusText: res.statusText, headers });
};

async function addCatalogSitemap(request: Request, res: Response): Promise<Response> {
	const { pathname, origin } = new URL(request.url);
	if (request.method !== "GET" || !res.ok) return res;
	const loc = `${origin}${CATALOG_SITEMAP}`;
	if (pathname === "/robots.txt") {
		const text = await res.text();
		if (text.includes(loc)) return remake(text, res);
		return remake(`${text.trimEnd()}\nSitemap: ${loc}\n`, res);
	}
	if (pathname === "/sitemap.xml") {
		const xml = await res.text();
		if (xml.includes(loc) || !xml.includes("</sitemapindex>")) return remake(xml, res);
		return remake(xml.replace("</sitemapindex>", `  <sitemap>\n    <loc>${loc}</loc>\n  </sitemap>\n</sitemapindex>`), res);
	}
	return res;
}

export default {
	...handler,
	async fetch(request, env, ctx) {
		const res = await handler.fetch!(request, env, ctx);
		return addCatalogSitemap(request, res);
	},
	scheduled: createScheduledHandler(),
} satisfies ExportedHandler;
