// Every hour (Vercel cron, one path per hour): new pullback calls and what happened to the open ones. In the 08 UTC run also the daily trend bot message.
const {state} = require('./_state.js'), {on, send, photo, night, H} = require('./_tg.js');
const {loadAll, active, START} = require('./_hl.js'), {newCall, eventText, name, side} = require('./_text.js'), {draw} = require('./_chart.js');
const sent = new Set(); let lastTest = 0;
const f = x => { x = +x; const a = Math.abs(x); return a >= 1000 ? x.toLocaleString('en-US', {maximumFractionDigits:1}) : String(+x.toPrecision(5)); };
function build(S){
  const day = S.days[S.days.length - 1], moves = day ? day.moves : [], pc = x => Math.round(Math.abs(x) * 100) + ' %', side = x => x > 0 ? 'LONG 🟢' : 'SHORT 🔴';
  const turn = moves.filter(m => m.turn), size = moves.filter(m => !m.turn), out = [];
  for(const m of turn) out.push(`🔁 <b>${m.coin}: nový smer ${side(m.to)}</b>, veľkosť ${pc(m.to)} účtu, cena ${f(m.px)}`);
  for(const m of size) out.push(`↕️ <b>${m.coin}</b> ${side(m.to)}: veľkosť z ${pc(m.from)} na ${pc(m.to)} účtu`);
  if(!out.length) out.push('Dnes bez zmeny.');
  out.push('');
  for(const [coin, p] of Object.entries(S.pos)) out.push(`<b>${coin} ${side(p.q)}</b> od ${f(p.e)}, teraz ${f(p.px)}\nOtočí sa, ak deň zavrie ${p.q > 0 ? 'pod' : 'nad'} ${f(p.view.flip)}`);
  const g = (S.equity / S.start - 1) * 100;
  out.push(`\nDemo účet: $${S.equity.toFixed(0)} (${g >= 0 ? '+' : ''}${g.toFixed(1)} %)\nNie je to finančné poradenstvo.`);
  return out.join('\n');
}
async function alerts(T){ // everything that happened in the hourly candle closed at T
  const all = await loadAll(); let n = 0;
  for(const L of all) for(const p of L.calls){
    if(p.t < START) continue;
    const o = {disable_notification:night()}, ev = p.ev.filter(e => e.t === T);
    if(p.t === T){ await photo(draw(L.c, p, {coin:name(L.coin), tag:side(p.dir), sub:'Nový call'}), newCall(L.coin, p), o); n++; }
    if(ev.length){ await send(ev.map(e => eventText(L.coin, p, e)).join('\n'), o); n++; }
  }
  if(all.bad.length) console.error('bez dát', all.bad.join(' '));
  return n;
}
module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Cache-Control', 'no-store');
  const q = new URL(req.url, 'http://x').searchParams;
  if(q.get('status')) return res.status(200).json({on:on()});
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
    await alerts(T).then(k => n += k).catch(e => err.push(e.message));
    if(err.length) console.error(err.join(' | '));
    res.status(err.length ? 502 : 200).json({sent:n, err});
  }catch(e){ res.status(502).json({error:String(e && e.message || e)}); }
};
module.exports.build = build;
