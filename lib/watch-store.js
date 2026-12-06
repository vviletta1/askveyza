'use strict';
function configured() {return !!(process.env.WATCH_REDIS_URL && process.env.WATCH_REDIS_TOKEN);}
async function command(...parts) {
  const endpoint = new URL(process.env.WATCH_REDIS_URL);
  if (endpoint.protocol !== 'https:') throw new Error('Secure storage connection required');
  const response = await fetch(endpoint, {method:'POST', headers:{Authorization:'Bearer '+process.env.WATCH_REDIS_TOKEN,'Content-Type':'application/json'},body:JSON.stringify(parts),signal:AbortSignal.timeout(10000)});
  const data = await response.json();
  if (!response.ok || data.error) throw new Error('Security Watch storage unavailable');
  return data.result;
}
module.exports = {configured,command};
