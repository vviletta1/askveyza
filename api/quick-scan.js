'use strict';
// Public "free website check" for the homepage: one public page, a few plain-English results, no page content returned.
const {headers, sameOrigin, limited} = require('../lib/owner-auth');
const {fetchPage, analyze, normalize} = require('../lib/site-scan');

const KEEP = ['https', 'title', 'description', 'heading', 'mobile', 'contact', 'action', 'share'];

module.exports = async function quickScan(req, res) {
  headers(res);
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({error: 'Use the free website check on askveyza.com.'}); }
  if (!sameOrigin(req)) return res.status(403).json({error: 'Open askveyza.com to run a free check.'});
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) return res.status(415).json({error: 'The website check needs a JSON request.'});
  let url;
  try { url = normalize(req.body?.url); } catch { return res.status(400).json({error: 'Enter your public website address, such as yourbusiness.com.'}); }
  if (limited(req, 'quick-scan', 5, 10 * 60 * 1000)) { res.setHeader('Retry-After', '600'); return res.status(429).json({error: 'You have reached the check limit. Try again in ten minutes.'}); }
  try {
    const page = analyze(await fetchPage(url, Date.now() + 12000));
    const findings = page.findings.filter(f => KEEP.includes(f.id)).map(({id, label, status, action}) => ({id, label, status, action}));
    return res.status(200).json({url: page.url, checkedAt: new Date().toISOString(), loadMs: page.fetchMs, passed: findings.filter(f => f.status === 'detected').length, total: findings.length, findings,
      scope: 'One public page, read without running its scripts. Rankings, traffic, speed on phones and forms are not tested.'});
  } catch {
    return res.status(422).json({error: 'We couldn’t read that website. Check the address in your browser. Some sites block automated checks; ask Violetta for a manual review.'});
  }
};
