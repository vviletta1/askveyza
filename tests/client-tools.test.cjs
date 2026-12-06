'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const P = require('../assets/protections');
const Q = require('../assets/quote-book');
const {analyze} = require('../lib/site-scan');

const draft = {id: 'example-1', ref: '  Q-104  ', due: '2026-11-30', quoted: 9000, paid: null, stage: 'Awaiting reply', rev: 1};
test('Follow-ups count local due dates and separate estimates, bookings and actual payments', () => {
  const open = Q.validate(draft);
  assert.equal(open.ref, 'Q-104'); assert.equal(open.key, 'q-104');
  const records = [open, {...open, due: '2026-12-01'}, {...open, stage: 'Booked'},
    {...open, stage: 'Paid', quoted: 9999, paid: 1050}, {...open, stage: 'Closed'}];
  assert.deepEqual(Q.totals(records, '2026-11-30'), {due: 1, open: 18000, paid: 1050});
  assert.equal(Q.localDay(new Date(2026, 0, 2, 23, 59)), '2026-01-02');
  assert.equal(Q.cents('1.01'), 101); assert.equal(Q.cents('0.00'), 0);
});
test('Quote records preserve zero and reject malformed money, dates, stages and missing payment amounts', () => {
  for (const v of ['', '-1', '1.234', '9e7']) assert.throws(() => Q.cents(v));
  for (const change of [{due:'2026-02-30'}, {ref:' '}, {rev:0}, {quoted:1.1}, {stage:'Imported'},
    {stage:'Paid',paid:null},{stage:'Closed',paid:100}]) assert.throws(() => Q.validate({...draft,...change}));
  assert.equal(Q.validate({...draft, stage:'Paid', paid:0}).paid, 0);
});
test('Website protections use the final page and distinguish missing evidence from an observed missing setting', () => {
  const url = 'https://shop.example.com';
  const headers = {'strict-transport-security':'max-age=86400; includeSubDomains','x-content-type-options':'nosniff','x-frame-options':'DENY'};
  const result = P.evaluate(url, headers);
  assert.deepEqual(Object.values(result), ['passed','passed','passed','passed']);
  assert.equal(P.evaluate('http://shop.example.com', headers).hsts, 'review');
  assert.equal(P.evaluate(url, {}).nosniff, 'review');
  assert.equal(P.evaluate(url).nosniff, 'unknown');
  assert.equal(P.evaluate(url, {...headers, 'strict-transport-security':'max-age=0'}).hsts,'review');
  assert.equal(P.evaluate(url,{...headers,'content-security-policy':"frame-ancestors *"}).frame,'review');
  assert.equal(P.evaluate(url,{'content-security-policy':"default-src 'self'; frame-ancestors 'self' https://trusted.example.com"}).frame,'passed');
  assert.equal(P.evaluate(url,{'content-security-policy':"frame-ancestors https://*.example.com"}).frame,'unknown');
  const page = analyze({url, html:'<h1>Shop</h1>',protections:result});
  assert.equal(P.valid(page.protections),true); assert.equal(JSON.stringify(page).includes('86400'),false);
  assert.match(P.brief(page,'2026-11-30T12:00:00Z'),/2026-11-30/);
  assert.match(P.brief({url},'2026-11-30',true),/Fictional example/);
  assert.match(P.brief({url},'2026-11-30'),/Couldn’t verify/);
});
test('Both public tools and the embeddable assets are served through the application routes', async () => {
  const app = require('../server');
  const server = app.listen(0, '127.0.0.1'); await new Promise(resolve => server.once('listening', resolve));
  const base = 'http://127.0.0.1:' + server.address().port;
  try {
    for (const [route, text] of [['/quotes','id="quoteForm"'],['/guide','Try the customer experience'],['/business-tools','Add tools to my subscription'],['/','id="free-tools"'],
      ['/style.css','{'],['/assets/site-guide.js','data-veyza-guide'],['/assets/site-guide.css','.veyza-tip'],
      ['/owner','/assets/protections.js']]) {
      const r = await fetch(base + route); assert.equal(r.status,200,route); assert.ok((await r.text()).includes(text),route);
    }
    const resp = await fetch(base + '/tools', {redirect:'manual'});
    assert.equal(resp.headers.get('location'), '/#free-tools');
    for (const page of ['quotes','business-tools']) for (const m of fs.readFileSync(path.join(__dirname,'..',page+'.html'),'utf8').matchAll(/(?:href|src)="(\/assets\/[^"]+)"/g)) {
      assert.ok(fs.existsSync(path.join(__dirname,'..', m[1])),m[1]);
    }
  } finally { await new Promise(resolve => server.close(resolve)); }
});
