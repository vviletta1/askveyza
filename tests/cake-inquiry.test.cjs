const test = require('node:test');
const assert = require('node:assert/strict');
const sharp = require('sharp');
const inquiry = require('../api/cake-inquiry');
function request(method, overrides = {}) {
  return {method, headers:{host:'shop.test',origin:'https://shop.test','content-type':'application/json'}, ...overrides};
}
async function run(req) {
  const res = {code:200,setHeader(){},status(n){this.code=n;return this;},json(data){this.data=data;}};
  await inquiry(req,res);
  return res;
}
test('unknown bakery cannot receive an inquiry', async () => {
  assert.equal((await run(request('GET',{query:{shop:'missing'}}))).code,404);
});
test('photo and design go only to the configured bakery', async t => {
  process.env.CAKE_CLIENTS_JSON=JSON.stringify({local:{name:'Local Bakery',email:'orders@example.com'}});
  process.env.RESEND_API_KEY='test';process.env.INQUIRY_FROM_EMAIL='test@example.com';
  const photo=(await sharp({create:{width:30,height:30,channels:3,background:'pink'}}).jpeg().toBuffer()).toString('base64');
  const body={shop:'local',to:'wrong@example.com',tiers:'One tier',flavor:'Vanilla',frosting:'Ivory',finish:'Plain',servings:20,date:'2027-03-18',name:'Test',email:'visitor@example.com',notes:'Blue flowers',photo};
  let sent;
  t.mock.method(global,'fetch',async(url,options)=>{sent=JSON.parse(options.body);return {ok:true,json:async()=>({id:'test'})};});
  assert.equal((await run(request('POST',{body}))).data.ok,true);
  assert.deepEqual(sent.to,['orders@example.com']);assert.match(sent.text,/Blue flowers/);assert.equal(sent.attachments[0].filename,'cake-inspiration.jpg');
  assert.equal((await run(request('POST',{body:{...body,photo:'fake'}}))).code,400);
});
