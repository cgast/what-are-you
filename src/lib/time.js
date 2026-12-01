// Time formatting for server-rendered views (UTC, no client-side script needed).

export const formatUtc = (ms) => `${new Date(ms).toISOString().slice(0, 16).replace('T', ' ')} UTC`;

export function formatDuration(ms) {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h} h`;
  return `${Math.round(h / 24)} days`;
}

export const formatAgo = (ms, now = Date.now()) => (now - ms < 60_000 ? 'just now' : `${formatDuration(now - ms)} ago`);
