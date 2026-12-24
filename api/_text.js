// Words for Telegram: turns prices and calls into short Slovak messages.
const {leg, plan, KA, KB, E, PULL} = require('./_calls.js'), {active, COINS} = require('./_hl.js'), {f} = require('./_chart.js');
const TESTED = COINS.includes.bind(COINS), pct = (a, b) => (Math.abs(a / b - 1) * 100).toFixed(1).replace('.', ',') + ' %', n1 = x => x.toFixed(1).replace('.', ','), R = x => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(2).replace('.', ',') + 'R';
const name = c => c.replace('xyz:', ''), side = d => d > 0 ? 'LONG' : 'SHORT', dot = d => d > 0 ? '🟢' : '🔴';
const NOTE = 'Nie je to finančné poradenstvo.';
const PROOF = 'V teste 2024–2026 dali tieto cally v priemere len asi +0,05R na obchod. Je to dobrý plán, nie istota.';
function levels(p){
  const stop = Math.abs(p.avg - p.sl) / p.avg;
  return `📥 Vstupy: <b>${f(p.e[0])}</b> a <b>${f(p.e[1])}</b> (pol na pol)\n🎯 TP1 <b>${f(p.tp[0])}</b> (${n1(p.rr[0])}R) · TP2 <b>${f(p.tp[1])}</b> (${n1(p.rr[1])}R)\n🛑 SL <b>${f(p.sl)}</b> (${pct(p.sl, p.avg)} od vstupu)\n⚖️ Pri riziku 1 % účtu: pozícia za ${(0.01 / stop).toFixed(2).replace('.', ',')}× účtu`;
}
const trendTxt = d => { if(!d) return 'Trend: málo histórie'; const n = d.votes.filter(x => x > 0).length; return `Denný trend: ${d.v > 0 ? '🟢 hore' : '🔴 dole'} (${Math.max(n, 5 - n)} z 5 znakov)`; };
const STATE = p => p.state === 'wait' ? 'čaká na vstup' : p.hit ? 'TP1 splnené, SL je na vstupe' : p.f[1] ? 'oba vstupy naplnené' : 'vstup 1 naplnený';
function why(p){ return `Silný pohyb ${p.dir > 0 ? 'hore' : 'dole'} (${n1(p.k)}× bežný denný rozsah), ide s denným trendom. Čakáme na návrat do zóny, odkiaľ vyšiel.`; }
function newCall(coin, p){
  return `${dot(p.dir)} <b>${name(coin)} ${side(p.dir)}: nový call</b>\n\n${levels(p)}\n\n${why(p)}\nPo TP1 zober polku a daj SL na vstup. Ak cena prejde ${f(p.tp[1])} bez vstupu alebo prejde 5 dní, call neplatí.\n\n<i>${PROOF} ${NOTE}</i>`;
}
const EV = {
  E1:(c, p, e) => `📥 <b>${c}</b>: vstup 1 naplnený na ${f(e.px)}. Vstup 2 čaká na ${f(p.e[1])}, SL ${f(p.sl)}.`,
  E2:(c, p, e) => `📥 <b>${c}</b>: vstup 2 naplnený na ${f(e.px)}. SL ${f(p.sl)}, TP1 ${f(p.tp[0])}.`,
  TP1:(c, p, e) => `🎯 <b>${c}</b>: TP1 na ${f(e.px)}. Zober polku, zruš nenaplnený vstup a daj SL na vstup (${f(p.pos)}).`,
  TP2:(c, p, e) => `🏁 <b>${c}</b>: TP2 na ${f(e.px)}, hotovo. Výsledok ${R(p.r)}.`,
  SL:(c, p, e) => `🛑 <b>${c}</b>: SL na ${f(e.px)}. Výsledok ${R(p.r)}.`,
  BE:(c, p) => `↩️ <b>${c}</b>: zvyšok zavretý na vstupe. Výsledok ${R(p.r)}.`,
  gone:c => `💨 <b>${c}</b>: ušlo bez vstupu, call ruším. Zmaž limitky.`,
  expired:c => `⌛ <b>${c}</b>: 5 dní bez vstupu, call ruším. Zmaž limitky.`,
  time:(c, p) => `⌛ <b>${c}</b>: 14 dní v obchode, zatváram. Výsledok ${R(p.r)}.`};
const eventText = (coin, p, e) => EV[e.type](`${name(coin)} ${side(p.dir)}`, p, e);
// the answer to "call BTC": always says what makes sense now, even when that is waiting
function analyze(L, bot){
  const c = L.c, coin = name(L.coin), out = {levels:[]}, d = L.day, day = c[c.length - 25], g = c.length > 50 ? leg(c, c.length - 1) : null, live = active(L);
  const head = `${coin} ${f(L.px)}${day ? ` (${L.px >= day[4] ? '+' : '−'}${pct(L.px, day[4])} za 24 h)` : ''}`;
  const bt = bot ? `\n🤖 Trendový bot drží ${bot.q > 0 ? 'LONG' : 'SHORT'}, otočí sa pri dennom zavretí ${bot.q > 0 ? 'pod' : 'nad'} ${f(bot.view.flip)}` : '';
  const far = TESTED(L.coin) ? '' : '\nTento trh nie je medzi desiatimi, na ktorých cally testom prešli kladne, ber to opatrnejšie.';
  const base = `<b>${head}</b>\n${trendTxt(d)}${bt}`;
  if(!g || !d) return {...out, tag:'MÁLO DÁT', sub:head, text:`${base}\n\nNa call je málo histórie.\n\n<i>${NOTE}</i>`};
  if(live){ const now = live.q ? `, teraz ${R((live.cash + live.q * live.dir * (L.px - live.pos)) / live.risk)}` : '';
    return {...out, p:live, tag:side(live.dir), sub:'Aktívny call: ' + STATE(live), text:`${dot(live.dir)} ${base}\n\n<b>Aktívny call ${side(live.dir)}</b>: ${STATE(live)}${now}\n${levels(live)}${live.q ? '\n\nAk v ňom nie si, neskákaj doň neskoro, počkaj na ďalší.' : ''}${far}\n\n<i>${PROOF} ${NOTE}</i>`}; }
  const k = g.len / g.px / d.atr, back = g.s * (g.top - L.px) / g.len, w = g.s * d.v > 0, p = {...plan(g, k), t:0};
  if(w && k >= KB && back < E[0]){
    const early = k >= KA, s = side(p.dir);
    return {...out, p, tag:s + '?', sub:early ? 'Pohyb je silný, čaká sa na pullback' : 'Slabší nápad', text:`${dot(p.dir)} ${base}\n\n<b>${early ? `Chystá sa ${s}, ešte nie je call` : `Slabší nápad: ${s}`}</b>\n${levels(p)}\n\n${early ? `Pohyb je dosť silný, ale cena sa ešte nevrátila ani o štvrtinu. Úrovne sa môžu posunúť. Keď to bude platiť, ${TESTED(L.coin) ? 'napíšem ti sám' : 'uvidíš to tu'}.` : `Pohyb má len ${n1(k)}× bežný denný rozsah, na plný call treba ${n1(KA)}×. Takéto slabšie nápady vyšli v teste na nulu.`}${far}\n\n<i>${NOTE}</i>`};
  }
  const hi = Math.max(...c.slice(-168).map(x => x[2])), lo = Math.min(...c.slice(-168).map(x => x[3])); out.levels = [{y:hi, label:'7 dní max', color:'dn'}, {y:lo, label:'7 dní min', color:'up'}];
  const reason = k < KB ? `Trh sa hýbe málo (posledný pohyb má ${n1(k)}× bežný denný rozsah).` : !w ? `Posledný pohyb ide ${g.s > 0 ? 'hore, ale denný trend je dole' : 'dole, ale denný trend je hore'}. Cally proti trendu v teste prerábali.` : `Cena sa už vrátila cez zónu vstupu, naháňať to nemá zmysel.`;
  const s = d.v > 0 ? 1 : -1, D1 = L.d.filter(x => x[0] + 864e5 <= L.now), flip = [10, 20, 30, 60, 90].map(n => D1[D1.length - n]?.[4]).sort((a, b) => a - b)[2], sc = [];
  if(!w && k >= KB && back < E[0]) sc.push(`• <b>Návrat na ${f(p.e[0])} až ${f(p.e[1])}</b>: možný odraz ${g.s > 0 ? 'hore' : 'dole'} (SL ${f(p.sl)}, TP ${f(p.tp[0])} a ${f(p.tp[1])}). Je to proti trendu a také obchody v teste prerábali, takže max malá veľkosť.`);
  sc.push(`• <b>Prerazí ${f(s > 0 ? hi : lo)}</b>: trend ${s > 0 ? 'hore' : 'dole'} pokračuje. Nenaháňať, počkať na návrat asi o dve tretiny pohybu a vtedy ${side(s)}.`);
  if(flip) sc.push(`• <b>Deň zavrie ${s > 0 ? 'pod' : 'nad'} ${f(flip)}</b>: denný trend sa otáča a hľadám ${side(-s)}.`);
  if(!w && k >= KB && back < E[0]) out.levels.push({y:p.e[0], label:'Zóna', color:g.s > 0 ? 'up' : 'dn'}); if(flip) out.levels.push({y:flip, label:'Obrat trendu', color:s > 0 ? 'dn' : 'up'});
  return {...out, tag:'ČAKAJ', sub:'Teraz žiadny call', text:`⏳ ${base}\n\n<b>Teraz by som nevstupoval.</b> ${reason}\n\n<b>Čo môže prísť:</b>\n${sc.join('\n')}\n\n7 dní: max ${f(hi)}, min ${f(lo)}${far}\n\n<i>${NOTE}</i>`};
}
module.exports = {newCall, eventText, analyze, levels, STATE, name, side, dot, R, NOTE, PROOF, f};
