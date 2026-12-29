const hd = (r, k) => String((typeof r.headers.get === 'function' ? r.headers.get(k) : r.headers[k]) || '');
export function challenged(r, csp) {
  if (!r || !r.headers) return false;
  if (hd(r, 'cf-mitigated').trim().toLowerCase() === 'challenge') return true;
  return r.status === 403 && /^cloudflare$/i.test(hd(r, 'server').trim()) && (!csp || hd(r, 'content-security-policy') !== csp)
    && /\/cdn-cgi\/challenge-platform\//.test(String(r.body || ''));
}

export function said(r) {
  return [['cf-mitigated', hd(r, 'cf-mitigated')], ['server', hd(r, 'server')], ['cf-ray', hd(r, 'cf-ray')]].filter(([, v]) => v).map(([k, v]) => k + ': ' + v).join(', ') || 'no Cloudflare marker';
}
