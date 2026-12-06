'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {advance,checkLink,monthlyReport}=require('../lib/security-watch');
const {validate}=require('../scripts/run-security-watch');
const link={page:'https://example.com/',label:'Pay deposit',destination:'https://example.com/pay'};
test('matches a rendered anchor label and checks its approved destination',async()=>{
  const page={url:link.page,html:'<a href="/pay">Pay <b>deposit</b></a>'};
  assert.equal((await checkLink(link,async url=>url===link.page?page:{url})).ok,true);
  const called=[];
  const changed=await checkLink(link,async url=>{called.push(url);return {...page,html:'<a href="https://elsewhere.com/pay?token=private">Pay deposit</a>'};});
  assert.equal(changed.ok,false);assert.equal(called.length,1);assert(!changed.detail.includes('private'));
  assert.equal((await checkLink(link,async()=>({...page,html:''}))).ok,false);
});
test('only confirmed incidents alert; recovery sends once',()=>{
  const bad={ok:false,detail:'Failed'},good={ok:true,detail:'Opened'};
  let s=advance({},bad,'a');assert.equal(s.transition,'');
  s=advance(s,bad,'b');assert.equal(s.transition,'Alert');
  s=advance(s,bad,'c');assert.equal(s.transition,'');
  s=advance(s,good,'d');assert.equal(s.transition,'Recovered');
  assert.equal(advance(s,good,'e').transition,'');
});
test('reports observed days only and restricts enrollment to the client hostname',()=>{
 const text=monthlyReport('Shop','2026-11',{'2026-11-30':{checks:4,alerts:1,issued:12,solved:8},'2026-12-01':{checks:44}});
 assert.match(text,/4 checks across 1 days/);assert.match(text,/AI traffic: 0 days/);
 assert.throws(()=>validate([{id:'shop',name:'Shop',host:'other.com',email:'a@b.com',links:[link]}]));
});
test('daily provider readings persist, retry undelivered alerts and produce a monthly email',async t=>{
  const {monitor}=require('../scripts/run-security-watch');
  const data=new Map(), delivered=[];let rejectMail=true,providerCalls=0;
  const env={WATCH_REDIS_URL:'https://store.example.invalid',WATCH_REDIS_TOKEN:'fake',INQUIRY_FROM_EMAIL:'from@example.invalid',RESEND_API_KEY:'fake'};
  const old={};for(const [k,v] of Object.entries(env)){old[k]=process.env[k];process.env[k]=v;}
  t.after(()=>{for(const k of Object.keys(env)){if(old[k]===undefined)delete process.env[k];else process.env[k]=old[k];}});
  t.mock.method(global,'fetch',async(url,opts)=>{
    const body=JSON.parse(opts.body);
    const ok=json=>({ok:true,json:async()=>json});
    if(url instanceof URL){const [op,key,value]=body;if(op==='GET')return ok({result:data.get(key)||null});data.set(key,value);return ok({result:'OK'});}
    if(url.includes('cloudflare')){providerCalls++;
      if(body.query.includes('turnstileAdaptiveGroups'))return ok({data:{viewer:{accounts:[{turnstileAdaptiveGroups:[{count:41,dimensions:{eventType:'challenge_issued'}},{count:5,dimensions:{eventType:'challenge_interactive_solved'}}]}]}}});
      return ok({data:{viewer:{zones:[{c0:[{count:6}],c1:[],c2:[]}]}}});
    }
    if(rejectMail)return {ok:false};
    delivered.push(body);return ok({id:'accepted'});
  });
  const client={id:'demo',name:'Demo',host:'example.com',email:'owner@example.com',links:[],cloudflare:{account:'account',siteKey:'form',token:'fake',zone:'zone'}};
  let out=await monitor(client,'2026-11-30T01:00:00.000Z');assert.equal(out.pending,1);assert.equal(out.signals[0].status,'Needs attention');
  rejectMail=false;out=await monitor(client,'2026-11-30T02:00:00.000Z');assert.equal(out.pending,0);assert.equal(providerCalls,2);assert.deepEqual(delivered[0].to,['violetta@askveyza.com']);
  await monitor(client,'2026-12-01T01:00:00.000Z');assert.match(delivered.at(-1).text,/2 days of data/);assert(delivered.at(-1).to.includes(client.email));
});
