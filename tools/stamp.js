#!/usr/bin/env node
// After editing a script in app/, run `node tools/stamp.js` so index.html loads it with a new version (cache busting).
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const dir = path.join(__dirname, '..', 'app'), page = path.join(dir, 'index.html');
const html = fs.readFileSync(page, 'utf8').replace(/<script src="([^"?]+)\?v=[0-9a-f]+"><\/script>/g, (m, f) =>
  `<script src="${f}?v=${crypto.createHash('sha256').update(fs.readFileSync(path.join(dir, f))).digest('hex').slice(0, 10)}"></script>`);
fs.writeFileSync(page, html); console.log('stamped');
