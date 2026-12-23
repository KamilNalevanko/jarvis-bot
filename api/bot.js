// Demo account of the 24/7 bot for the app (read only, no secrets).
const {state, seed} = require('./_state.js');
module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  try{
    const S = await state(), done = S.closed.filter(b => b.R != null), n = done.length;
    const pick = b => ({coin:b.coin, dir:b.dir, score:b.score, created:b.created, e1:b.e1, e2:b.e2, avg:b.avg, sl:b.sl, tp1:b.tp1, tp2:b.tp2});
    res.setHeader('Cache-Control', 's-maxage=600, stale-while-revalidate=3600');
    res.status(200).json({updated:Date.now(), from:seed.from, start:S.start, equity:+S.equity.toFixed(2), balance:+S.balance.toFixed(2),
      stats:{n, win:n ? done.filter(b => b.R > 0).length / n : 0, R:+done.reduce((a, b) => a + b.R, 0).toFixed(2)},
      open:S.open.map(b => ({...pick(b), R:b.openR})), closed:done.slice().reverse().slice(0, 30).map(b => ({...pick(b), closed:b.closed, why:b.why, R:+b.R.toFixed(2)}))});
  }catch(e){ res.setHeader('Cache-Control', 's-maxage=30'); res.status(502).json({error:String(e && e.message || e)}); }
};
