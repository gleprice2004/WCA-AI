import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import { isWca, get } from '../worker/wca.js';
import { cite, ask, NONE } from '../worker/ai.js';

test('external sources are refused', async () => {
  for (const u of ['https://en.wikipedia.org/wiki/Cube', 'https://www.worldcubeassociation.org.evil.com/', 'http://www.worldcubeassociation.org/']) assert.equal(isWca(u), false);
  await assert.rejects(get('https://en.wikipedia.org/wiki/Cube'), /Blocked/);
});
test('unretrieved or uncited claims are dropped', () => {
  const s = [{ id: 'S1', url: 'https://www.worldcubeassociation.org/results/records' }];
  assert.equal(cite('{"claims":[{"text":"a","sources":["S9"]},{"text":"b"}]}', s).length, 0);
});
test('missing evidence gives an honest answer', async () => {
  assert.ok((await ask('Use Wikipedia to tell me about cats', [], {})).answer.startsWith(NONE));
});
test('AI failure falls back to data; API failure throws cleanly', async () => {
  globalThis.fetch = async () => Response.json({ world_records: {} });
  const r = await ask('world records', [], { AI: { run() { throw new Error(); } } });
  assert.ok(r.data);
  globalThis.fetch = async () => new Response('', { status: 429 });
  await assert.rejects(get('/api/v0/other'), /429/);
});
test('no secrets in frontend', () => {
  for (const f of fs.readdirSync('frontend')) assert.doesNotMatch(fs.readFileSync('frontend/' + f, 'utf8'), /api[_-]?token|Bearer |secret/i);
});
