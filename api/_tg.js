// Telegram transport. TG_TOKEN and TG_CHAT are set by the owner in Vercel, never in code. The bot talks to that one chat only.
const crypto = require('crypto'), H = 36e5;
const on = () => !!(process.env.TG_TOKEN && process.env.TG_CHAT);
const secret = () => crypto.createHash('sha256').update('hook:' + process.env.TG_TOKEN).digest('hex');
async function call(method, body){
  const form = body instanceof FormData;
  const r = await fetch(`https://api.telegram.org/bot${process.env.TG_TOKEN}/${method}`, {method:'POST', headers:form ? {} : {'Content-Type':'application/json'}, body:form ? body : JSON.stringify(body || {}), signal:AbortSignal.timeout(20000)}).catch(() => null);
  const j = r && await r.json().catch(() => null);
  if(!j || !j.ok) throw new Error('Telegram ' + method + ' ' + (r ? r.status : 'offline') + (r && r.status === 401 ? ' (zlý token)' : r && r.status === 403 ? ' (zlé TG_CHAT, alebo si botovi nedal Start)' : j ? ' ' + j.description : ''));
  return j.result;
}
const KEYS = {keyboard:[[{text:'BTC'}, {text:'ETH'}, {text:'SOL'}], [{text:'🎯 Cally'}, {text:'📌 Strážim'}], [{text:'💼 Moje pozície'}, {text:'🎲 Šanca'}], [{text:'🤖 Trend bot'}, {text:'📊 Výsledky'}, {text:'❔ Pomoc'}]], resize_keyboard:true, is_persistent:true, input_field_placeholder:'Napíš coin, napr. ZEC'};
const night = () => { const h = +new Intl.DateTimeFormat('en-GB', {hour:'2-digit', hourCycle:'h23', timeZone:'Europe/Bratislava'}).format(new Date()); return h >= 22 || h < 7; };
const send = (text, o = {}) => call('sendMessage', {chat_id:process.env.TG_CHAT, text, parse_mode:'HTML', link_preview_options:{is_disabled:true}, reply_markup:KEYS, ...o});
async function photo(png, text, o = {}){ // o.inline = buttons under the message
  const keys = o.inline ? {inline_keyboard:o.inline} : KEYS;
  const long = text.replace(/<[^>]+>/g, '').length > 1000, fd = new FormData(); // captions hold 1024 characters
  fd.append('chat_id', process.env.TG_CHAT); fd.append('photo', new Blob([png], {type:'image/png'}), 'graf.png');
  if(!long){ fd.append('caption', text); fd.append('parse_mode', 'HTML'); fd.append('reply_markup', JSON.stringify(keys)); }
  if(o.disable_notification) fd.append('disable_notification', 'true');
  await call('sendPhoto', fd); if(long) await send(text, {disable_notification:true, reply_markup:keys});
}
module.exports = {on, secret, call, send, photo, night, H};
