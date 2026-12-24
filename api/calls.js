// Pullback calls for the app (read only): what is active now and how the calls did since they went public.
const {load, loadAll, active, results, COINS, START} = require('./_hl.js'), {analyze} = require('./_text.js'), {vol, Z, T, STOP_Z} = require('./_odds.js');
const slim = (coin, p) => ({coin, dir:p.dir > 0 ? 'long' : 'short', t:p.t, state:p.state, e:p.e, f:p.f, sl:p.sl, stop:p.stop, tp:p.tp, hit:p.hit, rr:p.rr, avg:p.avg, r:+(p.end ? p.r : p.live || 0).toFixed(2), end:p.end || 0});
module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  const coin = new URL(req.url, 'http://x').searchParams.get('plan');
  try{
    if(coin !== null){ // ?plan=BTC: the same long and short plan the Telegram bot gives
      if(!/^(xyz:)?[A-Za-z0-9]{1,16}$/.test(coin)) return res.status(400).json({error:'coin'});
      const L = await load(coin), a = analyze(L), day = L.c[L.c.length - 25];
      res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=240');
      return res.status(200).json({coin, t:L.now, px:L.px, ch:day ? (L.px / day[4] - 1) * 100 : null, trend:L.day ? L.day.votes.reduce((x, y) => x + y, 0) : 0, odds:{v:+vol(L).toFixed(5), z:Z, t:T, stop:STOP_Z},
        plans:(a.plans || []).map(p => ({...slim(coin, p), kind:p.kind, now:!!p.now}))});
    }
    const all = await loadAll(), R = results(all);
    res.setHeader('Cache-Control', 's-maxage=120, stale-while-revalidate=600');
    res.status(200).json({updated:Date.now(), start:START, bad:all.bad, active:all.map(L => { const p = active(L); return p && {...slim(L.coin, p), px:L.px}; }).filter(Boolean),
      tested:COINS, stats:{calls:R.calls, done:R.done, win:R.win, r:+R.r.toFixed(2)}, last:R.list.slice(0, 10).map(p => slim(p.coin, p))});
  }catch(e){ res.setHeader('Cache-Control', 's-maxage=30'); res.status(502).json({error:String(e && e.message || e)}); }
};
