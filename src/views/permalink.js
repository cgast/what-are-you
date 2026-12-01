// Read-only view of a stored visit (the permalink). No probe, beacons or traps: viewing a saved
// result must never add evidence to it.

import { html } from '../lib/html.js';
import { formatAgo, formatDuration, formatUtc } from '../lib/time.js';
import { layout } from './layout.js';
import { renderVerdict } from './verdict.js';

const yes = (ok, label, detail = '') => html`<li class="${ok ? 'did' : 'didnt'}"><span aria-hidden="true">${ok ? '✓' : '✗'}</span> ${label}${detail ? html` <span class="muted">${detail}</span>` : ''}</li>`;

function loadingChecklist(visit) {
  const at = Object.fromEntries(visit.events.map((e) => [e.type, e.at]));
  const after = (type) => (at[type] ? `after ${formatDuration(at[type] - visit.createdAt)}` : '');
  const ranJs = Boolean(visit.clientFacts);
  return html`<ul class="checklist">
    ${yes(true, 'Fetched the HTML')}
    ${yes(Boolean(at.css), 'Loaded the stylesheet', after('css'))}
    ${yes(Boolean(at.img), 'Loaded images', after('img'))}
    ${yes(ranJs, 'Ran JavaScript')}
    ${at.hidden_link ? yes(true, 'Followed the invisible link', after('hidden_link')) : ''}
    ${at.hidden_instruction ? yes(true, 'Followed the hidden instruction for AI agents', after('hidden_instruction')) : ''}
  </ul>`;
}

function behaviourGrid(c) {
  const b = c.behavior || {};
  const n = (v) => v ?? 0;
  const cells = [
    ['Mouse moves', n(b.mouseMoves)],
    ['Strokes (straight)', `${n(b.strokes)} (${n(b.straightStrokes)})`],
    ['Clicks (no prior move)', `${n(b.clicks)} (${n(b.clicksWithoutMove)})`],
    ['Keys / pastes', `${n(b.keys)} / ${n(b.pastes)}`],
    ['Wheel / scroll / touch', `${n(b.wheels)} / ${n(b.scrolls)} / ${n(b.touches)}`],
    ['Synthetic events', n(b.untrusted)],
    ['Visible for', formatDuration(c.visibleMs || 0)],
  ];
  return html`<dl class="sensors">${cells.map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>`;
}

function environment(visit) {
  const r = visit.requestFacts;
  const c = visit.clientFacts;
  const wba = r.webBotAuth;
  const rows = [
    ['User-Agent', r.ua || '(none)'],
    ['Accept-Language', r.headers?.['accept-language']],
    ['Network', r.network?.rdnsDomain && `${r.network.rdnsDomain}${r.network.kind ? ` (${r.network.kind})` : ''}`],
    ['Web Bot Auth', wba?.present ? (wba.verified ? `valid signature from ${wba.agentUri}` : `invalid: ${wba.error}`) : null],
    ['Viewport / screen', c?.window?.inner && `${c.window.inner.join('×')} / ${(c.window.screen || []).join('×')} @${c.window.dpr ?? 1}x`],
    ['Languages', c?.languages?.length ? c.languages.join(', ') : null],
    ['Time zone', c?.tz],
    ['Graphics', c?.webgl?.renderer],
  ].filter(([, v]) => v);
  return html`<dl class="facts">${rows.map(([k, v]) => html`<dt>${k}</dt><dd>${v}</dd>`)}</dl>`;
}

export function permalinkPage({ visit, verdict, base }) {
  const observed = visit.updatedAt - visit.createdAt;
  const body = html`
  <aside class="banner" role="note">
    <p><strong>Saved result.</strong> This visitor was analysed on <time datetime="${new Date(visit.createdAt).toISOString()}">${formatUtc(visit.createdAt)}</time>
      (${formatAgo(visit.createdAt)}). Nothing on this page is measured live.</p>
    <a class="banner-action" href="${base}/">Analyse me now →</a>
  </aside>

  <section class="card verdict">${renderVerdict(verdict, { historic: true })}</section>

  <section class="card">
    <h2>What we saw at the time</h2>
    <p class="muted">Observed for ${formatDuration(observed)}, from ${formatUtc(visit.createdAt)} to ${formatUtc(visit.updatedAt)}.</p>
    <h3>Loading</h3>
    ${loadingChecklist(visit)}
    <h3>Behaviour</h3>
    ${visit.clientFacts ? behaviourGrid(visit.clientFacts) : html`<p class="muted">JavaScript never ran, so there is no behaviour to show. That is a clue in itself.</p>`}
    <h3>Environment</h3>
    ${environment(visit)}
  </section>`;

  return layout({ title: 'Saved result · What are you?', body });
}
