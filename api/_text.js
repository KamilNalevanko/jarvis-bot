// Words for Telegram: turns prices and calls into short Slovak messages.
const {leg, plan, KA, KB, E, SL, D} = require('./_calls.js'), {active, COINS} = require('./_hl.js'), {f} = require('./_fmt.js'), {vol, chance, say} = require('./_odds.js');
const sk = (x, n = 1) => x.toFixed(n).replace('.', ','), pct = (a, b) => sk(Math.abs(a / b - 1) * 100) + ' %', R = x => (x >= 0 ? '+' : '−') + sk(Math.abs(x), 2) + 'R';
const name = c => c.replace('xyz:', '').replace(/^k(?=[A-Z])/, '1000'), side = d => d > 0 ? 'LONG' : 'SHORT', dot = d => d > 0 ? '🟢' : '🔴';
const raw = x => `<code>${+(+x).toPrecision(5)}</code>`; // plain digits, one tap copies them
const NOTE = 'Nie je to finančné poradenstvo.', RISK = 10;
const PROOF = 'V teste od roku 2024 zarobil takýto obchod v priemere len asi 0,04-násobok rizika. Ber to ako plán, nie ako istotu.';
function levels(p){
  const stop = Math.abs(p.avg - p.sl) / p.avg;
  return `Vstup: ${raw(p.e[0])} a ${raw(p.e[1])}\nCieľ: ${raw(p.tp[0])} a ${raw(p.tp[1])}\nStop: ${raw(p.sl)} (${sk(stop * 100)} %)\nZisk k riziku: ${sk(p.rr[0])} a ${sk(p.rr[1])}`;
}
const size = p => { const v = RISK / (Math.abs(p.avg - p.sl) / p.avg); return `Ak chceš riskovať ${RISK} $, celá pozícia má mať asi ${v >= 100 ? Math.round(v / 10) * 10 : Math.round(v)} $.`; };
const HOW = 'Na každý vstup daj polovicu. Na prvom cieli zober polovicu zisku a posuň stop na vstup.';
const STATE = p => p.state === 'wait' ? 'čaká na vstup' : p.hit ? 'prvý cieľ splnený, stop je na vstupe' : p.f[1] ? 'v obchode, oba vstupy' : 'v obchode, prvý vstup';
const against = p => p.votes && p.dir * p.votes.reduce((a, b) => a + b, 0) < 0;
function newCall(coin, p, mine){
  return `${dot(p.dir)} <b>Nový call: ${name(coin)} ${side(p.dir)}</b>\n\n${levels(p)}\n\n<b>Prečo:</b> cena za dva dni prudko ${p.dir > 0 ? 'vyrástla' : 'spadla'} a teraz sa vracia. Čakám ju v zóne, kde sa môže znova otočiť ${p.dir > 0 ? 'hore' : 'dole'}.${against(p) ? '\n⚠️ Ide to proti dennému trendu, zváž menšiu pozíciu.' : ''}\n\n${HOW} ${size(p)}\nCall platí 5 dní. Keď cena prejde druhý cieľ bez vstupu, ruším ho a dám ti vedieť.\n\n<i>${mine ? 'Tento trh si pridal ty, na starých dátach ho otestovaný nemám.' : PROOF} ${NOTE}</i>`;
}
const EV = {
  E1:(c, p, e) => `📥 <b>${c}</b>: prvý vstup je naplnený na ${f(e.px)}. Druhý čaká na ${f(p.e[1])}, stop je ${f(p.sl)}.`,
  E2:(c, p, e) => `📥 <b>${c}</b>: aj druhý vstup je naplnený na ${f(e.px)}. Stop je ${f(p.sl)}, prvý cieľ ${f(p.tp[0])}.`,
  TP1:(c, p, e) => `🎯 <b>${c}</b>: prvý cieľ splnený na ${f(e.px)}. Zober polovicu zisku a posuň stop na ${f(p.pos)}. Ak ti ešte čaká druhý vstup, zruš ho.`,
  TP2:(c, p, e) => `🏁 <b>${c}</b>: druhý cieľ splnený na ${f(e.px)}, obchod je hotový. Výsledok ${R(p.r)}.`,
  SL:(c, p, e) => `🛑 <b>${c}</b>: stop na ${f(e.px)}. Výsledok ${R(p.r)}.`,
  BE:(c, p) => `↩️ <b>${c}</b>: cena sa vrátila na vstup, zvyšok je zavretý bez straty. Výsledok ${R(p.r)}.`,
  gone:c => `💨 <b>${c}</b>: cena odišla bez nás, call ruším. Zmaž si limitky.`,
  expired:c => `⌛ <b>${c}</b>: cena za 5 dní neprišla na vstup, call ruším. Zmaž si limitky.`,
  time:(c, p) => `⌛ <b>${c}</b>: po 14 dňoch obchod zatváram. Výsledok ${R(p.r)}.`};
const eventText = (coin, p, e) => EV[e.type](`${name(coin)} ${side(p.dir)}`, p, e);
const trendTxt = d => { if(!d) return ''; const n = Math.max(...[1, -1].map(s => d.votes.filter(x => x === s).length)); return `${n === 5 ? 'Trend je jasne' : n === 4 ? 'Trend je skôr' : 'Trend je slabý, mierne'} ${d.v > 0 ? 'hore' : 'dole'}.`; };
// one plan per side: a pullback into the last strong move, otherwise the edge of the 7-day range
function sidePlan(L, s, g){
  const px = L.px, d = L.day, w = L.c.slice(-168), hi = Math.max(px, ...w.map(x => x[2])), lo = Math.min(px, ...w.map(x => x[3]));
  const k = g.len / g.px / d.atr, back = g.s * (g.top - px) / g.len;
  let p, kind = 'range';
  if(g.s === s && k >= KB && back < E[0]){ p = plan(g, k); kind = k >= KA ? 'strong' : 'weak'; }
  else p = plan({s, top:s > 0 ? hi : lo, org:s > 0 ? lo : hi, len:hi - lo}, 0);
  let now = false;
  if(s * (px - p.e[0]) <= 0){ // already in the zone: the first entry is here
    now = true; const e2 = s * (px - p.e[1]) > 0 ? p.e[1] : (px + p.sl) / 2; p.e = [px, e2]; p.avg = (px + e2) / 2; p.risk = Math.abs(p.avg - p.sl); p.rr = p.tp.map(x => s * (x - p.avg) / p.risk);
  }
  return {...p, kind, now, t:0};
}
const where = p => p.now ? 'cena je v zóne už teraz' : p.dir > 0 ? 'keď cena klesne do zóny' : 'keď cena vystúpi do zóny';
// the answer to "BTC": both plans with numbers and which one I would pick
function analyze(L, bot){
  const c = L.c, coin = name(L.coin), d = L.day, day = c[c.length - 25], live = active(L), mine = !COINS.includes(L.coin);
  const head = `<b>${coin} ${f(L.px)}</b>${day ? ` (${L.px >= day[4] ? '+' : '−'}${pct(L.px, day[4])} za deň)` : ''}`;
  if(c.length < 168 || !d) return {tag:'MÁLO DÁT', sub:'Na plán je málo histórie', text:`${head}\n\nTento trh má príliš krátku históriu, poctivý plán z toho neurobím.`};
  const base = `${head}\n${trendTxt(d)}${bot ? ` Trendový bot drží ${side(bot.q).toLowerCase()}.` : ''}`, un = mine ? ' Tento trh na starých dátach otestovaný nemám.' : '';
  if(live){
    const now = live.q ? ` Teraz ${R((live.cash + live.q * live.dir * (L.px - live.pos)) / live.risk)}.` : '';
    return {p:live, plans:[{...live, kind:'call', now:false}], tag:side(live.dir), sub:'Aktívny call: ' + STATE(live), text:`${base}\n\n${dot(live.dir)} <b>Aktívny call ${side(live.dir)}</b>: ${STATE(live)}.${now}\n${levels(live)}\n\n${live.q ? 'Ak v ňom ešte nie si, nenaháňaj ho a počkaj na ďalší.' : HOW + ' ' + size(live)}${against(live) ? '\n⚠️ Ide to proti dennému trendu, zváž menšiu pozíciu.' : ''}\n\n<i>${mine ? un.trim() : PROOF} ${NOTE}</i>`};
  }
  const g = leg(c, c.length - 1), P = {1:sidePlan(L, 1, g), '-1':sidePlan(L, -1, g)}, t = d.v > 0 ? 1 : -1, strong = [1, -1].find(s => P[s].kind === 'strong'), s = strong || t, p = P[s], q = P[-s];
  const v = vol(L);
  const verdict = strong ? `Chystá sa ${side(s)}. Pohyb bol silný, čakám už len na návrat ceny do zóny.` : p.now && v && chance(v, L.px, p.sl, 3) >= .5 ? `Teraz radšej počkať. Trend praje strane ${side(s)}, ale stop by bol tak blízko, že ho ľahko trafí aj bežný výkyv.` : p.now ? `Skôr ${side(s)}, lebo ide s trendom. Cena je v zóne, ale silný pohyb pred tým nebol. Buď malá pozícia, alebo počkaj na plný call.` : `Teraz počkať. Ak cena príde do zóny, skôr ${side(s)}, lebo ide s trendom.`;
  const tight = x => x.now && v && chance(v, L.px, x.sl, 3) >= .5, odds = x => tight(x) ? `\n⚠️ Stop je blízko. Bežný výkyv ho do 3 dní trafí so šancou ${say(chance(v, L.px, x.sl, 3))}${x.rr[0] >= 3 ? ", preto vyzerá pomer zisku tak dobre" : ""}.` : x.now || !v ? '' : `\nŠanca, že cena príde na vstup do 3 dní: ${say(chance(v, L.px, x.e[0], 3))}`;
  const block = x => `${dot(x.dir)} <b>${side(x.dir)}</b>, ${where(x)}\n${levels(x)}${odds(x)}`;
  return {p, plans:[p, q], near:!p.now ? p.e[0] : !q.now ? q.e[0] : 0, tag:side(s), sub:(strong ? 'Chystá sa, čaká sa na vstup' : 'Nápad') + (p.now ? ', cena je v zóne' : ''), strong:!!strong,
    text:`${base}\n\n<b>Môj názor:</b> ${verdict}\n\n${block(p)}\n\n${block(q)}\n\n${size(p)}\n\n<i>${strong ? 'Hotový call to ešte nie je, čísla sa môžu posunúť.' : 'Sú to úrovne z grafu. V teste takéto nápady v priemere mierne prerobili. Plný call príde až po silnom pohybe.'}${un} ${NOTE}</i>`};
}
module.exports = {newCall, eventText, analyze, levels, STATE, name, side, dot, R, NOTE, PROOF, f, sk};
