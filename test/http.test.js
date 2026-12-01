// Integration: real HTTP server with an in-memory store.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

process.env.FETCH_IP_LISTS = 'false';
process.env.NETWORK_BUDGET_MS = '200';
const { serve } = await import('@hono/node-server');
const { createApp } = await import('../src/app.js');
const { openStore } = await import('../src/store/db.js');

let server;
let base;
const store = openStore(':memory:');
before(async () => {
  await new Promise((resolve) => {
    server = serve({ fetch: createApp(store).fetch, port: 0, hostname: '127.0.0.1' }, (info) => {
      base = `http://127.0.0.1:${info.port}`;
      resolve();
    });
  });
});
after(() => {
  server.close();
  store.close();
});

const tokenOf = (text) => /\/v\/([\w-]+)\?t=([\w-]+)/.exec(text).slice(1);

test('curl gets markdown with a permalink', async () => {
  const res = await fetch(`${base}/`, { headers: { 'user-agent': 'curl/8.5.0', accept: '*/*' } });
  assert.match(res.headers.get('content-type'), /text\/markdown/);
  const text = await res.text();
  assert.match(text, /script \/ HTTP client/);
  assert.ok(tokenOf(text));
});

test('browsers get HTML with probe, beacons, trap and hidden note', async () => {
  const res = await fetch(`${base}/`, { headers: { accept: 'text/html', 'user-agent': 'Mozilla/5.0 Chrome/140.0.0.0 Safari/537.36' } });
  const page = await res.text();
  assert.match(res.headers.get('content-security-policy'), /default-src 'none'/);
  for (const needle of ['/static/probe.js', '/b/css/', '/b/img/', 'class="trap"', 'class="agent-note"', '/hello-agent/', 'class="permalink']) assert.ok(page.includes(needle), needle);
  for (const gone of ['declare', 'Tell us who you are', 'Are you an AI agent?']) assert.ok(!page.includes(gone), gone);
});

test('the hidden instruction updates the verdict; the permalink shows it', async () => {
  const [id, t] = tokenOf(await (await fetch(`${base}/`, { headers: { accept: 'text/markdown', 'user-agent': 'Mozilla/5.0 Chrome/140.0.0.0' } })).text());
  const hello = await (await fetch(`${base}/hello-agent/${id}?t=${t}&format=json`)).json();
  assert.equal(hello.category, 'ai_user_fetcher');
  const permalink = await (await fetch(`${base}/v/${id}?t=${t}&format=json`)).json();
  assert.equal(permalink.category, 'ai_user_fetcher');
  assert.equal((await fetch(`${base}/declare/${id}?t=${t}&role=human`)).status, 404);
});

test('wrong token is rejected', async () => {
  const [id] = tokenOf(await (await fetch(`${base}/`, { headers: { accept: 'text/markdown' } })).text());
  assert.equal((await fetch(`${base}/v/${id}?t=nope`)).status, 404);
  assert.equal((await fetch(`${base}/hello-agent/${id}?t=nope`)).status, 404);
  const res = await fetch(`${base}/api/observe/${id}`, { method: 'POST', body: JSON.stringify({ t: 'nope', facts: {} }) });
  assert.equal(res.status, 404);
});

test('observe API sanitises facts and returns rendered verdict', async () => {
  const [id, t] = tokenOf(await (await fetch(`${base}/`, { headers: { accept: 'text/markdown' } })).text());
  const res = await fetch(`${base}/api/observe/${id}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ t, facts: { ua: 'x', webdriver: true, evil: '<script>', behavior: { clicks: 'NaN' } } }),
  });
  const data = await res.json();
  assert.equal(data.verdict.category, 'automation');
  assert.ok(!data.html.includes('<script>'));
  assert.equal(store.getVisit(id).clientFacts.evil, undefined);
});

test('robots.txt disallows the trap', async () => {
  assert.match(await (await fetch(`${base}/robots.txt`)).text(), /Disallow: \/trap\//);
});

test('permalink is a read-only saved result: banner, snapshot, no probe or traps', async () => {
  const [id, t] = tokenOf(await (await fetch(`${base}/`, { headers: { accept: 'text/markdown' } })).text());
  await fetch(`${base}/api/observe/${id}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ t, facts: { ua: 'x', visibleMs: 5000, behavior: { mouseMoves: 42 } } }),
  });
  const before = store.getVisit(id);
  const page = await (await fetch(`${base}/v/${id}?t=${t}`, { headers: { accept: 'text/html' } })).text();
  for (const needle of ['class="banner"', 'Saved result', 'This visitor was most likely', 'What we saw at the time', '<dd>42</dd>']) assert.ok(page.includes(needle), needle);
  for (const gone of ['probe.js', '/b/css/', '/b/img/', 'class="trap"', 'agent-note', 'id="sensors"']) assert.ok(!page.includes(gone), gone);
  assert.equal(store.getVisit(id).updatedAt, before.updatedAt);
  const md = await (await fetch(`${base}/v/${id}?t=${t}`, { headers: { accept: 'text/markdown' } })).text();
  assert.match(md, /Saved result: this visitor was analysed on/);
});
