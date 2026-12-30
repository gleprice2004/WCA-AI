import { lookup } from './wca.js';
import { ask } from './ai.js';
const hits = new Map();
export default {
  async fetch(req, env) {
    const headers = { 'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN, 'Access-Control-Allow-Headers': 'Content-Type', 'X-Content-Type-Options': 'nosniff' };
    const send = (body, status = 200) => Response.json(body, { status, headers });
    if (req.method === 'OPTIONS') return new Response(null, { headers });
    const origin = req.headers.get('Origin');
    if (origin && origin !== env.ALLOWED_ORIGIN) return send({ error: 'Origin not allowed' }, 403);
    const key = (req.headers.get('CF-Connecting-IP') || '') + Math.floor(Date.now() / 60000);
    if (hits.size > 5000) hits.clear();
    hits.set(key, (hits.get(key) || 0) + 1);
    if (hits.get(key) > 30) return send({ error: 'Too many requests. Wait a minute.' }, 429);
    const u = new URL(req.url);
    const g = n => (u.searchParams.get(n) || '').slice(0, 80);
    try {
      if (u.pathname === '/ask' && req.method === 'POST') {
        const b = await req.json();
        if (typeof b.question !== 'string' || !b.question.trim() || b.question.length > 300) return send({ error: 'Ask a question of up to 300 characters.' }, 400);
        const history = Array.isArray(b.history) ? b.history.slice(-6).map(x => String(x).slice(0, 300)) : [];
        return send(await ask(b.question, history, env));
      }
      const args = { records: [], person: [g('id')], results: [g('id')], people: [g('q')], competitions: [g('q'), g('country'), g('when')], regulations: [g('q')] };
      const type = u.pathname.slice(1);
      if (!Object.hasOwn(args, type)) return send({ error: 'Not found' }, 404);
      return send(await lookup(type, args[type], env));
    } catch (e) {
      return send({ error: 'Could not retrieve WCA data: ' + e.message }, 502);
    }
  }
};
