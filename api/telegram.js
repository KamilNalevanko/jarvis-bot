// Telegram webhook: calls on request. Only messages signed with our secret and written in the owner's chat are answered.
const fs = require('fs'), path = require('path'), {on, secret, call, send, keyboard, photo} = require('./_tg.js');
const {load, loadAll, info, active, results, COINS} = require('./_hl.js'), {analyze, levels, STATE, name, side, dot, R, NOTE, f} = require('./_text.js'), {draw} = require('./_chart.js'), {state} = require('./_state.js'), watch = require('./_watch.js'), odds = require('./_odds.js'), guard = require('./_guard.js');
const HOOK = 'https://jarvis-ecru-mu-12.vercel.app/api/telegram?v=4', APP = 'https://jarvis-ecru-mu-12.vercel.app';
const ALIAS = {BITCOIN:'BTC', XBT:'BTC', ETHEREUM:'ETH', ETHER:'ETH', SOLANA:'SOL', RIPPLE:'XRP', DOGECOIN:'DOGE', ZCASH:'ZEC', PEPE:'kPEPE', BONK:'kBONK', SHIB:'kSHIB', FLOKI:'kFLOKI', XAU:'xyz:GOLD', ZLATO:'xyz:GOLD', GOLD:'xyz:GOLD', XAG:'xyz:SILVER', STRIEBRO:'xyz:SILVER', NVIDIA:'xyz:NVDA', ROPA:'xyz:CL', OIL:'xyz:CL'};
let names = null;
async function universe(){
  if(names && Date.now() - names.t < 36e5) return names.m;
  const [a, b] = await Promise.all([info({type:'meta'}), info({type:'meta', dex:'xyz'}).catch(() => ({universe:[]}))]), m = new Map();
  for(const u of b.universe) if(!u.isDelisted) m.set(u.name.replace('xyz:', '').toUpperCase(), u.name);
  for(const u of a.universe) if(!u.isDelisted) m.set(u.name.toUpperCase(), u.name);
  names = {t:Date.now(), m}; return m;
}
const WORDS = new Set('A NA MI DAJ CALL PRE TERAZ CO JE ME TO SA SI TY VIES MOZES DO BY AKO NIE ANO THE UPOZORNI UPOZORNENIE KED BUDE CENA STRAZ NESTRAZ PRIDAJ ODOBER NAD POD SANCA SANCU ZE PRIDE KLESNE STUPNE DOSIAHNE PRAVDEPODOBNOST AKA AKU'.split(' '));
async function findCoin(text){
  const m = await universe(), w = text.toUpperCase().normalize('NFD').replace(/[^A-Z0-9$ ]/g, ' ').split(/\s+/).filter(Boolean), get = x => { x = x.replace(/^\$/, '').replace(/^1000(?=[A-Z])/, 'K').replace(/(USDT|USDC|USD)$/, '') || x; return ALIAS[x] || m.get(x); };
  if(w.length === 1) return get(w[0]);
  for(const x of w) if(x[0] === '$' && get(x)) return get(x);
  for(const x of w) if(ALIAS[x] || COINS.includes(x)) return get(x);
  for(const x of w) if(x.length > 1 && !WORDS.has(x) && get(x)) return get(x);
}
async function buttons(coin, a, w){
  const rows = [[{text:'🔄 Obnoviť', callback_data:'r:' + coin}]], px = a && a.near; w = w || await watch.read().catch(() => null);
  if(w && !COINS.includes(coin)) rows[0].push(w.coins.includes(coin) ? {text:'➖ Nestrážiť', callback_data:'d:' + coin} : {text:'➕ Strážiť ' + name(coin), callback_data:'w:' + coin});
  if(px) rows.push([{text:`🔔 Upozorniť na vstupe ${f(px)}`, callback_data:`u:${coin}:${+px.toPrecision(5)}`}]);
  return rows;
}
async function coinCall(coin){
  const [L, S] = await Promise.all([load(coin), coin === 'BTC' || coin === 'ETH' ? state().catch(() => null) : null]), a = analyze(L, S && S.pos[coin]);
  await photo(draw(L.c.concat(L.now % 36e5 > 6e4 && L.c.length ? [[L.now, L.c[L.c.length - 1][4], Math.max(L.c[L.c.length - 1][4], L.px), Math.min(L.c[L.c.length - 1][4], L.px), L.px]] : []), a.p, {coin:name(coin), tag:a.tag, sub:a.sub, levels:a.levels}), a.text, {inline:await buttons(coin, a)});
}
async function listCalls(){
  const w = await watch.read().catch(() => ({coins:[]})), all = await loadAll([...COINS, ...w.coins]), act = [], soon = [];
  for(const L of all){ const p = active(L), a = p ? null : analyze(L);
    if(p) act.push(`${dot(p.dir)} <b>${name(L.coin)} ${side(p.dir)}</b>: ${STATE(p)}${p.q ? ', teraz ' + R(p.live || 0) : ''}\n${levels(p)}`);
    else if(a.strong) soon.push(`${dot(a.p.dir)} ${name(L.coin)} ${side(a.p.dir)}, vstup ${f(a.p.e[0])} až ${f(a.p.e[1])}`);
  }
  await send(`🎯 <b>Aktívne cally</b>\n\n${act.join('\n\n') || 'Teraz žiadny. Keď nejaký vznikne, hneď ti napíšem.'}${soon.length ? `\n\n👀 <b>Chystá sa</b>\n${soon.join('\n')}` : ''}\n\nPlán na ktorýkoľvek trh dostaneš, keď mi napíšeš jeho názov.\n<i>${NOTE}</i>`);
}
async function stats(){
  const [all, S] = await Promise.all([loadAll(), state()]), q = results(all), g = (S.equity / S.start - 1) * 100;
  const eu = (x, n) => x.toFixed(n).replace('.', ',');
  await send(`📊 <b>Výsledky</b>\n\n<b>Cally naživo od 24. 12. 2026</b>\n${q.calls ? `Callov ${q.calls}, dokončených obchodov ${q.done}, z toho ziskových ${q.win}. Spolu ${R(q.r)}.` : 'Zatiaľ žiadny call nevznikol.'}${q.list.slice(0, 5).map(p => `\n${p.r > 0 ? '✅' : '❌'} ${name(p.coin)} ${side(p.dir)} ${R(p.r)}`).join('')}\n\n<b>Trendový bot (demo účet)</b>\nZačal s $${S.start}, teraz má $${eu(S.equity, 0)} (${g >= 0 ? '+' : '−'}${eu(Math.abs(g), 1)} %).\n\n<b>Test na starých dátach</b>\nCally 2020–2026: 642 obchodov, od roku 2024 v priemere +0,04R. Prvý cieľ splnilo asi 6 z 10.\nTrendový bot 2021–2026: každý rok v zisku (2 až 27 %), najhorší prepad 25 %.\n\n<i>1R je suma, ktorú na obchod riskuješ. Pri riziku 10 $ je +0,5R zisk 5 $. ${NOTE}</i>`);
}
const HELP = `👋 <b>Som J.A.R.V.I.S., tvoj obchodný pomocník.</b>

<b>Plán na trh:</b> napíš jeho názov, napríklad <b>BTC</b>, <b>ZEC</b>, <b>zlato</b> alebo <b>NVDA</b>. Pošlem graf so vstupmi, cieľmi a stopom pre long aj short. Poznám všetky trhy z Hyperliquidu vrátane akcií.

<b>Stráženie:</b> desať veľkých coinov strážim stále. Ďalší pridáš správou „stráž ZEC“, vyhodíš ho cez „nestráž ZEC“.

<b>Upozornenie na cenu:</b> napíš „upozorni BTC 50000“.

<b>Šanca:</b> napíš „šanca BTC 50000“ a poviem ti, ako pravdepodobne tam cena príde.

<b>Tvoje pozície:</b> pošli mi verejnú adresu peňaženky (0x…). Ozvem sa, keď pozícii chýba stop alebo je blízko likvidácie. Kľúč nikdy neposielaj.

<b>Tlačidlá dole:</b> vyber si vlastné, napríklad „tlačidlá BTC ZEC NVDA“. Všetko ostatné nájdeš v Menu vľavo od písania.

Nový call ti pošlem sám. Ozvem sa aj vtedy, keď sa naplní vstup, splní cieľ alebo padne stop. Pozerám sa raz za hodinu a od 22:00 do 7:00 píšem bez zvuku.

<a href="${APP}">Otvoriť appku</a>
<i>${NOTE}</i>`;
async function listWatch(){
  const w = await watch.read(); await send(`📌 <b>Čo pre teba strážim</b>\n\n<b>Stále:</b> ${COINS.join(', ')}\n<b>Pridal si:</b> ${w.coins.map(name).join(', ') || 'zatiaľ nič'}\n<b>Upozornenia na cenu:</b> ${w.alerts.map(a => `${name(a.coin)} ${a.up ? 'nad' : 'pod'} ${f(a.px)}`).join(', ') || 'žiadne'}\n\nPridáš cez „stráž ZEC“ alebo „upozorni BTC 50000“.`);
}
async function chances(coin, target){
  const L = await load(coin), v = odds.vol(L); if(!v) return 'Tento trh má krátku históriu, šancu poctivo nespočítam.';
  const row = (d, t) => `${t}: <b>${odds.say(odds.chance(v, L.px, target, d))}</b>`;
  return `🎲 <b>${name(coin)} na ${f(target)}</b>\nTeraz je ${f(L.px)}, treba ${target > L.px ? 'rast' : 'pokles'} o ${(Math.abs(target / L.px - 1) * 100).toFixed(1).replace('.', ',')} %.\n\nŠanca, že sa tam cena aspoň raz dostane\n${row(1, 'do 1 dňa')}\n${row(3, 'do 3 dní')}\n${row(7, 'do týždňa')}\n\n<i>Rátam to z toho, ako divoko sa trh práve hýbe. Na dátach od roku 2024 odhady sedeli na pár percent. Nehovorí to, ktorým smerom cena pôjde. ${NOTE}</i>`;
}
async function pick(list){ // „tlačidlá BTC ZEC NVDA“ = the row of buttons under the chat
  const words = list.split(/[\s,]+/).filter(x => x && x !== 'a'), coins = [];
  if(!words.length){ const k = (await watch.read()).keys.map(name); return send(`Dole máš ${k.join(', ')}. Iné si nastavíš napríklad správou „tlačidlá BTC ZEC NVDA“ (najviac 4). Úplne ich schováš cez „skry tlačidlá“.`, {reply_markup:keyboard(k)}); }
  for(const x of words){ const c = await findCoin(x); if(!c) return send(`Trh „${x.replace(/[<>&]/g, '')}“ na Hyperliquide nepoznám, tlačidlá som nechal, ako boli.`); if(!coins.includes(c)) coins.push(c); }
  if(coins.length > 4) return send('Zmestia sa najviac 4 tlačidlá. Vyber si tie, ktoré používaš najčastejšie.');
  await watch.keys(coins); return send(`✅ Dole máš odteraz ${coins.map(name).join(', ')}.`, {reply_markup:keyboard(coins.map(name))});
}
async function mine(){
  const w = await watch.read(); if(!w.wallet) return 'Pošli mi <b>verejnú adresu</b> svojej peňaženky z Hyperliquidu (začína 0x a má 42 znakov). Uvidím tvoje pozície a ozvem sa, keď niektorej chýba stop alebo je blízko likvidácie.\n\n⚠️ Nikdy mi neposielaj súkromný kľúč ani heslo.';
  return guard.text(await guard.positions(w.wallet));
}
function number(t){ // "50 000", "50,000", "50k", "1,23"
  const m = t.match(/(\d[\d ]*(?:[.,]\d+)*)\s*(k|tis)?\s*\$?\s*$/); if(!m) return 0;
  let s = m[1].replace(/ /g, ''); s = /^\d{1,3}(,\d{3})+$/.test(s) ? s.replace(/,/g, '') : s.replace(',', '.'); return +s * (m[2] ? 1000 : 1);
}
async function reply(text){
  const t = text.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), miss = 'Taký trh na Hyperliquide nepoznám. Skús skratku, napríklad <b>ZEC</b> alebo <b>NVDA</b>.';
  if(/^\/start|pomoc|^\/help/.test(t)) return send(HELP, {reply_markup:keyboard((await watch.read()).keys.map(name))});
  if(/(^|[^0-9a-f])(0x)?[0-9a-f]{64}([^0-9a-f]|$)/.test(t)) return send('🚨 Toto vyzerá ako <b>súkromný kľúč</b>. Správu hneď zmaž a peniaze presuň na novú peňaženku, kľúč už nie je bezpečný. Nič som si neuložil. Ja potrebujem len verejnú adresu.');
  const a = text.match(/0x[0-9a-fA-F]{40}(?![0-9a-fA-F])/);
  if(a){ const P = await guard.positions(a[0]); await watch.wallet(a[0]); return send(`✅ Tvoje pozície odteraz strážim. Raz za hodinu pozriem, či majú stop a či nie je blízko likvidácia.\n\n${guard.text(P)}`); }
  if(/(skry|schovaj|zrus|vypni)\S* tlacidl/.test(t)) return send('Tlačidlá sú preč. Vrátiš ich správou „tlačidlá“.', {reply_markup:{remove_keyboard:true}});
  const b = t.match(/^\/?tlacidl\S*\s*(.*)$/); if(b) return pick(b[1]);
  if(/zabudni/.test(t)){ await watch.wallet(''); return send('Adresu som zmazal, tvoje pozície už nesledujem.'); }
  if(/moje|pozici/.test(t)) return send(await mine());
  if(/sanc|pravdepodob/.test(t)){
    const n = number(t), c = n > 0 && await findCoin(t.replace(/[\d.,$]+\s*k?\s*\$?/g, ' ')); if(n > 0 && !c) return send(miss);
    return send(c ? await chances(c, n) : 'Napíš trh a cenu, napríklad „šanca BTC 50000“. Poviem ti, aká je šanca, že tam cena príde.');
  }
  if(/zrus.*upozorn/.test(t)) return send(await watch.clearAlerts());
  const w = t.match(/^\/?(nestraz\w*|odober|vyhod|straz\S*|pridaj|sleduj)\s+(.+)/);
  if(w && w[1] !== 'strazim'){ const c = await findCoin(w[2]); return send(c ? await watch.toggle(c, !/^(nestraz|odober|vyhod)/.test(w[1])) : miss); }
  if(/strazim/.test(t)) return listWatch();
  const n = number(t), al = /upozorn|alert|daj vediet/.test(t);
  if(al || n && /^[a-z$]{2,10} [\d ., k$]+$/.test(t)){
    const c = await findCoin(t.replace(/[\d.,$]+\s*k?\s*\$?/g, ' ')); if(!c) return send(miss);
    return send(n > 0 ? await watch.alert(c, n, (await load(c)).px) : 'Napíš aj cenu, napríklad „upozorni BTC 50000“.');
  }
  if(/cally|setup/.test(t)) return listCalls();
  if(/vysledk/.test(t)) return stats();
  if(/^\/bot\b|trend ?bot/.test(t)) return send(require('./notify.js').build(await state()));
  const coin = await findCoin(t.replace(/^\/(call)?/, '')); if(coin) return coinCall(coin);
  return send('Tomu nerozumiem. Napíš mi názov trhu, napríklad <b>ETH</b>, alebo otvor Menu vľavo dole.');
}
async function setup(){ // runs once; afterwards the webhook already points here and nothing changes
  if((await call('getWebhookInfo')).url === HOOK) return 'už nastavené';
  const fd = new FormData(); fd.append('photo', JSON.stringify({type:'static', photo:'attach://pic'})); fd.append('pic', new Blob([fs.readFileSync(path.join(process.cwd(), 'bot.jpg'))], {type:'image/jpeg'}), 'bot.jpg');
  let pic = 'ok'; try{ await call('setMyProfilePhoto', fd); }catch(e){ pic = e.message; }
  await call('setMyCommands', {commands:[['btc', 'Call na BTC'], ['eth', 'Call na ETH'], ['call', 'Call na coin, napr. /call ZEC'], ['cally', 'Aktívne cally'], ['pozicie', 'Moje pozície a stopy'], ['sanca', 'Šanca, napr. /sanca BTC 50000'], ['strazim', 'Čo pre teba strážim'], ['tlacidla', 'Zmeniť tlačidlá, napr. /tlacidla BTC ZEC NVDA'], ['bot', 'Čo drží trendový bot'], ['vysledky', 'Ako sa darí'], ['pomoc', 'Čo viem']].map(([command, description]) => ({command, description}))});
  await call('setMyDescription', {description:'Obchodný pomocník J.A.R.V.I.S. Napíš coin a pošlem graf s plánom: vstupy, SL a TP. Sám sa ozvem, keď vznikne nový call. Nie je to finančné poradenstvo.'});
  await call('setMyShortDescription', {short_description:'Cally s grafom na vyžiadanie aj automaticky.'});
  await call('setWebhook', {url:HOOK, secret_token:secret(), allowed_updates:['message', 'callback_query'], drop_pending_updates:true});
  const k = (await watch.read()).keys.map(name); await send(`👌 Dole ostal už len jeden riadok: ${k.join(', ')}. Ostatné je v Menu vľavo od písania.\n\nIné trhy si nastavíš správou, napríklad „tlačidlá BTC ZEC NVDA“.`, {reply_markup:keyboard(k)}); return 'nastavené, profilovka: ' + pic;
}
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if(!on()) return res.status(200).json({error:'TG_TOKEN / TG_CHAT chýba'});
  if(req.method !== 'POST'){
    if(!/[?&]setup=1/.test(req.url)) return res.status(404).json({error:'nič tu nie je'});
    try{ return res.status(200).json({ok:await setup()}); }catch(e){ return res.status(502).json({error:String(e.message)}); }
  }
  if(req.headers['x-telegram-bot-api-secret-token'] !== secret()) return res.status(401).json({error:'neplatný podpis'});
  const m = req.body && req.body.message, q = req.body && req.body.callback_query;
  if(q && q.message && String(q.message.chat.id) === String(process.env.TG_CHAT)){
    let say = ''; const [k, ...r] = String(q.data).split(':'), px = k === 'u' ? r.pop() : 0, coin = r.join(':');
    try{
      if(k === 'r') await coinCall(coin); else say = k === 'u' ? await watch.alert(coin, px, (await load(coin)).px) : await watch.toggle(coin, k === 'w');
    }catch(e){ console.error(e); say = 'Nepodarilo sa, skús to o minútu.'; }
    await call('answerCallbackQuery', {callback_query_id:q.id, text:say}).catch(() => {}); if(say) await send(say).catch(() => {});
  }
  if(m && m.text && String(m.chat.id) === String(process.env.TG_CHAT) && Date.now() / 1000 - m.date < 300){
    try{ call('sendChatAction', {chat_id:process.env.TG_CHAT, action:'typing'}).catch(() => {}); await reply(m.text); }
    catch(e){ console.error(e); await send('⚠️ Teraz sa mi nepodarilo načítať ceny. Skús to o minútu.').catch(() => {}); }
  }
  res.status(200).json({ok:true}); // always 200, otherwise Telegram repeats the message
};
Object.assign(module.exports, {reply, findCoin, coinCall});
