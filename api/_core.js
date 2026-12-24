// The one and only trade simulator: used by the backtest, by /api/bot (demo account) and by /api/notify (Telegram).
// Event driven, no look-ahead: a signal exists only after its 4h candle closed, orders are then walked on 1h candles,
// inside one candle the stop counts before the targets, and targets count only from the candle after the fill.
const H = 36e5, BAR = 4 * H, FEE_T = 0.00045, FEE_M = 0.00015;
const RULES = {min:9, rr:2, adx:20, htf:true, max:3, dirCap:2, pauseH:24, waitH:192, risk:1, pendingCounts:true, ran:1};

// data: [{coin, sig:[{t (open time of the 4h candle), dir, sc, rr2, adx, h, close, e1, e2, sl, tp1, tp2, avg}], H1:[1h candles]}]
function simulate(data, start, end, cfg0 = {}){
  const cfg = {...RULES, ...cfg0}, S = {balance:1000, start:1000, open:[], closed:[], events:[], curve:[]}, lastStop = {}, lastMiss = {}, lastSig = {};
  const by = data.map(d => { const m = new Map(); for(const s of d.sig) m.set(s.t, s); return {coin:d.coin, m, H1:d.H1, k:0}; });
  const cd = Object.fromEntries(by.map(d => [d.coin, d])), px = {};
  const ev = (type, b, t, extra = {}) => S.events.push({type, t, id:b.id, coin:b.coin, dir:b.dir, e1:b.e1, e2:b.e2, sl:b.sl0, tp1:b.tp1, tp2:b.tp2, score:b.score, ...extra});
  const held = b => b.filled > 0;
  const canHold = (b, list) => list.length < cfg.max && !(cfg.dirCap && list.filter(x => x.dir === b.dir).length >= cfg.dirCap);
  const finish = (b, why, t) => {
    S.open = S.open.filter(x => x !== b); b.closed = t; b.why = why;
    if(why === 'SL') lastStop[b.coin] = t;
    if(!held(b)) lastMiss[b.coin + b.dir] = t;
    else { b.R = b.pnl; S.balance += b.pnl * b.riskUsd; S.curve.push([t, +S.balance.toFixed(2)]); }
    S.closed.push(b); ev(why, b, t, {R:held(b) ? b.pnl : null});
  };
  const sell = (b, q, p, fee) => { q = Math.min(q, b.qty); b.pnl += (b.dir === 'long' ? 1 : -1) * (p - b.avg) * q - p * q * fee; b.qty -= q; };
  const step = (b, c) => {
    const L = b.dir === 'long', reach = p => L ? c.h >= p : c.l <= p, against = p => L ? c.l <= p : c.h >= p, t = c.t + H, before = b.filled;
    if(!held(b) && t > b.expires) return finish(b, 'expired', t);
    if(!b.t1) for(const g of b.legs) if(!g.f && against(g.px)){
      if(!held(b) && !cfg.pendingCounts && !canHold(b, S.open.filter(held))) return finish(b, 'full', t);
      b.avg = b.qty ? (b.avg * b.qty + g.px * g.q) / (b.qty + g.q) : g.px; b.qty += g.q; b.filled += g.q; b.pnl -= g.px * g.q * FEE_M; g.f = true;
      if(before === 0 && g === b.legs.find(x => x.f)){ b.tFill = t; ev('fill', b, t); }
    }
    if(!held(b)){ if(reach(b.tp1)) finish(b, 'missed', t); return; }
    if(against(b.sl)){ sell(b, b.qty, b.sl, FEE_T); return finish(b, b.t1 ? 'BE' : 'SL', t); }
    if(before === 0) return;
    if(!b.t1 && reach(b.tp1)){ sell(b, b.filled / 2, b.tp1, FEE_M); b.t1 = true; b.sl = b.avg; ev('TP1', b, t); }
    if(b.t1 && reach(b.tp2)){ sell(b, b.qty, b.tp2, FEE_M); finish(b, 'TP2', t); }
  };
  for(let T = Math.ceil(start / BAR) * BAR; T <= end; T += BAR){ // T = a 4h candle has just closed
    const picks = [];
    for(const d of by){
      const g = d.m.get(T - BAR); if(!g) continue; const s = g.dir === 'long' ? 1 : -1;
      if(g.sc < cfg.min || g.rr2 < cfg.rr || g.adx == null || g.adx < cfg.adx || (cfg.htf && g.h * s < 1) || s * (g.close - g.e1) >= cfg.ran * s * (g.tp1 - g.e1) && s * (g.close - g.e1) > 0) continue;
      if(cfg.filter && !cfg.filter(g, s, d.coin, T)) continue;
      picks.push({coin:d.coin, g});
    }
    picks.sort((a, b) => b.g.sc - a.g.sc);
    for(const {coin, g} of picks){
      if(S.open.some(b => b.coin === coin)) continue;
      const slots = cfg.pendingCounts ? S.open : S.open.filter(held);
      const k = coin + g.dir, again = T - (lastSig[k] ?? -1e15) <= 2 * BAR; lastSig[k] = T;
      if(!canHold(g, slots)){ if(!again) ev('signal', {id:k + T, coin, dir:g.dir, e1:g.e1, e2:g.e2, sl0:g.sl, tp1:g.tp1, tp2:g.tp2, score:g.sc}, T, {price:g.close}); continue; }
      if(cfg.pauseH && lastStop[coin] != null && T - lastStop[coin] < cfg.pauseH * H) continue;
      if(lastMiss[coin + g.dir] != null && T - lastMiss[coin + g.dir] < BAR) continue;
      const q = 1 / Math.abs(g.avg - g.sl); // 1 R = distance from the average entry to the stop
      const b = {id:coin + '-' + T, coin, dir:g.dir, score:g.sc, rr:g.rr2, e1:g.e1, e2:g.e2, sl0:g.sl, sl:g.sl, tp1:g.tp1, tp2:g.tp2, created:T, expires:T + cfg.waitH * H, price:g.close,
        legs:[{px:g.e1, q:q / 2}, {px:g.e2, q:q / 2}], qty:0, filled:0, avg:null, pnl:0, t1:false, riskUsd:S.balance * cfg.risk / 100};
      S.open.push(b); ev('new', b, T, {price:g.close});
    }
    for(let h = 0; h < 4; h++){
      const t = T + h * H; if(t + H > end) break;
      for(const b of S.open.slice()){ const d = cd[b.coin]; while(d.k < d.H1.length && d.H1[d.k].t < t) d.k++; const c = d.H1[d.k]; if(c && c.t === t){ px[b.coin] = c.c; step(b, c); } }
    }
  }
  for(const b of S.open){ const p = px[b.coin] ?? b.price; b.mark = p; b.openR = held(b) ? b.pnl + (b.dir === 'long' ? 1 : -1) * (p - b.avg) * b.qty : null; }
  S.equity = S.balance + S.open.reduce((a, b) => a + (b.openR || 0) * b.riskUsd, 0);
  return S;
}

// engine taken straight from the app page, so the site, the bot and the backtest can never disagree
const TFMS = {'15m':9e5, '1h':36e5, '4h':144e5, '1d':864e5, '1w':6048e5}, HTF = {'15m':'1h', '1h':'4h', '4h':'1d', '1d':'1w'}, TFLABEL = {'15m':'15m', '1h':'1h', '4h':'4h', '1d':'1D', '1w':'1W'};
function loadEngine(html){
  const js = html.match(/<script>([\s\S]*?)<\/script>/g).pop().replace(/<\/?script>/g, ''), a = js.indexOf('function ema('), b = js.indexOf('\nfunction composeCall(');
  if(a < 0 || b < 0) throw new Error('engine markers not found');
  return new Function('TFMS', 'HTF', 'TFLABEL', 'tr', 'fmt', 'document', 'S', 'state', js.slice(a, b) + '\nreturn {analyze, bestCall};')(TFMS, HTF, TFLABEL, en => en, x => String(x), {addEventListener(){}}, () => ({}), {});
}
function resample(C, ms){ const out = []; for(const c of C){ const t = Math.floor(c.t / ms) * ms, l = out[out.length - 1]; if(l && l.t === t){ l.h = Math.max(l.h, c.h); l.l = Math.min(l.l, c.l); l.c = c.c; l.v += c.v; } else out.push({...c, t}); } return out; }
function signals(E, C, from){ // every closed 4h candle since `from`, each seen with the 400 candles known at that moment
  const out = [];
  for(let i = 399; i < C.length; i++){
    if(C[i].t < from) continue;
    const win = C.slice(i - 399, i + 1); let A, B; try{ A = E.analyze(win, resample(win, TFMS['1d']), null, '4h'); B = E.bestCall(A); }catch(e){ continue; }
    const p = B.plan; if(!p || B.sc.score < 7) continue;
    out.push({t:C[i].t, close:C[i].c, dir:B.dir, sc:+B.sc.score.toFixed(2), rr2:p.rr2, adx:A.ind.adx, h:A.htf.score, e1:p.e1, e2:p.e2, sl:p.sl, tp1:p.tp1, tp2:p.tp2, avg:p.avg});
  }
  return out;
}
module.exports = {simulate, loadEngine, signals, RULES, BAR, H};
