// Telegram messages after every 4h candle. Vercel calls this 6x a day (vercel.json). TG_TOKEN and TG_CHAT are set by the owner in Vercel, never in code.
// Each run covers exactly the last closed 4h window, so nothing has to be remembered between runs.
const {state, BAR} = require('./_state.js');
const on = () => !!(process.env.TG_TOKEN && process.env.TG_CHAT), sent = new Set(); let lastTest = 0;
const f = x => { x = +x; const a = Math.abs(x); return a >= 1000 ? x.toLocaleString('en-US', {maximumFractionDigits:1}) : String(+x.toPrecision(5)); };
async function send(text){
  const r = await fetch(`https://api.telegram.org/bot${process.env.TG_TOKEN}/sendMessage`, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({chat_id:process.env.TG_CHAT, text, parse_mode:'HTML', disable_web_page_preview:true})});
  if(!r.ok) throw new Error('Telegram ' + r.status + (r.status === 401 ? ' (zlý token)' : r.status === 400 || r.status === 403 ? ' (zlé TG_CHAT, alebo si botovi nedal Start)' : ''));
}
function build(S, T){
  const ev = S.events.filter(e => e.t > T - BAR && e.t <= T), out = [], name = e => `<b>${e.coin.replace(/^xyz:/, '')} ${e.dir === 'long' ? 'LONG 🟢' : 'SHORT 🔴'}</b>`, R = x => (x >= 0 ? '+' : '') + x.toFixed(2) + 'R';
  for(const e of ev){
    if(e.type === 'new' || e.type === 'signal'){
      const s = e.dir === 'long' ? 1 : -1, now = s * (e.price - e.e1) / e.e1 <= 0.003;
      out.push(`🎯 ${name(e)}\n${now ? 'Cena je pri vstupe' : 'Limitka, cena teraz ' + f(e.price)}\n\nVstup: <code>${f(e.e1)}</code> a <code>${f(e.e2)}</code>\nStop: <code>${f(e.sl)}</code>\nCieľ 1: <code>${f(e.tp1)}</code> (polovica, stop na vstup)\nCieľ 2: <code>${f(e.tp2)}</code>${e.type === 'signal' ? '\n\nDemo bot má plno, tento si neotvoril.' : ''}\n\nRiskuj max 1 % účtu. Nie je to finančné poradenstvo.`);
    }
    else if(e.type === 'fill') out.push(`▶️ ${name(e)}: vstup ${f(e.e1)} sa naplnil. Stop ${f(e.sl)}.`);
    else if(e.type === 'TP1') out.push(`✅ ${name(e)}: cieľ 1 (${f(e.tp1)}). Zober polovicu, stop posuň na vstup.`);
    else if(e.type === 'TP2') out.push(`🏁 ${name(e)}: cieľ 2 (${f(e.tp2)}), hotovo ${R(e.R)}.`);
    else if(e.type === 'SL') out.push(`🛑 ${name(e)}: stop ${f(e.sl)}, ${R(e.R)}.`);
    else if(e.type === 'BE') out.push(`⚖️ ${name(e)}: zvyšok zavretý na vstupe, spolu ${R(e.R)}.`);
    else if(e.type === 'missed' || e.type === 'expired') out.push(`⌛ ${name(e)}: cena na vstup neprišla, limitku ${f(e.e1)} zruš.`);
  }
  if(new Date(T).getUTCHours() === 8){ // one short morning summary
    const o = S.open.map(b => `${b.coin} ${b.dir === 'long' ? 'L' : 'S'} ${b.openR == null ? 'čaká na ' + f(b.e1) : R(b.openR)}`);
    out.push(`☕ Demo bot: $${S.equity.toFixed(0)} (${S.equity >= S.start ? '+' : ''}${((S.equity / S.start - 1) * 100).toFixed(1)} %)\n${o.length ? o.join('\n') : 'Nič otvorené.'}`);
  }
  return out;
}
module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Cache-Control', 'no-store');
  const q = new URL(req.url, 'http://x').searchParams;
  if(q.get('status')) return res.status(200).json({on:on()});
  if(!on()) return res.status(200).json({sent:0, error:'TG_TOKEN / TG_CHAT chýba'});
  try{
    if(q.get('test')){
      if(Date.now() - lastTest < 60000) return res.status(429).json({error:'Skús o minútu'});
      lastTest = Date.now(); await send('👋 J.A.R.V.I.S. je pripojený. Sem budú chodiť nové obchody a výsledky.'); return res.status(200).json({sent:1});
    }
    const cron = /vercel-cron/.test(req.headers['user-agent'] || '');
    if(process.env.CRON_SECRET ? req.headers.authorization !== 'Bearer ' + process.env.CRON_SECRET : !cron) return res.status(401).json({error:'cron only'});
    const T = Math.floor(Date.now() / BAR) * BAR; if(sent.has(T)) return res.status(200).json({sent:0, dup:true});
    const msgs = build(await state(), T); sent.add(T);
    for(const m of msgs) await send(m);
    res.status(200).json({sent:msgs.length});
  }catch(e){ res.status(502).json({error:String(e && e.message || e)}); }
};
module.exports.build = build;
