// Every hour (Vercel cron, one path per hour): new pullback calls and what happened to the open ones. In the 08 UTC run also the daily trend bot message.
const {state} = require('./_state.js'), {on, send, photo, night, H} = require('./_tg.js');
const {load, loadAll, COINS, START} = require('./_hl.js'), {newCall, eventText, name, side, f, sk} = require('./_text.js'), {draw} = require('./_chart.js');
const sent = new Set(); let lastTest = 0;
function build(S){
  const day = S.days[S.days.length - 1], moves = day ? day.moves : [], pc = x => Math.round(Math.abs(x) * 100) + ' % účtu', side = x => x > 0 ? 'LONG' : 'SHORT', out = ['🤖 <b>Trendový bot, demo účet</b>', ''];
  for(const m of moves) out.push(m.turn ? `🔁 ${m.coin}: dnes otvoril <b>${side(m.to)}</b> za ${pc(m.to)}, cena ${f(m.px)}.` : `↕️ ${m.coin}: dnes zmenil veľkosť z ${pc(m.from)} na ${pc(m.to)}.`);
  if(!moves.length) out.push('Dnes nič nemenil.');
  for(const [coin, p] of Object.entries(S.pos)) out.push('', `${p.q > 0 ? '🟢' : '🔴'} <b>${coin} ${side(p.q)}</b> od ${f(p.e)}, teraz ${f(p.px)}\nOtočí sa, keď deň skončí ${p.q > 0 ? 'pod' : 'nad'} ${f(p.view.flip)}.`);
  const g = (S.equity / S.start - 1) * 100;
  out.push('', `Na účte má $${S.equity.toFixed(0)} (${g >= 0 ? '+' : '−'}${sk(Math.abs(g))} %).`, '<i>Nie je to finančné poradenstvo.</i>');
  return out.join('\n');
}
let me = ''; // public @name, so the app can open the chat with a prepared message
const botName = async () => me || (on() ? me = (await require('./_tg.js').call('getMe', {}).catch(() => ({}))).username || '' : '');
async function alerts(T, w){ // everything that happened in the hourly candle closed at T
  const all = await loadAll([...COINS, ...w.coins]); let n = 0;
  for(const L of all) for(const p of L.calls){
    if(p.t < START) continue;
    const o = {disable_notification:night()}, ev = p.ev.filter(e => e.t === T);
    if(p.t === T){ await photo(draw(L.c, p, {coin:name(L.coin), tag:side(p.dir), sub:'Nový call'}), newCall(L.coin, p, !COINS.includes(L.coin)), o); n++; }
    if(ev.length){ await send(ev.map(e => eventText(L.coin, p, e)).join('\n'), o); n++; }
  }
  if(all.bad.length) console.error('bez dát', all.bad.join(' '));
  return n;
}
async function priceAlerts(w){ // checked against the last closed hour and the price now, then removed from the list
  const hit = [];
  for(const c of new Set(w.alerts.map(a => a.coin))){ const L = await load(c).catch(() => null); if(!L) continue; const b = L.c[L.c.length - 1];
    for(const a of w.alerts) if(a.coin === c && (a.up ? Math.max(b[2], L.px) >= a.px : Math.min(b[3], L.px) <= a.px)) hit.push([a, L.px]); }
  if(!hit.length) return 0;
  await send(hit.map(([a, px]) => `🔔 <b>${name(a.coin)}</b> ${a.up ? 'vystúpil na' : 'klesol na'} ${f(a.px)}. Teraz je ${f(px)}. Plán dostaneš, keď napíšeš ${name(a.coin)}.`).join('\n'), {disable_notification:night()});
  const m = require('./_watch.js'), now = await m.read(); now.alerts = now.alerts.filter(x => !hit.some(([a]) => a.coin === x.coin && a.px === x.px)); await m.write(now); return 1;
}
async function guard(){ // the owner's open positions: missing stop, liquidation too close
  const m = require('./_watch.js'), w = await m.read(); if(!w.wallet) return 0;
  const g = require('./_guard.js'), r = g.warnings(await g.positions(w.wallet), w.told);
  if(r.text) await send(r.text, {disable_notification:night()});
  if(r.told.join() !== w.told.join()){ w.told = r.told; await m.write(w); }
  return r.text ? 1 : 0;
}
module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Cache-Control', 'no-store');
  const q = new URL(req.url, 'http://x').searchParams;
  if(q.get('status')) return res.status(200).json({on:on(), bot:await botName()});
  if(!on()) return res.status(200).json({sent:0, error:'TG_TOKEN / TG_CHAT chýba'});
  try{
    if(q.get('test')){
      if(Date.now() - lastTest < 60000) return res.status(429).json({error:'Skús o minútu'});
      lastTest = Date.now(); await require('./telegram.js').coinCall('BTC'); return res.status(200).json({sent:1});
    }
    const cron = /vercel-cron/.test(req.headers['user-agent'] || '');
    if(process.env.CRON_SECRET ? req.headers.authorization !== 'Bearer ' + process.env.CRON_SECRET : !cron) return res.status(401).json({error:'cron only'});
    const T = Math.floor(Date.now() / H) * H; if(sent.has(T)) return res.status(200).json({sent:0, dup:true});
    sent.add(T); const err = []; let n = 0;
    if(new Date(T).getUTCHours() === 8) await state().then(S => send(build(S))).then(() => n++).catch(e => err.push(e.message));
    const w = await require('./_watch.js').read().catch(e => { err.push(e.message); return {coins:[], alerts:[]}; });
    await priceAlerts(w).then(k => n += k).catch(e => err.push(e.message));
    await guard().then(k => n += k).catch(e => err.push(e.message));
    await alerts(T, w).then(k => n += k).catch(e => err.push(e.message));
    if(err.length) console.error(err.join(' | '));
    res.status(err.length ? 502 : 200).json({sent:n, err});
  }catch(e){ res.status(502).json({error:String(e && e.message || e)}); }
};
module.exports.build = build;
