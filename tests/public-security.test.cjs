'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const dns = require('node:dns').promises;
const https = require('node:https');
const {EventEmitter} = require('node:events');
const {homepageAddress} = require('../assets/protections');
const {buildPlan, safeguards} = require('../assets/cybersecurity');
const {checkHomepage} = require('../lib/site-scan');
const app = require('../server');

test('Public homepage entry accepts domains and keeps paths, private addresses and credentials out of requests', () => {
  assert.equal(homepageAddress(' HTTPS://WWW.MyBusiness.COM/ '),'https://www.mybusiness.com/');
  assert.equal(homepageAddress('mybusiness.com'),'https://mybusiness.com/');
  assert.equal(homepageAddress('http://mybusiness.com/'),'http://mybusiness.com/');
  assert.equal(homepageAddress('café.fr'),'https://xn--caf-dma.fr/');
  for (const value of ['','localhost','127.0.0.1','[::1]','me@mybusiness.com','mybusiness.com:8000',
    'https://mybusiness.com/invoices','https://mybusiness.com/?order=42','mybusiness.com#form','file:///home','store.local']) {
    assert.throws(() => homepageAddress(value));
  }
});

test('Self-reported unknowns remain distinct from missing safeguards, including a complete or unanswered review', () => {
  const answers = Object.fromEntries(safeguards.map(item => [item.id,'yes']));
  assert.equal(buildPlan({}),null);
  const done = buildPlan(answers);
  assert.equal(done.inPlace,6);
  assert.equal(done.toConfirm,0);
  assert.match(done.actions[0].detail,/change providers/);
  const mixed = buildPlan({...answers,email:'no',payments:'unsure',backups:'no'});
  assert.deepEqual([mixed.inPlace,mixed.toSetUp,mixed.toConfirm,mixed.total],[3,2,1,6]);
  assert.equal(mixed.actions.length,3);
  assert.match(mixed.actions[0].detail,/Turn on two-step/);
  assert.match(mixed.actions[1].detail,/Ask the person/);
  assert.equal(buildPlan({...answers,email:'unanswered'}),null);
});

test('Public checks read settings only, accept canonical www redirects and stop on unrelated hosts',async t => {
  t.mock.method(dns,'lookup',async () => [{address:'93.184.216.34',family:4}]);
  const visited = [];
  let offsite = false;
  t.mock.method(https,'request',(url,options,callback) => {
    visited.push(url.href);
    const request = new EventEmitter();
    request.destroy = () => {};
    request.end = () => queueMicrotask(() => {
      const redirect = url.hostname === 'mybusiness.com';
      callback({
        statusCode:redirect ? 301 : 200,
        headers:redirect ? {location:offsite ? 'https://anotherbusiness.com' : 'https://www.mybusiness.com/'} : {
          'content-type':'text/html','content-encoding':'gzip','x-content-type-options':'nosniff',
          'strict-transport-security':'max-age=300','x-frame-options':'DENY','set-cookie':'test-only'
        },
        destroy() {},
        on() { assert.fail('Homepage checks should not subscribe to the page body'); }
      });
    });
    return request;
  });
  const report = await checkHomepage('mybusiness.com');
  assert.deepEqual(visited,['https://mybusiness.com/','https://www.mybusiness.com/']);
  assert.deepEqual(Object.keys(report).sort(),['checkedAt','host','protections']);
  assert.equal(report.host,'www.mybusiness.com');
  assert.deepEqual(Object.values(report.protections),Array(4).fill('passed'));
  offsite = true;
  await assert.rejects(checkHomepage('mybusiness.com'),/different business domain/);
  assert.equal(visited.length,3);
});

test('Public routes expose the tools and keep the owner scanner private',async t => {
  const server = app.listen(0,'127.0.0.1');
  await new Promise(resolve => server.once('listening',resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = 'http://127.0.0.1:' + server.address().port;
  const page = await fetch(base + '/cybersecurity');
  assert.equal(page.status,200);
  assert.match(await page.text(),/id="readiness-form"/);
  const home = await (await fetch(base)).text();
  assert.ok((home.match(/href="\/cybersecurity"/g) || []).length >= 4);
  const post = (path,body,origin=base) => fetch(base + path,{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(body)});
  assert.equal((await fetch(base+'/api/homepage-check')).status,405);
  assert.equal((await post('/api/homepage-check',{domain:'mybusiness.com'},'https://otherbusiness.com')).status,403);
  assert.equal((await post('/api/homepage-check',{domain:'someone@mybusiness.com'})).status,400);
  assert.equal((await fetch(base+'/api/quick-scan')).status,405);
  assert.equal((await post('/api/quick-scan',{url:'mybusiness.com'},'https://otherbusiness.com')).status,403);
  assert.equal((await post('/api/quick-scan',{url:'http://127.0.0.1/'})).status,400);
  assert.equal((await post('/api/quick-scan',{url:'localhost'})).status,400);
  const owner = await post('/api/scan',{url:'https://mybusiness.com'});
  assert.ok([401,503].includes(owner.status));
});
