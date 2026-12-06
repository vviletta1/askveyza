'use strict';
const auth=require('../lib/owner-auth');
const store=require('../lib/watch-store');
module.exports=async function watch(req,res) {
  auth.headers(res);
  if(req.method!=='POST') {res.setHeader('Allow','POST');return res.status(405).json({error:'Open Security Watch in Owner Studio.'});}
  if(!auth.guard(req,res)) return;
  if(!store.configured()) return res.json({configured:false});
  try {
    const saved=await store.command('GET','watch:v1:dashboard');
    return res.json({configured:true,report:saved?JSON.parse(saved):null});
  } catch {return res.status(503).json({error:'Unable to read monitoring results.'});}
};
