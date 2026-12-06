'use strict';
const crypto = require('node:crypto');
const sharp = require('sharp');
const auth = require('../lib/owner-auth');
const catalog = require('../assets/cake-catalog');
const choices = {
  tiers:catalog.tiers, flavor:catalog.flavors,
  frosting:Object.keys(catalog.colors), finish:Object.keys(catalog.finishes)
};
function client(slug='demo') {
  if (slug==='demo') return {name:'Ask.Veyza demo bakery',email:'violetta@askveyza.com',demo:true,license:process.env.ORDER_HELP_PUBLIC_LICENSE || ''};
  if (typeof slug!=='string' || !/^[a-z0-9-]{1,60}$/.test(slug)) return null;
  const clients=JSON.parse(process.env.CAKE_CLIENTS_JSON || '{}');
  const c=Object.hasOwn(clients,slug) && clients[slug];
  return c && typeof c.name==='string' && /^[^\s@<>,]+@[^\s@<>,]+\.[^\s@<>,]+$/.test(c.email) ? c : null;
}
function valid(b) {
  if(b.recipe!==undefined && (!Array.isArray(b.recipe) || b.recipe.length!==catalog.tiers.indexOf(b.tiers)+1 || !b.recipe.every(r=>r && catalog.flavors.includes(r.flavor) && catalog.fillings.includes(r.filling) && Object.hasOwn(catalog.colors,r.frosting)))) return false;
  if(b.topper!=null && !catalog.toppers.includes(b.topper)) return false;
  if(b.filling!=null && !catalog.fillings.includes(b.filling)) return false;
  const shape=b.shape ?? 'Round';
  if(!['Heart','Round'].includes(shape) || (b.inscription!=null && (typeof b.inscription!=='string' || b.inscription.length>50)) || (b.ink!=null && !['Cocoa','Berry','Ivory'].includes(b.ink))) return false;
  if(shape==='Heart' && (b.tiers!=='One tier' || b.finish!=='Piped shells')) return false;
  const options=shape==='Heart'?{...choices,finish:['Piped shells']}:choices;
  return Object.entries(options).every(([k,values])=>values.includes(b[k])) && Number.isInteger(b.servings) && b.servings>=1 && b.servings<=10000 &&
    typeof b.date==='string' && /^\d{4}-\d\d-\d\d$/.test(b.date) && Number.isFinite(Date.parse(b.date)) && new Date(b.date).toISOString().startsWith(b.date) &&
    typeof b.name==='string' && b.name.trim() && b.name.length<=100 && typeof b.email==='string' && b.email.length<=254 && /^[^\s@<>,]+@[^\s@<>,]+\.[^\s@<>,]+$/.test(b.email) &&
    typeof b.notes==='string' && b.notes.length<=1000 && !b.trap;
}
async function imageAttachment(value) {
  if (typeof value!=='string' || value.length>750000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(value)) throw Error();
  const input=Buffer.from(value,'base64');
  if(input[0]!==255 || input[1]!==216 || input[2]!==255) throw Error();
  const bytes=await sharp(input,{limitInputPixels:3000000,failOn:'warning'}).rotate().resize({width:1100,height:1100,fit:'inside',withoutEnlargement:true}).jpeg({quality:80}).toBuffer();
  return {filename:'cake-inspiration.jpg',content:bytes.toString('base64')};
}
module.exports=async function cakeInquiry(req,res) {
  res.setHeader('Cache-Control','no-store');
  const b=req.body || {};
  if(!['GET','POST'].includes(req.method)) return res.status(405).json({error:'Use the cake designer.'});
  let c;
  try {c=client(req.method==='GET'?req.query?.shop:b.shop);} catch {return res.status(503).json({error:'Shop configuration unavailable.'});}
  if(!c) return res.status(404).json({error:'This bakery has not connected its inquiry form.'});
  if(req.method==='GET') return res.json({name:c.name,contactEmail:c.email,demo:!!c.demo,license:c.license || '',enabled:!!(process.env.RESEND_API_KEY && process.env.INQUIRY_FROM_EMAIL)});
  if(!auth.sameOrigin(req)) return res.status(403).json({error:'Open the designer on this site.'});
  if(!/^application\/json\b/i.test(req.headers['content-type'] || '') || !valid(b)) return res.status(400).json({error:'Check the design, event date, servings, and contact details.'});
  if(!process.env.RESEND_API_KEY || !process.env.INQUIRY_FROM_EMAIL) return res.status(503).json({error:'Email delivery is unavailable.'});
  if(auth.limited(req,'cake-inquiry',4,3600000))return res.status(429).json({error:'Too many requests. Please try again later.'});
  let attachment;
  if(b.photo){try{attachment=await imageAttachment(b.photo);}catch{return res.status(400).json({error:'Choose a smaller JPG or PNG photo and try again.'});}}
  const message={from:process.env.INQUIRY_FROM_EMAIL,to:[c.email],reply_to:b.email,subject:c.demo?'Ask.Veyza cake designer test':'New cake design inquiry',
    text:[c.name,'Contact: '+b.name,'Reply email: '+b.email,'Event: '+b.date,'Servings: '+b.servings,'Shape: '+(b.shape||'Round'),'Filling: '+(b.filling||'Ask the baker'),'Topper: '+(b.topper||'None'),...(b.recipe||[]).map((r,i)=>'Tier '+(i+1)+': '+[r.flavor,r.filling,r.frosting].join(', ')),'Cake message: '+(b.inscription||'None'),'Lettering color: '+(b.inscription?b.ink||'Cocoa':'None'),...Object.keys(choices).map(k=>k+': '+b[k]),'Notes: '+(b.notes||'None')].join('\n')};
  if(attachment)message.attachments=[attachment];
  try {
    const id=crypto.createHash('sha256').update(JSON.stringify(message)+Math.floor(Date.now()/600000)).digest('hex');
    const r=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+process.env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':id},body:JSON.stringify(message),signal:AbortSignal.timeout(12000)});
    if(!r.ok || !(await r.json()).id)throw Error();
    return res.json({ok:true});
  } catch {return res.status(502).json({error:'Delivery could not be confirmed. Your design is still here.'});}
};
module.exports.imageAttachment=imageAttachment;
