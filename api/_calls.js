// Pullback calls: a strong 48h move in the direction of the daily trend, limits at 0.618 and 0.786 of its retrace, stop behind the origin.
// One simulator for the backtest, /api/calls and Telegram. Levels are frozen when the call is announced.
const H = 36e5, D = 864e5, L = [10, 20, 30, 60, 90];
const WIN = 48, KA = 2.5, KB = 1.5, PULL = 0.25, E = [0.618, 0.786], SL = 1.1, TP = [0.3, 0], WAIT = 5 * D, HOLD = 14 * D, COST = 0.0005;

// daily candles [t,o,h,l,c] -> what was known when each UTC day opened
function daily(d){
  const m = new Map();
  for(let i = 91; i <= d.length; i++){ // i = the day being traded, uses only days before it
    let a = 0; for(let j = i - 14; j < i; j++) a += (d[j][2] - d[j][3]) / d[j][4];
    const votes = L.map(n => d[i - 1][4] > d[i - 1 - n][4] ? 1 : -1);
    m.set(d[i - 1][0] + D, {atr:a / 14, votes, v:votes.reduce((x, y) => x + y, 0)});
  }
  return m;
}
// the last 48h leg on closed hourly candles c[0..i]
function leg(c, i){
  let hi = -Infinity, lo = Infinity, ih = 0, il = 0;
  for(let j = i - WIN + 1; j <= i; j++){ if(c[j][2] >= hi){ hi = c[j][2]; ih = j; } if(c[j][3] <= lo){ lo = c[j][3]; il = j; } }
  const s = ih > il ? 1 : -1, len = hi - lo, top = s > 0 ? hi : lo, px = c[i][4];
  return {s, len, top, org:s > 0 ? lo : hi, px, back:s * (top - px) / len, t0:c[Math.min(ih, il)][0], t1:c[Math.max(ih, il)][0]};
}
function plan(g, k){ // k = size of the leg in average daily ranges
  const at = x => g.top - g.s * g.len * x, e = E.map(at), sl = at(SL), tp = TP.map(at), avg = (e[0] + e[1]) / 2, risk = Math.abs(avg - sl);
  return {dir:g.s, e, sl, tp, avg, risk, k, rr:tp.map(x => Math.abs(x - avg) / risk), top:g.top, org:g.org};
}
// c = closed hourly candles, days = daily() map. Returns every call with its result in R (1R = planned risk with both entries filled).
function replay(c, days, {from = 0, min = KA, cost = COST, trend = true} = {}){
  const out = []; let p = null;
  for(let i = WIN; i < c.length; i++){
    const [t, o, h, l, cl] = c[i];
    if(p){
      const s = p.dir, lo = s > 0 ? l : h, hi = s > 0 ? h : l; let fresh = false;
      const ev = (type, px) => p.ev.push({type, px, t:t + H}), end = st => { p.state = st; p.end = t + H; p = null; };
      if(!p.hit) for(let j = 0; j < 2; j++) if(!p.f[j] && s * (lo - p.e[j]) <= 0){
        p.f[j] = 1; p.pos = (p.pos * p.q + p.e[j] * 0.5) / (p.q + 0.5); p.q += 0.5; p.cash -= p.e[j] * 0.5 * cost; fresh = true; p.state = 'open'; p.t1 = p.t1 || t; ev('E' + (j + 1), p.e[j]);
      }
      if(!p.q){
        if(s * (hi - p.tp[1]) > 0){ ev('gone', p.tp[1]); end('gone'); }
        else if(t + H - p.t >= WAIT){ ev('expired', cl); end('expired'); }
      }else{
        const out1 = (w, px) => { p.cash += w * s * (px - p.pos) - w * px * cost; p.q -= w; p.r = p.cash / p.risk; };
        if(s * (lo - p.stop) <= 0){ const px = !fresh && s * (o - p.stop) < 0 ? o : p.stop; out1(p.q, px); ev(p.hit ? 'BE' : 'SL', px); end(p.hit ? 'win' : 'loss'); }
        else{
          if(!fresh) while(p.hit < 2 && s * (hi - p.tp[p.hit]) >= 0){ out1(p.hit ? p.q : p.q / 2, p.tp[p.hit]); p.hit++; p.stop = p.pos; ev('TP' + p.hit, p.tp[p.hit - 1]); }
          if(p.hit === 2) end('win'); else if(t + H - p.t1 >= HOLD){ out1(p.q, cl); ev('time', cl); end(p.r > 0 ? 'win' : 'loss'); }
          else p.live = (p.cash + p.q * s * (cl - p.pos)) / p.risk;
        }
      }
      if(p) continue;
    }
    if(t + H < from) continue;
    const d = days.get(Math.floor((t + H - 1) / D) * D); if(!d) continue;
    const g = leg(c, i), k = g.len / cl / d.atr;
    if(k < min || g.back < PULL || g.back >= E[0] || (trend && g.s * d.v <= 0)) continue;
    p = {...plan(g, k), t:t + H, px:cl, votes:d.votes, state:'wait', f:[0, 0], q:0, pos:0, cash:0, r:0, hit:0, stop:0, ev:[]}; p.stop = p.sl; out.push(p);
  }
  return out;
}
module.exports = {replay, daily, leg, plan, WIN, KA, KB, E, PULL, H, D};
