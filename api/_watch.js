// The owner's own list (extra markets, price alerts). No database: it lives in the bot's pinned message in the chat.
const {call} = require('./_tg.js'), {name, f} = require('./_text.js');
const chat = () => process.env.TG_CHAT, MAX = 8, MAXA = 12, TRIO = ['BTC', 'ETH', 'SOL'];
async function read(){
  const m = (await call('getChat', {chat_id:chat()})).pinned_message, t = m && m.from && m.from.is_bot && m.text || '';
  if(!t.startsWith('📌')) return {id:0, coins:[], alerts:[], wallet:'', told:[], keys:TRIO};
  const coins = (t.match(/^Trhy: (.+)$/m) || [])[1], alerts = [...t.matchAll(/^🔔 (\S+) (nad|pod) (\S+)$/gm)].map(x => ({coin:x[1], up:x[2] === 'nad', px:+x[3]}));
  const told = (t.match(/^Už som písal: (.+)$/m) || [])[1];
  const keys = (t.match(/^Tlačidlá: (.+)$/m) || [])[1];
  return {id:m.message_id, keys:keys ? keys.split(', ') : TRIO, wallet:(t.match(/^Peňaženka: (0x[0-9a-fA-F]{40})$/m) || [])[1] || '', told:told ? told.split(', ') : [], coins:coins && coins !== 'žiadne' ? coins.split(', ') : [], alerts};
}
async function write(w){
  const text = `📌 <b>Čo pre teba strážim</b>\nTrhy: ${w.coins.join(', ') || 'žiadne'}${w.alerts.map(a => `\n🔔 ${a.coin} ${a.up ? 'nad' : 'pod'} ${a.px}`).join('')}${w.keys && w.keys.join() !== TRIO.join() ? `\nTlačidlá: ${w.keys.join(', ')}` : ''}${w.wallet ? `\nPeňaženka: ${w.wallet}` : ''}${w.told && w.told.length ? `\nUž som písal: ${w.told.join(', ')}` : ''}\n\nK tomu vždy desať veľkých coinov. Túto správu nechaj pripnutú, mám v nej tvoj zoznam.`;
  if(w.id) try{ return await call('editMessageText', {chat_id:chat(), message_id:w.id, text, parse_mode:'HTML'}); }catch(e){ if(/not modified/.test(e.message)) return; }
  const m = await call('sendMessage', {chat_id:chat(), text, parse_mode:'HTML', disable_notification:true}); w.id = m.message_id;
  await call('pinChatMessage', {chat_id:chat(), message_id:m.message_id, disable_notification:true});
}
async function toggle(coin, add){ // returns what to tell the user
  const {COINS} = require('./_hl.js'), w = await read(), has = w.coins.includes(coin), n = name(coin);
  if(COINS.includes(coin)) return `${n} strážim stále, netreba ho pridávať.`;
  if(add && has) return `${n} už strážim.`;
  if(!add && !has) return `${n} v zozname nemám.`;
  if(add && w.coins.length >= MAX) return `Naraz zvládnem ${MAX} vlastných trhov. Najprv nejaký vyhoď, napr. „nestráž ${name(w.coins[0])}“.`;
  w.coins = add ? [...w.coins, coin] : w.coins.filter(x => x !== coin); await write(w);
  return add ? `✅ ${n} odteraz strážim. Keď vznikne call, napíšem ti.` : `${n} už strážiť nebudem.`;
}
async function alert(coin, target, px){
  const w = await read(), n = name(coin); target = +(+target).toPrecision(6);
  if(w.alerts.some(a => a.coin === coin && a.px === target)) return `Upozornenie na ${n} ${f(target)} už máš.`;
  if(w.alerts.length >= MAXA) return `Máš ${MAXA} upozornení, viac sa ich nezmestí. Zruš ich cez „zruš upozornenia“.`;
  w.alerts.push({coin, up:target > px, px:target}); await write(w);
  return `🔔 Napíšem ti, keď ${n} ${target > px ? 'vystúpi na' : 'klesne na'} ${f(target)}. Kontrolujem raz za hodinu.`;
}
async function clearAlerts(){ const w = await read(); if(!w.alerts.length) return 'Žiadne upozornenia nemáš.'; w.alerts = []; await write(w); return 'Všetky cenové upozornenia sú zrušené.'; }
async function wallet(addr){ const w = await read(); w.wallet = addr; w.told = []; await write(w); }
async function keys(coins){ const w = await read(); w.keys = coins; await write(w); }
module.exports = {keys, read, write, wallet, toggle, alert, clearAlerts};
