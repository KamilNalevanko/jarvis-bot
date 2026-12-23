// The 24/7 demo account. Nothing is stored: every run replays the fixed rules over real Hyperliquid candles from FROM.
// _seed.json holds the start date, the rules and the coin list, all frozen on the first day so nothing is picked with hindsight.
const fs = require('fs'), path = require('path');
const {simulate, loadEngine, signals, RULES, BAR, H} = require('./_core.js');
const seed = require('./_seed.json');
const INFO = 'https://api.hyperliquid.xyz/info', sleep = ms => new Promise(r => setTimeout(r, ms));
let E = null, memo = null;

async function candles(coin, interval, startTime){
  for(let k = 0; ; k++){
    const r = await fetch(INFO, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({type:'candleSnapshot', req:{coin, interval, startTime, endTime:Date.now()}})}).catch(() => null);
    if(r && r.ok) return (await r.json()).map(c => ({t:c.t, o:+c.o, h:+c.h, l:+c.l, c:+c.c, v:+c.v}));
    if(k >= 5) throw new Error('Hyperliquid ' + (r ? r.status : 'offline'));
    await sleep(3000 * (k + 1)); // rate limit
  }
}
async function each(list, n, fn){ let i = 0; await Promise.all(Array.from({length:n}, async () => { while(i < list.length) await fn(list[i++]); })); }

async function state(){
  const T = Math.floor(Date.now() / BAR) * BAR, hour = Math.floor(Date.now() / H) * H; // last closed 4h / 1h candle
  if(memo && memo.hour === hour) return memo.S;
  E ||= loadEngine(fs.readFileSync(path.join(process.cwd(), 'index.html'), 'utf8'));
  const sigs = memo && memo.T === T ? memo.sigs : {};
  await each(seed.coins.filter(c => !sigs[c.coin]), 4, async c => {
    const C = (await candles(c.coin, '4h', T - 401 * BAR - Math.max(0, T - seed.until))).filter(x => x.t + BAR <= T);
    sigs[c.coin] = [...c.sig, ...signals(E, C, seed.until)];
  });
  const data = [];
  await each(seed.coins, 4, async c => {
    const sig = sigs[c.coin], used = sig.some(s => s.sc >= (seed.rules.min || RULES.min));
    const fresh = used ? (await candles(c.coin, '1h', seed.until)).filter(x => x.t >= seed.until && x.t + H <= hour) : [];
    data.push({coin:c.coin, sig, H1:[...c.H1.map(a => ({t:a[0], h:a[1], l:a[2], c:a[3]})), ...fresh]});
  });
  data.sort((a, b) => seed.coins.findIndex(c => c.coin === a.coin) - seed.coins.findIndex(c => c.coin === b.coin));
  const S = simulate(data, seed.from, hour, seed.rules || {});
  memo = {hour, T, sigs, S}; return S;
}
module.exports = {state, seed, BAR, H};
