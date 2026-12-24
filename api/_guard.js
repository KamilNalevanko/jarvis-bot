// The owner's real positions, read only, from the public address they sent to the bot. Never needs a key.
const {info, load} = require('./_hl.js'), {name, side, dot, f, sk} = require('./_text.js'), {vol, chance, say, calmStop} = require('./_odds.js');
const usd = x => (x < 0 ? '−' : '') + f(Math.abs(x) >= 100 ? Math.round(Math.abs(x)) : +Math.abs(x).toFixed(1)) + ' $', gain = x => (x > 0 ? '+' : '') + usd(x);
async function positions(user){
  const out = [];
  for(const dex of ['', 'xyz']){
    const q = dex ? {dex} : {}, st = await info({type:'clearinghouseState', user, ...q}), pos = (st.assetPositions || []).map(x => x.position).filter(p => +p.szi);
    if(!pos.length) continue;
    const [oo, [meta, ctx]] = await Promise.all([info({type:'frontendOpenOrders', user, ...q}), info({type:'metaAndAssetCtxs', ...q})]);
    for(const p of pos){
      const sz = +p.szi, dir = sz > 0 ? 1 : -1, val = +p.positionValue, px = Math.abs(val / sz), i = meta.universe.findIndex(u => u.name === p.coin);
      const stops = oo.filter(o => o.coin === p.coin && o.isTrigger && /stop/i.test(o.orderType || '') && o.side === (dir > 0 ? 'A' : 'B')).map(o => +o.triggerPx).sort((a, b) => dir * (b - a));
      const v = await load(p.coin).then(vol).catch(() => 0), liq = +p.liquidationPx > 0 ? +p.liquidationPx : 0;
      out.push({coin:p.coin, dir, val, px, entry:+p.entryPx, upnl:+p.unrealizedPnl, sz:Math.abs(sz), liq, stop:stops[0] || 0, v, calm:v ? calmStop(v, px, dir) : 0,
        liq3:liq && v ? chance(v, px, liq, 3) : 0, liq7:liq && v ? chance(v, px, liq, 7) : 0, fund:i < 0 ? 0 : -dir * val * +ctx[i].funding * 24});
    }
  }
  return out.sort((a, b) => b.val - a.val);
}
const atStop = (p, s) => p.dir * p.sz * (s - p.entry);
const advice = p => !p.calm ? '' : p.liq && p.dir * (p.calm - p.liq) <= 0 ? 'Likvidácia je bližšie než rozumný stop. Pozícia je príliš veľká, zmenši ju.' : `Rozumný stop: <code>${+p.calm.toPrecision(5)}</code> (${gain(atStop(p, p.calm))}).`;
function text(P){
  if(!P.length) return '💼 Na Hyperliquide teraz nemáš žiadnu otvorenú pozíciu.';
  const one = p => `${dot(p.dir)} <b>${name(p.coin)} ${side(p.dir)}</b> za ${usd(p.val)}, výsledok <b>${gain(p.upnl)}</b>\nVstup ${f(p.entry)}, teraz ${f(p.px)}\n${p.stop && p.liq && p.dir * (p.stop - p.liq) <= 0 ? `⚠️ Stop ${f(p.stop)} je až za likvidáciou, neochráni ťa. ${advice(p)}` : p.stop ? `✅ Stop ${f(p.stop)} (${gain(atStop(p, p.stop))}).${p.v ? ` Do 3 dní ho cena trafí so šancou ${say(chance(p.v, p.px, p.stop, 3))}.` : ''}` : `⚠️ Stop na burze nemáš. ${advice(p)}`}${p.liq ? `\nLikvidácia ${f(p.liq)}${p.v ? `, šanca do týždňa ${say(p.liq7)}` : ''}` : ''}${Math.abs(p.fund) >= .5 ? `\nFunding ${p.fund < 0 ? 'ťa stojí' : 'ti dáva'} asi ${usd(Math.abs(p.fund))} za deň` : ''}`;
  const n = d => P.filter(p => p.dir === d && !p.coin.startsWith('xyz:')).length, d = n(1) >= n(-1) ? 1 : -1;
  return `💼 <b>Tvoje pozície</b>, spolu ${gain(P.reduce((a, p) => a + p.upnl, 0))}\n\n${P.slice(0, 12).map(one).join('\n\n')}${P.length > 12 ? `\n\n…a ďalších ${P.length - 12}` : ''}${n(d) >= 3 ? `\n\n⚠️ Máš ${n(d)} krypto ${d > 0 ? 'longy' : 'shorty'} naraz. Krypto sa hýbe spolu, takže je to skoro jedna veľká stávka.` : ''}\n\n<i>Rozumný stop je tak ďaleko, že ho bežný výkyv trafí do 3 dní asi v 1 z 5 prípadov. Nie je to finančné poradenstvo.</i>`;
}
// hourly: each problem is reported once, and again only if it went away and came back. told = keys already reported
function warnings(P, told){
  const now = [], say_ = [];
  for(const p of P){
    const c = `${dot(p.dir)} <b>${name(p.coin)} ${side(p.dir)}</b>`;
    if(!p.stop){ now.push(p.coin); if(!told.includes(p.coin)) say_.push(`${c}: na burze nemáš stop. ${advice(p)}`); }
    const near = p.liq3 >= (told.includes(p.coin + '!') ? .06 : .1) && !(p.stop && p.dir * (p.stop - p.liq) > 0);
    if(near){ now.push(p.coin + '!'); if(!told.includes(p.coin + '!')) say_.push(`${c}: likvidácia ${f(p.liq)} je blízko, cena je ${f(p.px)}. Šanca, že tam do 3 dní príde: ${say(p.liq3)}. Zmenši pozíciu alebo pridaj margin.`); }
  }
  return {told:now, text:say_.length ? `🛡️ <b>Pozor na tvoje pozície</b>\n\n${say_.join('\n\n')}\n\n<i>Všetko uvidíš cez „moje pozície“.</i>` : ''};
}
module.exports = {positions, text, warnings};
