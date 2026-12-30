export const ORIGIN = 'https://www.worldcubeassociation.org';
export const isWca = u => { try { const x = new URL(u); return x.origin === ORIGIN && !x.username; } catch { return false; } };
const cache = new Map();

export async function get(path, env = {}) {
  const url = new URL(path, ORIGIN).href;
  if (!isWca(url)) throw new Error('Blocked source');
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < (Number(env.CACHE_SECONDS) || 3600) * 1000) return hit.value;
  try {
    const r = await fetch(url, { redirect: 'manual', headers: { Accept: 'application/json' } });
    if (!r.ok) throw new Error('WCA returned ' + r.status);
    const value = { data: await r.json(), at: new Date().toISOString() };
    if (cache.size > 200) cache.clear();
    cache.set(url, { at: Date.now(), value });
    return value;
  } catch (e) {
    if (hit) return { ...hit.value, stale: true };
    throw e;
  }
}
const q = encodeURIComponent;
const id = s => { if (!/^\d{4}[A-Z]{4}\d{2}$/.test(s)) throw new Error('Invalid WCA ID'); return s; };
// Each route: [API path, public page used as the citation]
export const routes = {
  records: () => ['/api/v0/records', '/results/records'],
  person: p => [`/api/v0/persons/${id(p)}`, `/persons/${p}`],
  results: p => [`/api/v0/persons/${id(p)}/results`, `/persons/${p}`],
  people: s => [`/api/v0/search/users?persons_table=true&q=${q(s)}`, `/persons?search=${q(s)}`],
  competitions: (s, country = '', when = '') => {
    const today = new Date().toISOString().slice(0, 10);
    const p = new URLSearchParams({ q: s });
    if (/^[A-Z]{2}$/.test(country)) p.set('country_iso2', country);
    if (when === 'upcoming') p.set('start', today);
    if (when === 'past') p.set('end', today);
    return [`/api/v0/competitions?${p}`, '/competitions'];
  },
  regulations: s => [`/api/v0/search/regulations?query=${q(s)}`, '/regulations/']
};
export async function lookup(type, args, env) {
  const [api, page] = routes[type](...args);
  return { ...(await get(api, env)), url: ORIGIN + page, type };
}
