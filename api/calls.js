// Pullback calls for the app (read only): what is active now and how the calls did since they went public.
const {loadAll, active, results, START} = require('./_hl.js');
const slim = (coin, p) => ({coin, dir:p.dir > 0 ? 'long' : 'short', t:p.t, state:p.state, e:p.e, f:p.f, sl:p.sl, stop:p.stop, tp:p.tp, hit:p.hit, rr:p.rr, avg:p.avg, r:+(p.end ? p.r : p.live || 0).toFixed(2), end:p.end || 0});
module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  try{
    const all = await loadAll(), R = results(all);
    res.setHeader('Cache-Control', 's-maxage=120, stale-while-revalidate=600');
    res.status(200).json({updated:Date.now(), start:START, bad:all.bad, active:all.map(L => { const p = active(L); return p && {...slim(L.coin, p), px:L.px}; }).filter(Boolean),
      stats:{calls:R.calls, done:R.done, win:R.win, r:+R.r.toFixed(2)}, last:R.list.slice(0, 10).map(p => slim(p.coin, p))});
  }catch(e){ res.setHeader('Cache-Control', 's-maxage=30'); res.status(502).json({error:String(e && e.message || e)}); }
};
