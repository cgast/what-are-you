// Plain-text/Markdown rendering for agents and command-line clients.

import { visitLinks } from './home.js';
import { formatAgo, formatUtc } from '../lib/time.js';
import { pct } from './verdict.js';

const signed = (n) => (n > 0 ? `+${n}` : String(n));
const clean = (s) => String(s).replace(/[\r\n]+/g, ' ');

export function verdictMarkdown({ visit, verdict, token, base, notice, historic = false }) {
  const links = visitLinks(base, visit, token);
  const evidence = verdict.signals
    .filter((s) => s.impact !== 0)
    .slice(0, 10)
    .map((s) => `- \`${signed(s.impact)}\` **${clean(s.label)}**: ${clean(s.observed)}`)
    .join('\n');
  const alternatives = verdict.alternatives.map((a) => `${a.label} (${pct(a.probability)})`).join(', ');

  return `# What are you?

${historic ? `> Saved result: this visitor was analysed on ${formatUtc(visit.createdAt)} (${formatAgo(visit.createdAt)}).\n\n` : ''}${notice ? `> ${clean(notice)}\n\n` : ''}**${historic ? 'This visitor was' : 'You are'} most likely ${verdict.label}** (${pct(verdict.confidence, verdict.decisive)} confident${verdict.decisive ? ', identity verified' : ''}).

${verdict.intent}${verdict.reason ? ` ${verdict.reason}` : ''}
${alternatives ? `\nCould also be: ${alternatives}.\n` : ''}
## Why we think so

${evidence || '- No strong evidence yet.'}

- Your verdict, kept at a private link: ${links.permalink}
- JSON: ${links.permalink}&format=json
- How this works: ${base}/about
`;
}
