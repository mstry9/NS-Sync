const https = require('https');
const http = require('http');
const { URL } = require('url');

const SOURCE_URL = process.env.SOURCE_URL;
const TARGET_URLS = (process.env.TARGET_URLS || '')
  .split(',')
  .map(s => s.trim())
  .filter(Boolean);

if (!SOURCE_URL) {
  console.error('SOURCE_URL is required');
  process.exit(1);
}

function requestJson(fullUrl, method, body, cb) {
  const u = new URL(fullUrl);
  const data = body ? JSON.stringify(body) : '';
  const opts = {
    protocol: u.protocol,
    hostname: u.hostname,
    port: u.port || (u.protocol === 'http:' ? 80 : 443),
    path: u.pathname + u.search,
    method,
    headers: { 'Content-Type': 'application/json' }
  };
  const req = (u.protocol === 'http:' ? http : https).request(opts, (res) => {
    let out = '';
    res.on('data', (c) => out += c);
    res.on('end', () => {
      let parsed = out;
      try { parsed = out ? JSON.parse(out) : []; } catch (e) {}
      cb(null, res.statusCode, parsed, out);
    });
  });
  req.on('error', cb);
  if (data) req.write(data);
  req.end();
}

function syncOnce() {
  console.log('Sync:', new Date().toISOString());
  requestJson(SOURCE_URL, 'GET', null, (err, code, entries) => {
    if (err) {
      console.error('Source error:', err.message);
      return;
    }
    console.log('Source status:', code);
    if (!Array.isArray(entries) || entries.length === 0) {
      console.log('No entries');
      return;
    }
    console.log('Got entries:', entries.length);
    TARGET_URLS.forEach((target) => {
      requestJson(target, 'POST', entries, (err2, code2) => {
        if (err2) {
          console.error('Target error for', target, ':', err2.message);
          return;
        }
        console.log('Target status for', target, ':', code2);
      });
    });
  });
}

console.log('Nightscout sync starting');
console.log('Running:', SOURCE_URL, '->', TARGET_URLS.join(', '));
syncOnce();
setInterval(syncOnce, 60000);
