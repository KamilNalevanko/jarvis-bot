// Demo account of the 24/7 trend bot for the app (read only, no secrets).
const {state, FROM} = require('./_state.js');
module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  try{
    const S = await state(), n = S.hist.length;
    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=1800');
    res.status(200).json({kind:'trend', open:[], closed:[], updated:Date.now(), from:FROM, start:S.start, equity:+S.equity.toFixed(2),
      stats:{n, win:n ? S.hist.filter(h => h.pnl > 0).length / n : 0},
      pos:Object.entries(S.pos).map(([coin, p]) => ({coin, dir:p.q > 0 ? 'long' : 'short', votes:p.view.votes, w:+p.w.toFixed(3), target:+p.view.w.toFixed(3), usd:+Math.abs(p.q * p.px).toFixed(2), qty:p.q, e:p.e, avg:p.avg, since:p.t, px:p.px, flip:p.view.flip, pnl:+p.open.toFixed(2)})),
      hist:S.hist.slice(-20).reverse().map(h => ({...h, pnl:+h.pnl.toFixed(2)})),
      curve:S.curve.slice(-180)});
  }catch(e){ res.setHeader('Cache-Control', 's-maxage=30'); res.status(502).json({error:String(e && e.message || e)}); }
};
