// Hyperliquid prices for the calls. Candles as [t,o,h,l,c]; only closed ones are used for decisions.
const {replay, daily, H, D} = require('./_calls.js');
const INFO = 'https://api.hyperliquid.xyz/info', sleep = ms => new Promise(r => setTimeout(r, ms));
const COINS = ['BTC', 'ETH', 'SOL', 'BNB', 'XRP', 'DOGE', 'LINK', 'AVAX', 'ADA', 'LTC']; // the backtested ones; only these alert
const START = Date.parse('2026-12-24T14:00:00Z'), FROM = Date.parse('2026-12-05T00:00:00Z'); // results count from START
const memo = new Map();
async function info(body){
  for(let k = 0; ; k++){
    const r = await fetch(INFO, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body), signal:AbortSignal.timeout(12000)}).catch(() => null);
    if(r && r.ok) return r.json();
    if(r && r.status !== 429 && r.status < 500) throw new Error('Hyperliquid ' + r.status);
    if(k >= 3) throw new Error('Hyperliquid ' + (r ? r.status : 'offline'));
    await sleep(1500 * (k + 1));
  }
}
const candles = async (coin, interval, from) => (await info({type:'candleSnapshot', req:{coin, interval, startTime:from, endTime:Date.now()}})).map(x => [x.t, +x.o, +x.h, +x.l, +x.c]);
async function load(coin){ // hourly + daily candles and every call since FROM (at most 60 days back, 25 for markets the user added: Hyperliquid's rate limit)
  const now = Date.now(), hour = Math.floor(now / H), m = memo.get(coin);
  if(m && m.hour === hour && now - m.now < 60000) return m;
  const from = Math.max(FROM, Math.floor(now / D) * D - (COINS.includes(coin) ? 60 : 25) * D);
  const [h, d] = await Promise.all([candles(coin, '1h', from - 3 * D), candles(coin, '1d', from - 110 * D)]);
  if(!h.length) throw new Error('Bez dát: ' + coin);
  const c = h.filter(x => x[0] + H <= now), last = h[h.length - 1], days = daily(d.filter(x => x[0] + D <= now));
  const r = {coin, now, hour, c, px:last[4], days, d, day:days.get(Math.floor(now / D) * D), calls:replay(c, days, {from})};
  memo.set(coin, r); if(memo.size > 60) memo.delete(memo.keys().next().value);
  return r;
}
async function loadAll(coins = COINS){
  const out = [], bad = [];
  for(let i = 0; i < coins.length; i += 5) (await Promise.allSettled(coins.slice(i, i + 5).map(load))).forEach((x, k) => x.status === 'fulfilled' ? out.push(x.value) : bad.push(coins[i + k]));
  if(!out.length) throw new Error('Hyperliquid neodpovedá');
  out.bad = bad; return out;
}
const active = L => { const p = L.calls[L.calls.length - 1]; return p && (p.state === 'wait' || p.state === 'open') ? p : null; };
function results(all){ // calls announced since START
  const calls = all.flatMap(L => L.calls.filter(p => p.t >= START).map(p => ({coin:L.coin, ...p})));
  const done = calls.filter(p => p.t1 && p.end), r = done.reduce((a, p) => a + p.r, 0);
  return {calls:calls.length, done:done.length, win:done.filter(p => p.r > 0).length, r, avg:done.length ? r / done.length : 0, list:done.sort((a, b) => b.end - a.end)};
}
module.exports = {load, loadAll, info, active, results, COINS, START, H, D};
