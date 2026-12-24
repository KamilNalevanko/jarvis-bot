// Telegram webhook: calls on request. Only messages signed with our secret and written in the owner's chat are answered.
const fs = require('fs'), path = require('path'), {on, secret, call, send, photo} = require('./_tg.js');
const {load, loadAll, info, active, results, COINS} = require('./_hl.js'), {analyze, levels, STATE, name, side, dot, R, NOTE, f} = require('./_text.js'), {draw} = require('./_chart.js'), {state} = require('./_state.js');
const HOOK = 'https://jarvis-ecru-mu-12.vercel.app/api/telegram?v=1', APP = 'https://jarvis-ecru-mu-12.vercel.app';
const ALIAS = {BITCOIN:'BTC', XBT:'BTC', ETHEREUM:'ETH', ETHER:'ETH', SOLANA:'SOL', RIPPLE:'XRP', DOGECOIN:'DOGE', ZCASH:'ZEC', PEPE:'kPEPE', BONK:'kBONK', SHIB:'kSHIB', FLOKI:'kFLOKI', XAU:'xyz:GOLD', ZLATO:'xyz:GOLD', GOLD:'xyz:GOLD', XAG:'xyz:SILVER', STRIEBRO:'xyz:SILVER', NVIDIA:'xyz:NVDA', ROPA:'xyz:CL', OIL:'xyz:CL'};
let names = null;
async function universe(){
  if(names && Date.now() - names.t < 36e5) return names.m;
  const [a, b] = await Promise.all([info({type:'meta'}), info({type:'meta', dex:'xyz'}).catch(() => ({universe:[]}))]), m = new Map();
  for(const u of b.universe) if(!u.isDelisted) m.set(u.name.replace('xyz:', '').toUpperCase(), u.name);
  for(const u of a.universe) if(!u.isDelisted) m.set(u.name.toUpperCase(), u.name);
  names = {t:Date.now(), m}; return m;
}
const WORDS = new Set('A NA MI DAJ CALL PRE TERAZ CO JE ME TO SA SI TY VIES MOZES DO BY AKO NIE ANO THE'.split(' '));
async function findCoin(text){
  const m = await universe(), w = text.toUpperCase().normalize('NFD').replace(/[^A-Z0-9$ ]/g, ' ').split(/\s+/).filter(Boolean), get = x => { x = x.replace(/^\$/, '').replace(/(USDT|USDC|USD)$/, '') || x; return ALIAS[x] || m.get(x); };
  if(w.length === 1) return get(w[0]);
  for(const x of w) if(x[0] === '$' && get(x)) return get(x);
  for(const x of w) if(ALIAS[x] || COINS.includes(x)) return get(x);
  for(const x of w) if(x.length > 1 && !WORDS.has(x) && get(x)) return get(x);
}
async function coinCall(coin){
  const [L, S] = await Promise.all([load(coin), coin === 'BTC' || coin === 'ETH' ? state().catch(() => null) : null]), a = analyze(L, S && S.pos[coin]);
  await photo(draw(L.c.concat(L.now % 36e5 > 6e4 && L.c.length ? [[L.now, L.c[L.c.length - 1][4], Math.max(L.c[L.c.length - 1][4], L.px), Math.min(L.c[L.c.length - 1][4], L.px), L.px]] : []), a.p, {coin:name(coin), tag:a.tag, sub:a.sub, levels:a.levels}), a.text);
}
async function listCalls(){
  const all = await loadAll(), act = [], soon = [];
  for(const L of all){ const p = active(L), a = p ? null : analyze(L);
    if(p) act.push(`${dot(p.dir)} <b>${name(L.coin)} ${side(p.dir)}</b>: ${STATE(p)}${p.q ? ', ' + R(p.live || 0) : ''}\n${levels(p)}`);
    else if(a.sub.startsWith('Pohyb je silný')) soon.push(`${dot(a.p.dir)} ${name(L.coin)} ${side(a.p.dir)}, zóna ${f(a.p.e[0])} až ${f(a.p.e[1])}`);
  }
  await send(`🎯 <b>Aktívne cally</b>\n\n${act.join('\n\n') || 'Teraz žiadny. Keď sa niečo objaví, napíšem ti sám.'}${soon.length ? `\n\n👀 <b>Chystá sa</b>\n${soon.join('\n')}` : ''}\n\nStrážim: ${COINS.join(', ')}. Iný coin mi stačí napísať.\n<i>${NOTE}</i>`);
}
async function stats(){
  const [all, S] = await Promise.all([loadAll(), state()]), q = results(all), g = (S.equity / S.start - 1) * 100;
  await send(`📊 <b>Výsledky</b>\n\n<b>Cally</b> (naživo od 24. 12. 2026)\n${q.calls ? `Spolu ${q.calls}, dokončených obchodov ${q.done}, v zisku ${q.win}, súčet ${R(q.r)}` : 'Zatiaľ žiadny call.'}${q.list.slice(0, 5).map(p => `\n${p.r > 0 ? '✅' : '❌'} ${name(p.coin)} ${side(p.dir)} ${R(p.r)}`).join('')}\n\n<b>Trendový bot</b> (demo)\n$${S.equity.toFixed(0)} z $${S.start} (${g >= 0 ? '+' : ''}${g.toFixed(1).replace('.', ',')} %)\n\n<b>Ako dopadli testy na starých dátach</b>\nCally 2020–2026: 475 obchodov, od 2024 v priemere +0,05R, k TP1 došlo asi 6 z 10.\nTrendový bot 2021–2026: každý rok v pluse (+2 až +27 %), najhorší prepad 25 %.\n\n<i>1R = to, čo riskuješ na jeden obchod. ${NOTE}</i>`);
}
const HELP = `👋 <b>Som J.A.R.V.I.S.</b>\n\nNapíš mi coin a pošlem graf s plánom: <b>BTC</b>, <b>ZEC</b>, <b>zlato</b>, <b>NVDA</b>, alebo „daj call na eth“.\n\n🎯 <b>Cally</b>: čo je práve aktívne\n🤖 <b>Trend bot</b>: čo drží na BTC a ETH\n📊 <b>Výsledky</b>: ako sa mi darí\n\nSám ti napíšem, keď vznikne nový call, naplní sa vstup, padne TP alebo SL. Kontrolujem raz za hodinu, od 22:00 do 7:00 píšem potichu.\n\n<a href="${APP}">Otvoriť appku</a>\n<i>${NOTE}</i>`;
async function reply(text){
  const t = text.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if(/^\/start|^\/pomoc|^\/help|pomoc/.test(t)) return send(HELP);
  if(/^\/cally|cally|setup/.test(t)) return listCalls();
  if(/^\/vysledky|vysledk/.test(t)) return stats();
  if(/^\/bot\b|trend ?bot/.test(t)) return send(require('./notify.js').build(await state()));
  const coin = await findCoin(t.replace(/^\/(call)?/, '')); if(coin) return coinCall(coin);
  return send('Tomuto nerozumiem. Napíš mi coin, napríklad <b>ETH</b>, alebo ťukni na tlačidlo dole.');
}
async function setup(){ // runs once; afterwards the webhook already points here and nothing changes
  if((await call('getWebhookInfo')).url === HOOK) return 'už nastavené';
  const fd = new FormData(); fd.append('photo', JSON.stringify({type:'static', photo:'attach://pic'})); fd.append('pic', new Blob([fs.readFileSync(path.join(process.cwd(), 'bot.jpg'))], {type:'image/jpeg'}), 'bot.jpg');
  let pic = 'ok'; try{ await call('setMyProfilePhoto', fd); }catch(e){ pic = e.message; }
  await call('setMyCommands', {commands:[['btc', 'Call na BTC'], ['eth', 'Call na ETH'], ['call', 'Call na coin, napr. /call ZEC'], ['cally', 'Aktívne cally'], ['bot', 'Čo drží trendový bot'], ['vysledky', 'Ako sa darí'], ['pomoc', 'Čo viem']].map(([command, description]) => ({command, description}))});
  await call('setMyDescription', {description:'Obchodný pomocník J.A.R.V.I.S. Napíš coin a pošlem graf s plánom: vstupy, SL a TP. Sám sa ozvem, keď vznikne nový call. Nie je to finančné poradenstvo.'});
  await call('setMyShortDescription', {short_description:'Cally s grafom na vyžiadanie aj automaticky.'});
  await call('setWebhook', {url:HOOK, secret_token:secret(), allowed_updates:['message'], drop_pending_updates:true});
  await send(HELP); return 'nastavené, profilovka: ' + pic;
}
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if(!on()) return res.status(200).json({error:'TG_TOKEN / TG_CHAT chýba'});
  if(req.method !== 'POST'){
    if(!/[?&]setup=1/.test(req.url)) return res.status(404).json({error:'nič tu nie je'});
    try{ return res.status(200).json({ok:await setup()}); }catch(e){ return res.status(502).json({error:String(e.message)}); }
  }
  if(req.headers['x-telegram-bot-api-secret-token'] !== secret()) return res.status(401).json({error:'neplatný podpis'});
  const m = req.body && req.body.message;
  if(m && m.text && String(m.chat.id) === String(process.env.TG_CHAT) && Date.now() / 1000 - m.date < 300){
    try{ call('sendChatAction', {chat_id:process.env.TG_CHAT, action:'typing'}).catch(() => {}); await reply(m.text); }
    catch(e){ console.error(e); await send('⚠️ Teraz sa mi nepodarilo načítať ceny. Skús to o minútu.').catch(() => {}); }
  }
  res.status(200).json({ok:true}); // always 200, otherwise Telegram repeats the message
};
Object.assign(module.exports, {reply, findCoin, coinCall});
