import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const INDEXNOW_KEY = 'f4c8a9e2b7d14036958e2a1c6f3b0d94';
const RE_LOC = /<loc>\s*([^<\s]+)\s*<\/loc>/gi;

export function buildIndexNowPayload(sitemapXml, key = INDEXNOW_KEY) {
  const urlList = [];
  const seen = new Set();
  for (const m of String(sitemapXml || '').matchAll(RE_LOC)) {
    const raw = m[1];
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') throw new Error(`Unsupported protocol: ${raw}`);
    if (!seen.has(raw)) { seen.add(raw); urlList.push(raw); }
  }
  if (!urlList.length) throw new Error('No URLs found in sitemap.xml');
  const first = new URL(urlList[0]);
  for (const u of urlList) {
    if (new URL(u).host !== first.host) throw new Error(`Mismatched host: ${u}`);
  }
  const baseSeg = first.pathname.split('/').filter(Boolean)[0] || '';
  const keyLocation = `https://${first.host}${baseSeg ? '/' + baseSeg : ''}/${key}.txt`;
  return { host: first.host, key, keyLocation, urlList, baseSeg };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const sitemap = fs.readFileSync(path.join(process.cwd(), 'sitemap.xml'), 'utf8');
  const { baseSeg, ...body } = buildIndexNowPayload(sitemap);
  const res = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'content-type': 'application/json; charset=utf-8' },
    body: JSON.stringify(body),
  });
  console.log('IndexNow', body.host, baseSeg, 'urls:', body.urlList.length, 'HTTP', res.status);
  if (res.status >= 400) { console.error(await res.text()); process.exit(1); }
}
