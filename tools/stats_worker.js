// Lumen Tide anonymous counters (Cloudflare Worker + D1).
// The game calls  <worker-url>/?e=boot|nogpu|run_end|rush_end&r=<reason>&b=<browser>&o=<os>
// run_end (Tide Run over) and rush_end (Riptide over): r is the run length bucket, so the owner sees the run-length distribution
// Stored per day: event, reason, browser family, OS family and a count. No IDs, no cookies, no IP addresses.
const OK = {
  e: ['boot', 'nogpu', 'run_end', 'rush_end'],
  r: ['', 'nogpu', 'noadapter', 'nodevice', 'lost', '<1m', '1-3', '3-6', '6-10', '10+'],
  b: ['chrome', 'edge', 'firefox', 'safari', 'opera', 'samsung', 'other'],
  o: ['windows', 'mac', 'linux', 'chromeos', 'android', 'ios', 'other'],
};
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    const q = new URL(req.url).searchParams, v = k => q.get(k) || '';
    const e = v('e'), r = v('r'), b = v('b'), o = v('o');
    if (!OK.e.includes(e) || !OK.r.includes(r) || !OK.b.includes(b) || !OK.o.includes(o)) return new Response('bad request', { status: 400, headers: CORS });
    const day = new Date().toISOString().slice(0, 10);
    await env.DB.prepare(
      'INSERT INTO counts (day, ev, reason, browser, os, n) VALUES (?1, ?2, ?3, ?4, ?5, 1) ' +
      'ON CONFLICT (day, ev, reason, browser, os) DO UPDATE SET n = n + 1'
    ).bind(day, e, r, b, o).run();
    return new Response(null, { status: 204, headers: CORS });
  },
};
