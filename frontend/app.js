const $ = i => document.getElementById(i), W = 'https://www.worldcubeassociation.org';
const pages = { dashboard: 'Dashboard', assistant: 'AI Assistant', records: 'World Records', rankings: 'Rankings', people: 'Competitors', competitions: 'Competitions', events: 'Events', regulations: 'Regulations', about: 'About WCA' };
const EVENTS = { 333: '3x3x3', 222: '2x2x2', 444: '4x4x4', 555: '5x5x5', 666: '6x6x6', 777: '7x7x7', '333oh': '3x3 One-Handed', '333bf': '3x3 Blindfolded', '444bf': '4x4 Blindfolded', '555bf': '5x5 Blindfolded', '333fm': '3x3 Fewest Moves', '333mbf': '3x3 Multi-Blind', '333ft': '3x3 With Feet' };
let history = [], page;
const el = (tag, text = '', parent) => { const e = document.createElement(tag); e.textContent = text; parent?.append(e); return e; };
const link = (url, text, parent) => { if (String(url).startsWith(W + '/')) Object.assign(el('a', text, parent), { href: url, target: '_blank', rel: 'noopener' }); };
const card = () => { const c = el('div'); c.className = 'card'; $('out').prepend(c); return c; };
const time = (v, ev, avg) => v <= 0 ? 'none' : ev === '333mbf' ? 'see source' : ev === '333fm' ? String(avg ? v / 100 : v) : v < 6000 ? (v / 100).toFixed(2) : `${Math.floor(v / 6000)}:${(v % 6000 / 100).toFixed(2).padStart(5, '0')}`;
const table = (c, rows) => { const t = el('table', '', c); rows.forEach(r => { const tr = el('tr', '', t); r.forEach(x => el('td', String(x ?? ''), tr)); }); };
const api = async (path, opt) => { const r = await fetch(window.API + path, opt); const j = await r.json(); if (!r.ok) throw new Error(j.error); return j; };

function show(c, type, r) {
  const d = r.data;
  if (type === 'records') table(c, [['Event', 'Single', 'Average'], ...Object.entries(d.world_records).map(([k, v]) => [EVENTS[k] || k, time(v.single, k), time(v.average, k, true)])]);
  else if (type === 'people') (d.result || []).forEach(p => { const b = el('button', `${p.name} (${p.wca_id}, ${p.country_iso2})`, c); b.onclick = () => run('person', 'id=' + encodeURIComponent(p.wca_id)); });
  else if (type === 'person') {
    el('h3', d.person.name, c); el('p', `Competitions: ${d.competition_count}`, c);
    table(c, [['Event', 'Single', 'World rank', 'Average', 'World rank'], ...Object.entries(d.personal_records).map(([k, v]) => [EVENTS[k] || k, time(v.single?.best, k), v.single?.world_rank, time(v.average?.best, k, true), v.average?.world_rank])]);
    const b = el('button', 'Show official results', c); b.onclick = () => run('results', 'id=' + d.person.wca_id);
  } else if (type === 'results') table(c, [['Competition', 'Event', 'Place', 'Best', 'Average'], ...d.slice(-100).reverse().map(x => [x.competition_id, EVENTS[x.event_id] || x.event_id, x.pos, time(x.best, x.event_id), time(x.average, x.event_id, true)])]);
  else if (type === 'competitions') d.forEach(x => { const p = el('p', `${x.name}: ${x.start_date}, ${x.city}. Events: ${(x.event_ids || []).join(', ')} `, c); link(`${W}/competitions/${encodeURIComponent(x.id)}`, 'Official page', p); });
  else (d.result || []).slice(0, 15).forEach(x => { el('h4', 'Official text, ' + x.id, c); el('p', new DOMParser().parseFromString(x.content_html || '', 'text/html').body.textContent, c); link(`${W}/regulations/#${encodeURIComponent(x.id)}`, 'Read regulation', c); });
  if (!c.childNodes.length) el('p', 'No matching WCA data.', c);
  const f = el('p', `Retrieved ${new Date(r.at).toLocaleString()}${r.stale ? ' (saved copy, WCA unreachable)' : ''}. `, c); link(r.url, 'WCA source', f);
}
async function run(type, query = '') {
  const c = card(); c.textContent = 'Loading…';
  try { const r = await api(`/${type}?${query}`); c.textContent = ''; show(c, type, r); }
  catch (e) { c.textContent = e.message + ' Try again shortly.'; }
}
async function chat(question) {
  const c = card(); el('b', question, c); const status = el('p', 'Checking WCA sources…', c);
  try {
    const r = await api('/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question, history }) });
    history.push(question); status.textContent = r.answer;
    r.claims.forEach(x => { const p = el('p', x.text + ' ', c); x.urls.forEach(u => link(u, 'WCA source', p)); });
    if (r.data) { el('pre', JSON.stringify(r.data, null, 1).slice(0, 3000), c); link(r.source, 'WCA source', c); }
    if (r.retrievedAt) el('p', 'Retrieved ' + new Date(r.retrievedAt).toLocaleString(), c);
    const text = [question, r.answer, ...r.claims.map(x => `${x.text} ${x.urls.join(' ')}`)].join('\n');
    el('button', 'Copy answer', c).onclick = () => navigator.clipboard.writeText(text);
  } catch (e) { status.textContent = e.message; }
}
function route() {
  page = pages[location.hash.slice(1)] ? location.hash.slice(1) : 'dashboard';
  $('title').textContent = page === 'dashboard' ? 'Welcome to WCA AI' : pages[page];
  [...$('nav').children].forEach(a => a.className = a.hash === '#' + page ? 'on' : '');
  $('out').textContent = $('tools').textContent = $('q').value = '';
  $('form').hidden = ['records', 'rankings', 'events', 'about'].includes(page);
  $('when').hidden = $('country').hidden = page !== 'competitions';
  $('q').placeholder = { people: 'Name or WCA ID', competitions: 'Competition name', regulations: 'Search regulations' }[page] || 'Ask about the WCA';
  $('go').textContent = ['dashboard', 'assistant'].includes(page) ? 'Ask' : 'Search';
  if (page === 'records') run('records');
  if (page === 'dashboard') { run('competitions', 'when=upcoming'); run('records'); }
  if (page === 'assistant') {
    ['What are the current world records?', 'Upcoming competitions in Switzerland', 'What is the rule about inspection?'].forEach(s => el('button', s, $('tools')).onclick = () => chat(s));
    el('button', 'New conversation', $('tools')).onclick = () => { history = []; $('out').textContent = ''; };
  }
  if (page === 'events') Object.entries(EVENTS).forEach(([k, n]) => { const c = card(); el('b', n + ' ', c); link(`${W}/results/rankings/${k}/single`, 'Official rankings', c); });
  if (page === 'rankings') Object.entries(EVENTS).forEach(([k, n]) => { const c = card(); el('b', n + ' ', c); ['single', 'average'].forEach(t => { link(`${W}/results/rankings/${k}/${t}`, t, c); c.append(' '); }); });
  if (page === 'about') link(W + '/about', 'Read about the WCA on its official site', card());
}
$('form').onsubmit = e => {
  e.preventDefault(); const v = $('q').value.trim();
  if (page === 'competitions') return run(page, new URLSearchParams({ q: v, country: $('country').value.toUpperCase(), when: $('when').value }));
  if (!v) return;
  if (page === 'people') return /^\d{4}[a-z]{4}\d{2}$/i.test(v) ? run('person', 'id=' + v.toUpperCase()) : run(page, 'q=' + encodeURIComponent(v));
  if (page === 'regulations') return run(page, 'q=' + encodeURIComponent(v));
  chat(v);
};
$('theme').onclick = () => document.documentElement.classList.toggle('light');
Object.entries(pages).forEach(([k, v]) => el('a', v, $('nav')).href = '#' + k);
onhashchange = route; route();
