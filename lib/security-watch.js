'use strict';
const {parseDocument, DomUtils} = require('htmlparser2');
const {createHash} = require('node:crypto');
const {normalize, fetchPage} = require('./site-scan');
const digest = value => createHash('sha256').update(value).digest('hex');
const words = value => value.replace(/\s+/g, ' ').trim().toLowerCase();
const dayMs = 86400000;

// Keep query strings in comparisons, but never include their values in reports.
function displayUrl(value) {
  const u = new URL(value);
  return u.origin + u.pathname;
}

function linkedDestination(page, label) {
  const document = parseDocument(page.html);
  const firstBase = DomUtils.findOne(e => e.name === 'base' && e.attribs.href, document.children);
  const base = new URL(firstBase?.attribs.href || page.url, page.url);
  const matches = DomUtils.findAll(e => {
    if (e.name !== 'a' || !e.attribs.href) return false;
    const names = [DomUtils.textContent(e), e.attribs['aria-label'] || ''];
    return names.some(name => words(name) === words(label));
  }, document.children);
  const destinations = new Set(matches.map(e => new URL(e.attribs.href, base).href));
  if (destinations.size !== 1) throw new Error(destinations.size ? 'That label points to multiple destinations.' : 'The button was missing from the page HTML.');
  return normalize([...destinations][0]).href;
}

async function checkLink(link, get = fetchPage) {
  const deadline = Date.now() + 22000;
  const approved = normalize(link.destination);
  const final = normalize(link.final || link.destination);
  try {
    const page = await get(link.page, deadline);
    const target = linkedDestination(page, link.label);
    if (target !== approved.href) return {ok:false, detail:'Button destination changed to ' + displayUrl(target)};
    const reached = await get(target, deadline);
    if (normalize(reached.url).href !== final.href) return {ok:false, detail:'Final destination changed to ' + displayUrl(reached.url)};
    return {ok:true, detail:'Approved destination opened.'};
  } catch (e) {
    // Do not copy URLs, response bodies, or network credentials from exception messages.
    const detail = /^(Website returned HTTP \d{3}\.|That label points to multiple destinations\.|The button was missing from the page HTML\.)$/.test(e.message)
      ? e.message : 'Could not verify this page or destination.';
    return {ok:false, detail};
  }
}

function advance(previous = {}, result, at) {
  const failures = result.ok ? 0 : (previous.failures || 0) + 1;
  const incident = !result.ok && (previous.incident || failures >= 2) || false;
  return {failures, incident, detail:result.detail, checked:at,
    successful:result.ok ? at : previous.successful || null,
    status:result.ok ? 'Connected' : incident ? 'Needs attention' : 'Checking again',
    transition:incident && !previous.incident ? 'Alert' : result.ok && previous.incident ? 'Recovered' : ''};
}

function previousDay(at) {
  const end = new Date(at.slice(0,10) + 'T00:00:00.000Z');
  return {start:new Date(+end - dayMs).toISOString(), end:end.toISOString()};
}

function monthlyReport(name, month, history) {
  const days = Object.entries(history).filter(([day]) => day.startsWith(month));
  const stats = days.map(([,v]) => v);
  const total = key => stats.reduce((n, v) => n + (v[key] || 0), 0);
  const coverage = key => stats.filter(v => v[key] !== undefined).length;
  return [name + ' · Security Watch · ' + month,
    'Link monitoring: ' + total('checks') + ' checks across ' + coverage('checks') + ' days. Confirmed link alerts: ' + total('alerts') + '.',
    'Form monitoring: ' + coverage('issued') + ' days of data. Challenges issued: ' + total('issued') + '. Recorded solves: ' + total('solved') + '.',
    'AI traffic: ' + coverage('crawler') + ' days of data. Requests identifying as GPTBot, ClaudeBot, or OAI-SearchBot: ' + total('crawler') + '.',
    'A missing day means no reading. Crawler names are self-reported; a failed challenge does not establish fraud.'].join('\n');
}
module.exports = {advance, checkLink, digest, displayUrl, previousDay, monthlyReport};
