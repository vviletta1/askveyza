'use strict';
// Only the final page response is considered. Raw headers never enter a saved review.
const VeyzaProtections = (() => {
  const checks = [
    {id: 'https', label: 'Encrypted connection', fix: 'Please make this page open over HTTPS with a valid certificate.'},
    {id: 'hsts', label: 'HTTPS on return visits', fix: 'Please check whether this site can enable a positive Strict-Transport-Security policy on HTTPS.'},
    {id: 'nosniff', label: 'File type protection', fix: 'Please check the served file types and enable X-Content-Type-Options: nosniff.'},
    {id: 'frame', label: 'Control over who can frame this page', fix: 'Please check which sites need to embed this page and restrict other framing with an appropriate policy.'}
  ];
  const test = pass => pass ? 'passed' : 'review';
  function homepageAddress(input) {
    const invalid = () => new Error('Enter just your public website domain, such as yourbusiness.com.');
    if (typeof input !== 'string' || input.length > 300) throw invalid();
    const raw = input.trim();
    const domain = raw.replace(/^https?:\/\//i, '').replace(/\/$/, '');
    if (!domain || /[\s/\\@:?%#\[\]]/.test(domain)) throw invalid();
    const url = new URL((/^http:\/\//i.test(raw) ? 'http://' : 'https://') + domain);
    const host = url.hostname.replace(/\.$/, '');
    const labels = host.split('.');
    if (host.length > 253 || labels.length < 2 || !labels.every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label)) ||
        !/^[a-z]/i.test(labels.at(-1)) || /\.(?:local|localhost|internal|test|invalid|example|arpa|onion|home|lan)$/i.test(host)) throw invalid();
    url.hostname = host;
    return url.href;
  }
  function frame(headers) {
    const policies = String(headers['content-security-policy'] || '').split(',');
    let permissive = false, custom = false;
    for (const policy of policies) {
      const directive = policy.split(';').map(s => s.trim()).find(s => /^frame-ancestors(?:\s|$)/i.test(s));
      if (!directive) continue;
      const sources = directive.split(/\s+/).slice(1);
      if (sources.length === 1 && ["'none'", "'self'"].includes(sources[0])) return 'passed';
      if (sources.length && sources.every(s => s === "'self'" || /^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(s))) return 'passed';
      if (sources.includes('*') || sources.includes('https:') || sources.includes('http:')) permissive = true;
      else custom = true;
    }
    if (custom) return 'unknown';
    if (permissive) return 'review';
    return test(/^(deny|sameorigin)$/i.test(String(headers['x-frame-options'] || '').trim()));
  }
  function evaluate(url, headers) {
    const secure = new URL(url).protocol === 'https:';
    const results = {https: test(secure), hsts: 'unknown', nosniff: 'unknown', frame: 'unknown'};
    if (!headers) return results;
    const hsts = String(headers['strict-transport-security'] || '');
    const ages = hsts.split(';').map(s => s.trim()).filter(s => /^max-age\s*=/i.test(s));
    const age = ages.length === 1 && /^max-age\s*=\s*(?:"(\d+)"|(\d+))$/i.exec(ages[0]);
    results.hsts = test(secure && age && Number(age[1] || age[2]) > 0);
    results.nosniff = test(String(headers['x-content-type-options'] || '').trim().toLowerCase() === 'nosniff');
    results.frame = frame(headers);
    return results;
  }
  function valid(value) {
    return value && typeof value === 'object' && !Array.isArray(value) && checks.every(c => ['passed', 'review', 'unknown'].includes(value[c.id]));
  }
  function brief(page, when, sample = false) {
    const title = sample ? 'Fictional example — website protection checks' : 'Website protection checks';
    const statuses = {passed: 'Passed', review: 'Needs review', unknown: 'Couldn’t verify'};
    const lines = checks.map(c => {
      const status = page.protections?.[c.id] || 'unknown';
      return c.label + ' — ' + statuses[status] + (status === 'passed' ? '' : '. ' + c.fix);
    });
    return [title, page.url, 'Review date: ' + when.slice(0, 10), ...lines,
      'Scope: four public-page settings. Account security, payment systems and breach history are outside this review.'].join('\n');
  }
  return {checks, evaluate, valid, brief, homepageAddress};
})();
if (typeof module !== 'undefined' && module.exports) module.exports = VeyzaProtections;
