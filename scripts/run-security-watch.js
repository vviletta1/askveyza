'use strict';
const {advance,checkLink,digest,displayUrl,monthlyReport,previousDay} = require('../lib/security-watch');
const {crawlerCounts,formCounts} = require('../lib/watch-analytics');
const {command} = require('../lib/watch-store');
const {normalize} = require('../lib/site-scan');
const operator = 'violetta@askveyza.com';
function validate(clients) {
  const ids = new Set();
  if (!Array.isArray(clients)) throw new Error('Client list required');
  for (const c of clients) {
    if (!/^[a-z0-9-]{1,60}$/.test(c.id) || ids.has(c.id) || typeof c.name !== 'string' || !c.name.trim() || /[\r\n]/.test(c.name) ||
        !/^[^@\s,<>]+@[^@\s,<>]+\.[^@\s,<>]+$/.test(c.email) || !Array.isArray(c.links) || c.links.length > 3) throw new Error('Invalid client enrollment');
    ids.add(c.id);
    c.host = normalize(c.host).hostname;
    const keys = new Set();
    for (const l of c.links) {
      if (!l.label?.trim() || keys.has(l.label) || normalize(l.page).hostname !== c.host) throw new Error('Invalid link enrollment');
      keys.add(l.label); normalize(l.destination); normalize(l.final || l.destination);
    }
  }
}
function enqueue(s,client,title,text,key,ownerOnly=false) {
  const id = digest([client.id,title,key].join('|'));
  if (!s.mail.some(m=>m.id===id)) s.mail.push({id,title,text,to:ownerOnly?[operator]:[...new Set([operator,client.email])]});
}
async function send(mail) {
  const r = await fetch('https://api.resend.com/emails', {method:'POST',headers:{Authorization:'Bearer '+process.env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':mail.id},
    body:JSON.stringify({from:process.env.INQUIRY_FROM_EMAIL,to:mail.to,subject:mail.title,text:mail.text}),signal:AbortSignal.timeout(12000)});
  if (!r.ok || !(await r.json()).id) throw new Error('Mail provider did not accept alert');
}
async function monitor(c, at) {
  const key = 'watch:v1:client:'+c.id;
  const s = JSON.parse(await command('GET',key) || 'null') || {links:{},history:{},mail:[]};
  const save = ()=>command('SET',key,JSON.stringify(s),'EX',7776000);
  const day = at.slice(0,10), month = day.slice(0,7);
  const today = s.history[day] ||= {};
  // Keep rapid retries from counting as separate confirmations.
  if (!s.last || Date.parse(at)-Date.parse(s.last)>=15*60000) {
    const next = {};
    for (const l of c.links) {
      const id = digest(JSON.stringify([l.page,l.label,l.destination,l.final || l.destination]));
      const row = advance(s.links[id],await checkLink(l),at);
      next[id] = {...row,label:l.label,approved:displayUrl(l.destination)};
      today.checks = (today.checks || 0)+1;
      if (row.transition) {
        if (row.transition==='Alert') today.alerts=(today.alerts||0)+1;
        enqueue(s,c,c.name+' · '+row.transition+' · '+l.label,[l.page,l.label,'Approved: '+displayUrl(l.destination),row.detail,'Checked: '+at].join('\n'),at);
      }
    }
    s.links=next;s.last=at;
  }
  const window = previousDay(at), observedDay=window.start.slice(0,10);
  const stats=s.history[observedDay] ||= {};
  const cf = c.cloudflare || {};
  const signals = [];
  for (const kind of ['form','crawler']) {
    const enabled = cf.token && (kind==='form' ? cf.account && cf.siteKey : cf.zone);
    let status='Needs setup', detail='Provider has not been connected.', successful=null;
    if (enabled) {
      const source = digest(JSON.stringify([c.host,kind,kind==='form'?[cf.account,cf.siteKey]:cf.zone]));
      successful=s[kind]?.source===source?s[kind].successful:null;
      try {
        if (stats[kind+'Source'] !== source) {
          if (kind==='crawler') {
            stats.names=await crawlerCounts(cf,c.host,window);
            stats.crawler=Object.values(stats.names).reduce((a,b)=>a+b,0);
          } else Object.assign(stats,await formCounts(cf,window));
          stats[kind+'Source']=source;
        }
        successful=at;status='Connected';
        if(kind==='crawler') detail=Object.entries(stats.names).map(([n,v])=>n+': '+v).join(' · ')+' (self-identified requests)';
        else {
          detail=stats.issued+' challenges issued; '+stats.solved+' recorded solves.';
          const unusual=stats.issued>=20 && stats.solved/stats.issued<0.5;
          if(unusual) {
            status='Needs attention';
            if(stats.formAlert!==source) {
              enqueue(s,c,c.name+' · Review form activity',observedDay+' UTC: '+detail+' Test a legitimate submission before treating this as bot abuse.',observedDay+source,true);
              stats.formAlert=source;
            }
          }
        }
        s[kind]={source,successful};
      } catch { status='Needs attention';detail='Provider data unavailable. Check permissions and coverage.'; }
    }
    signals.push({label:kind==='form'?'Form activity':'AI crawler activity',status,detail,successful,period:observedDay});
  }
  // Handle month rollover only after collecting the previous UTC day.
  if(s.month && s.month!==month) enqueue(s,c,c.name+' · Monthly Security Watch report',monthlyReport(c.name,s.month,s.history),s.month);
  s.month=month;
  for(const date of Object.keys(s.history)) if(Date.parse(at)-Date.parse(date)>70*86400000) delete s.history[date];
  await save();
  let delivery='Connected';
  while(s.mail.length) {
    try { await send(s.mail[0]); } catch {delivery='Needs attention';break;}
    s.mail.shift();await save();
  }
  return {name:c.name,checked:s.last,links:Object.values(s.links),signals,delivery,pending:s.mail.length};
}
async function main() {
  const clients=JSON.parse(process.env.WATCH_CLIENTS_JSON);
  validate(clients);
  if(!process.env.RESEND_API_KEY || !process.env.INQUIRY_FROM_EMAIL) throw new Error('Email setup required');
  const at=new Date().toISOString();
  const snapshots=[];let failed=false;
  for(const c of clients) {
    try {const row=await monitor(c,at);snapshots.push(row);if(row.pending)failed=true;}
    catch {failed=true;snapshots.push({name:c.name,checked:null,error:'Check could not complete. Review the worker configuration.'});}
  }
  await command('SET','watch:v1:dashboard',JSON.stringify({at,clients:snapshots}),'EX',7776000);
  if(failed) throw new Error('One or more checks or deliveries need attention');
}
if(require.main===module) main().catch(()=>{console.error('Security Watch could not complete all checks. Review the dashboard, storage and mail configuration.');process.exitCode=1;});
module.exports={validate,monitor};
