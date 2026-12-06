'use strict';
async function graph(token, query, variables) {
  const response = await fetch('https://api.cloudflare.com/client/v4/graphql', {
    method:'POST', headers:{Authorization:'Bearer ' + token, 'Content-Type':'application/json'},
    body:JSON.stringify({query,variables}), signal:AbortSignal.timeout(12000)
  });
  const result = await response.json();
  if (!response.ok || result.errors?.length || !result.data?.viewer) throw new Error('Analytics unavailable');
  return result.data.viewer;
}
function groups(rows) {
  if (!Array.isArray(rows) || rows.some(row => !Number.isFinite(row.count) || row.count < 0)) throw new Error('Missing analytics');
  return rows;
}
async function crawlerCounts(config, host, window) {
  const names = ['GPTBot','ClaudeBot','OAI-SearchBot'];
  const query = `query($zone:String!, $start:Time!, $end:Time!, $host:String!){
    viewer{zones(filter:{zoneTag:$zone}){${names.map((name,i) => `c${i}:httpRequestsAdaptiveGroups(limit:1,filter:{requestSource:"eyeball",clientRequestHTTPHost:$host,userAgent_like:"%${name}%",datetime_geq:$start,datetime_lt:$end}){count}`).join('\n')}}}}`;
  const viewer = await graph(config.token, query, {zone:config.zone,host,...window});
  const zone = viewer.zones?.[0];
  return Object.fromEntries(names.map((name,i) => [name,groups(zone?.['c'+i])[0]?.count || 0]));
}
async function formCounts(config, window) {
  const query = `query($account:String!, $key:String!, $start:Time!, $end:Time!){
    viewer{accounts(filter:{accountTag:$account}){turnstileAdaptiveGroups(limit:100,filter:{siteKey:$key,datetime_geq:$start,datetime_lt:$end}){count dimensions{eventType}}}}}`;
  const viewer = await graph(config.token, query, {account:config.account,key:config.siteKey,...window});
  const rows = groups(viewer.accounts?.[0]?.turnstileAdaptiveGroups);
  let issued = 0, solved = 0;
  for (const row of rows) {
    if (row.dimensions.eventType === 'challenge_issued') issued += row.count;
    if (/^challenge_(interactive|non_interactive|managed)_solved$/.test(row.dimensions.eventType)) solved += row.count;
  }
  return {issued,solved};
}
module.exports = {crawlerCounts,formCounts};
