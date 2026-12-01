const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = __dirname;
const DATA = path.join(ROOT, 'data');
const DB = path.join(DATA, 'readings.json');
const PORT = Number(process.env.PORT || 3000);
const LIMIT = 600;
const DEFAULTS = { pm25: 35, pm10: 80 };
let thresholds = { ...DEFAULTS };

fs.mkdirSync(DATA, { recursive: true });
if (!fs.existsSync(DB)) {
  const now = Date.now();
  const seed = Array.from({ length: 36 }, (_, i) => {
    const time = now - (35 - i) * 10 * 60_000;
    const wave = Math.sin(i / 4) * 7;
    return reading(time, Math.max(5, 22 + wave + Math.random() * 8), Math.max(12, 43 + wave * 1.6 + Math.random() * 14));
  });
  fs.writeFileSync(DB, JSON.stringify(seed, null, 2));
}

function readAll() { try { return JSON.parse(fs.readFileSync(DB, 'utf8')); } catch { return []; } }
function save(rows) { fs.writeFileSync(DB, JSON.stringify(rows.slice(-LIMIT), null, 2)); }
function reading(timestamp, pm25, pm10) {
  return { id: `${timestamp}-${Math.random().toString(16).slice(2, 7)}`, timestamp: new Date(timestamp).toISOString(), pm25: +pm25.toFixed(1), pm10: +pm10.toFixed(1), temperature: +(23 + Math.random() * 7).toFixed(1), humidity: +(38 + Math.random() * 32).toFixed(1), source: 'simulated' };
}
function latest() { const rows = readAll(); return rows[rows.length - 1] || null; }
function send(res, status, value) { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' }); res.end(JSON.stringify(value)); }
function body(req) { return new Promise((resolve, reject) => { let s=''; req.on('data', x => s += x); req.on('end', () => { try { resolve(JSON.parse(s || '{}')); } catch(e) { reject(e); } }); }); }

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  if (req.method === 'OPTIONS') { res.writeHead(204, { 'Access-Control-Allow-Origin':'*', 'Access-Control-Allow-Methods':'GET,POST,OPTIONS', 'Access-Control-Allow-Headers':'Content-Type' }); return res.end(); }
  if (url.pathname === '/api/readings' && req.method === 'GET') {
    const count = Math.min(600, Math.max(1, Number(url.searchParams.get('limit') || 120)));
    return send(res, 200, { readings: readAll().slice(-count), thresholds });
  }
  if (url.pathname === '/api/summary' && req.method === 'GET') {
    const rows = readAll(); const recent = rows.slice(-12); const avg = key => recent.length ? +(recent.reduce((n,r)=>n+r[key],0)/recent.length).toFixed(1) : 0;
    const last = latest();
    return send(res, 200, { latest: last, average: { pm25: avg('pm25'), pm10: avg('pm10'), temperature: avg('temperature'), humidity: avg('humidity') }, status: !last ? 'unknown' : last.pm25 >= thresholds.pm25 || last.pm10 >= thresholds.pm10 ? 'alert' : last.pm25 >= thresholds.pm25 * .7 || last.pm10 >= thresholds.pm10 * .7 ? 'moderate' : 'good', thresholds, count: rows.length });
  }
  if (url.pathname === '/api/thresholds' && req.method === 'POST') {
    try { const b = await body(req); const pm25 = Number(b.pm25), pm10 = Number(b.pm10); if (!Number.isFinite(pm25)||!Number.isFinite(pm10)||pm25<1||pm10<1||pm25>1000||pm10>2000) return send(res,400,{error:'Enter valid positive thresholds.'}); thresholds={pm25,pm10}; return send(res,200,{thresholds}); } catch { return send(res,400,{error:'Invalid JSON.'}); }
  }
  if (url.pathname === '/api/readings' && req.method === 'POST') {
    try { const b=await body(req); const values=['pm25','pm10','temperature','humidity'].map(k=>Number(b[k])); if(values.some(v=>!Number.isFinite(v))||values[0]<0||values[1]<0||values[3]<0||values[3]>100) return send(res,400,{error:'Supply valid PM2.5, PM10, temperature, and humidity values.'}); const row={id:`${Date.now()}-${Math.random().toString(16).slice(2,7)}`,timestamp:new Date().toISOString(),pm25:+values[0].toFixed(1),pm10:+values[1].toFixed(1),temperature:+values[2].toFixed(1),humidity:+values[3].toFixed(1),source:'manual'}; const rows=readAll();rows.push(row);save(rows); return send(res,201,{reading:row}); } catch { return send(res,400,{error:'Invalid JSON.'}); }
  }
  if (url.pathname === '/api/health') return send(res,200,{ok:true,service:'Air Quality Monitor'});
  const file = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname.slice(1));
  const full = path.resolve(ROOT, file);
  if (!full.startsWith(ROOT + path.sep) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) { res.writeHead(404); return res.end('Not found'); }
  const type = full.endsWith('.html')?'text/html':full.endsWith('.css')?'text/css':full.endsWith('.js')?'text/javascript':'application/octet-stream';
  res.writeHead(200,{'Content-Type':`${type}; charset=utf-8`}); fs.createReadStream(full).pipe(res);
});

server.listen(PORT, '0.0.0.0', () => console.log(`Air Quality Monitor running at http://localhost:${PORT}`));
setInterval(() => { const t=Date.now(), prev=latest(); const p=prev || {pm25:22,pm10:43}; const pm25=Math.max(2,p.pm25+(Math.random()-.52)*8), pm10=Math.max(5,p.pm10+(Math.random()-.52)*14); const rows=readAll(); rows.push(reading(t,pm25,pm10)); save(rows); }, 10_000).unref();

