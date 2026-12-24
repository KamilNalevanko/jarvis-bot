// The 24/7 demo account. Nothing is stored: every run replays the fixed trend rules (_trend.js) over real Hyperliquid candles and funding since FROM.
const {replay, D} = require('./_trend.js');
const COINS = ['BTC', 'ETH'], FROM = Date.parse('2026-12-24T00:00:00Z'), H = 36e5;
const INFO = 'https://api.hyperliquid.xyz/info', sleep = ms => new Promise(r => setTimeout(r, ms));
let memo = null;

async function info(body){
  for(let k = 0; ; k++){
    const r = await fetch(INFO, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)}).catch(() => null);
    if(r && r.ok) return r.json();
    if(k >= 4) throw new Error('Hyperliquid ' + (r ? r.status : 'offline'));
    await sleep(2000 * (k + 1)); // rate limit
  }
}
async function funding(coin, now){ // hourly payments, 500 per page, summed by UTC day
  const m = new Map(), pages = [];
  for(let t = FROM; t < now; t += 480 * H) pages.push(t);
  for(const t of pages) for(const x of await info({type:'fundingHistory', coin, startTime:t, endTime:Math.min(now, t + 480 * H) - 1})){
    const day = Math.floor(x.time / D) * D; m.set(day, (m.get(day) || 0) + +x.fundingRate);
  }
  return m;
}
async function state(){
  const now = Date.now(), T = Math.floor(now / D) * D;
  if(memo && now - memo.t < 10 * 60000 && memo.T === T) return memo.S;
  const data = await Promise.all(COINS.map(async coin => {
    const [C, fund] = await Promise.all([info({type:'candleSnapshot', req:{coin, interval:'1d', startTime:FROM - 100 * D, endTime:now}}), funding(coin, now)]);
    const c = C.map(x => ({t:x.t, c:+x.c})), done = c.filter(x => x.t + D <= T);
    if(!done.length || done[done.length - 1].t !== T - D) throw new Error('Last daily candle is not ready');
    return {coin, c:done, fund, live:c[c.length - 1].c};
  }));
  const S = replay(data, FROM, T);
  memo = {t:now, T, S}; return S;
}
module.exports = {state, FROM, COINS, D};
