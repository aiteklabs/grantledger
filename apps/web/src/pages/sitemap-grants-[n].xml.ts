import type { APIRoute } from "astro";
import { env } from "cloudflare:workers";
import { GRANTS_PER_SITEMAP, SITEMAP_GRANTS_WHERE, urlEntry, urlset, xmlResponse } from "~/lib/sitemap";
import { SITEMAP_TTL_S, cachedJson } from "~/lib/db";

export const prerender = false;

// Open and forthcoming calls with real text only. The other calls remain crawlable through listing pages.
export const GET: APIRoute = async ({ params }) => {
  const n = Number(params.n);
  if (!Number.isInteger(n) || n < 1) return new Response("Not found", { status: 404 });
  // lastmod is the publisher's update date or the day the call entered the ledger, never the last crawl.
  const rows = await cachedJson(`https://grantledger.cache/sitemap-grants-with-text/${n}`, SITEMAP_TTL_S, async () => {
    const r = await env.DB.prepare(`SELECT id, COALESCE(source_updated_at, first_seen_at) AS modified FROM grants WHERE ${SITEMAP_GRANTS_WHERE} ORDER BY id LIMIT ? OFFSET ?`).bind(GRANTS_PER_SITEMAP, (n - 1) * GRANTS_PER_SITEMAP).all<{ id: string; modified: string }>();
    return r.results;
  });
  if (rows.length === 0) return new Response("Not found", { status: 404 });
  const entries = rows.map((r) => urlEntry(env.SITE_URL, `/grants/${encodeURI(r.id)}`, r.modified.slice(0, 10)));
  return xmlResponse(urlset(entries.join("")));
};
