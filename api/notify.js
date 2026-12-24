// One Telegram message a day (Vercel cron, 08:xx UTC): what the trend bot holds, what it changed and the price that would turn it.
// TG_TOKEN and TG_CHAT are set by the owner in Vercel, never in code.
const {state, D} = require('./_state.js');
const on = () => !!(process.env.TG_TOKEN && process.env.TG_CHAT), sent = new Set(); let lastTest = 0;
const f = x => { x = +x; const a = Math.abs(x); return a >= 1000 ? x.toLocaleString('en-US', {maximumFractionDigits:1}) : String(+x.toPrecision(5)); };
async function send(text){
  const r = await fetch(`https://api.telegram.org/bot${process.env.TG_TOKEN}/sendMessage`, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({chat_id:process.env.TG_CHAT, text, parse_mode:'HTML', disable_web_page_preview:true})});
  if(!r.ok) throw new Error('Telegram ' + r.status + (r.status === 401 ? ' (zlý token)' : r.status === 400 || r.status === 403 ? ' (zlé TG_CHAT, alebo si botovi nedal Start)' : ''));
}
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
module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Cache-Control', 'no-store');
  const q = new URL(req.url, 'http://x').searchParams;
  if(q.get('status')) return res.status(200).json({on:on()});
  if(!on()) return res.status(200).json({sent:0, error:'TG_TOKEN / TG_CHAT chýba'});
  try{
    if(q.get('test')){
      if(Date.now() - lastTest < 60000) return res.status(429).json({error:'Skús o minútu'});
      lastTest = Date.now(); await send('👋 J.A.R.V.I.S. je pripojený. Raz denne ráno sem príde, čo bot drží a čo zmenil.'); return res.status(200).json({sent:1});
    }
    const cron = /vercel-cron/.test(req.headers['user-agent'] || '');
    if(process.env.CRON_SECRET ? req.headers.authorization !== 'Bearer ' + process.env.CRON_SECRET : !cron) return res.status(401).json({error:'cron only'});
    const T = Math.floor(Date.now() / D) * D; if(sent.has(T)) return res.status(200).json({sent:0, dup:true});
    const text = build(await state()); await send(text); sent.add(T);
    res.status(200).json({sent:1});
  }catch(e){ res.status(502).json({error:String(e && e.message || e)}); }
};
module.exports.build = build;
