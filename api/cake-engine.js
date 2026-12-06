'use strict';
const fs = require('node:fs');
const path = require('node:path');
const file = path.join(path.dirname(require.resolve('three')), 'three.module.min.js');
module.exports = (_req, res) => {
  res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.end(fs.readFileSync(file));
};
