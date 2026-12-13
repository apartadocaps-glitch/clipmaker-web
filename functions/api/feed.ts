// Cloudflare Pages Function: trae noticias y tendencias (RSS) y las devuelve con CORS y caché de 30 min.
const PAISES: Record<string, { hl: string; gl: string; ceid: string }> = {
  CO: { hl: 'es-419', gl: 'CO', ceid: 'CO:es-419' },
  MX: { hl: 'es-419', gl: 'MX', ceid: 'MX:es-419' },
  AR: { hl: 'es-419', gl: 'AR', ceid: 'AR:es-419' },
  PE: { hl: 'es-419', gl: 'PE', ceid: 'PE:es-419' },
  VE: { hl: 'es-419', gl: 'VE', ceid: 'VE:es-419' },
  ES: { hl: 'es', gl: 'ES', ceid: 'ES:es' },
  US: { hl: 'es-419', gl: 'US', ceid: 'US:es-419' },
}

export const onRequestGet = async ({ request }: { request: Request }) => {
  const u = new URL(request.url)
  const pais = PAISES[u.searchParams.get('pais') ?? 'CO'] ? (u.searchParams.get('pais') ?? 'CO') : 'CO'
  const tipo = u.searchParams.get('tipo') === 'tendencias' ? 'tendencias' : 'noticias'
  const p = PAISES[pais]
  const src =
    tipo === 'tendencias'
      ? `https://trends.google.com/trending/rss?geo=${pais}`
      : `https://news.google.com/rss?hl=${p.hl}&gl=${p.gl}&ceid=${p.ceid}`
  const res = await fetch(src, {
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36', Accept: 'application/rss+xml,application/xml' },
    cf: { cacheTtl: 1800, cacheEverything: true },
  } as RequestInit)
  return new Response(await res.text(), {
    status: res.ok ? 200 : 502,
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=1800', 'Access-Control-Allow-Origin': '*' },
  })
}
