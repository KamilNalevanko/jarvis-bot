// Trend bot for BTC and ETH. One simulator for the backtest, /api/bot (demo account) and Telegram.
// Once a day, after the daily candle closes (00:00 UTC): five votes per coin (is price above or below where it was 10, 20, 30, 60 and 90 days ago),
// long or short in proportion to the votes, position size scaled down when the coin is wild. Fees, slippage and real funding included.
const D = 864e5, L = [10, 20, 30, 60, 90], VT = 0.3, CAP = 1.5, COST = 0.00075, BAND = 0.1;
const median = a => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];

// c = closed daily candles [{t, c}], i = index of the last closed one, n = number of coins sharing the account
function view(c, i, n){
  const votes = L.map(k => c[i].c > c[i - k].c ? 1 : -1), score = votes.reduce((a, b) => a + b, 0) / L.length;
  let v = 0;
  for(let k = 0; k < 30; k++) v += Math.log(c[i - k].c / c[i - k - 1].c) ** 2;
  const vol = Math.sqrt(v / 30 * 365);
  // flip: the next daily close beyond this price turns the majority of the votes
  return {votes, score, vol, w:score * Math.min(CAP, VT / vol) / n, flip:median(L.map(k => c[i + 1 - k].c))};
}

// data: [{coin, c:[closed daily candles], fund:Map(day open time -> sum of funding rates of that day), live:price now}]
function replay(data, from, end, opt = {}){
  const band = opt.band ?? BAND, start = opt.start ?? 1000;
  const S = {start, cash:start, pos:{}, hist:[], curve:[], days:[]};
  const idx = data.map(d => new Map(d.c.map((x, i) => [x.t, i])));
  const eqAt = px => data.reduce((a, d, k) => { const p = S.pos[d.coin]; return a + (p ? p.q * (px[k] - p.avg) : 0); }, S.cash);
  for(let T = from; T <= end; T += D){ // T = 00:00 UTC, the candle that opened at T - D has just closed
    const ii = idx.map(m => m.get(T - D));
    if(ii.some(i => i == null || i < 91)) continue;
    const px = data.map((d, k) => d.c[ii[k]].c);
    if(T > from) data.forEach((d, k) => {
      const p = S.pos[d.coin]; if(!p) return;
      const f = -p.q * d.c[ii[k] - 1].c * (d.fund?.get(T - D) || 0); S.cash += f; p.pnl += f;
    });
    const eq = eqAt(px), day = {t:T, eq, moves:[]};
    data.forEach((d, k) => {
      const v = view(d.c, ii[k], data.length), P = px[k], old = S.pos[d.coin], now = old ? old.q * P / eq : 0;
      if(old && Math.sign(v.w) === Math.sign(now) && Math.abs(v.w - now) < band){ old.view = v; return; }
      const q = v.w * eq / P, dq = q - (old ? old.q : 0), fee = Math.abs(dq) * P * COST;
      let p = old; S.cash -= fee;
      if(!old || Math.sign(q) !== Math.sign(old.q)){
        if(old){
          const r = old.q * (P - old.avg); S.cash += r;
          S.hist.push({coin:d.coin, dir:old.q > 0 ? 'long' : 'short', opened:old.t, closed:T, e:old.e, x:P, pnl:old.pnl + r});
        }
        p = S.pos[d.coin] = {q, avg:P, e:P, t:T, pnl:-fee};
      }else{
        if(Math.abs(q) > Math.abs(old.q)) old.avg = (old.q * old.avg + dq * P) / q;
        else { const r = -dq * (P - old.avg); S.cash += r; old.pnl += r; }
        old.q = q; old.pnl -= fee;
      }
      p.view = v;
      day.moves.push({coin:d.coin, from:now, to:v.w, px:P, turn:!old || Math.sign(now) !== Math.sign(v.w)});
    });
    day.eq = eqAt(px); S.curve.push([T, +day.eq.toFixed(2)]); S.days.push(day);
  }
  const live = data.map(d => d.live ?? d.c[d.c.length - 1].c);
  S.equity = eqAt(live);
  data.forEach((d, k) => { const p = S.pos[d.coin]; if(p){ p.px = live[k]; p.open = p.pnl + p.q * (live[k] - p.avg); p.w = p.q * live[k] / S.equity; } });
  return S;
}
module.exports = {replay, view, D, L, BAND};
