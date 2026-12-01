'use strict';
const {headers, sameOrigin, limited} = require('../lib/owner-auth');
const {homepageAddress} = require('../assets/protections');
const {checkHomepage} = require('../lib/site-scan');

module.exports = async function homepageCheck(req, res) {
  headers(res);
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({error: 'Use the homepage check on the Cybersecurity page.'});
  }
  if (!sameOrigin(req)) return res.status(403).json({error: 'Open the Cybersecurity page to run a check.'});
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) {
    return res.status(415).json({error: 'The homepage check needs a JSON request.'});
  }
  let homepage;
  try {
    homepage = homepageAddress(req.body?.domain);
  } catch {
    return res.status(400).json({error: 'Enter just a public website domain, such as yourbusiness.com.'});
  }
  if (limited(req, 'public-homepage', 8, 10 * 60 * 1000)) {
    res.setHeader('Retry-After', '600');
    return res.status(429).json({error: 'You have reached the check limit. Try again in ten minutes.'});
  }
  try {
    return res.status(200).json(await checkHomepage(homepage));
  } catch {
    return res.status(422).json({error: 'We couldn’t verify this homepage. Check the address in your browser and use the domain it opens. Some sites block these requests. Your web host can also check these four settings.'});
  }
};
