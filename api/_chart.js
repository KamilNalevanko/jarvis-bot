// Call picture for Telegram: hourly candles with the entry zone, stop and targets.
const path = require('path'), {createCanvas, GlobalFonts} = require('@napi-rs/canvas');
const F = path.join(__dirname, '_fonts');
GlobalFonts.registerFromPath(path.join(F, 'Inter_500Medium.ttf'), 'JM'); GlobalFonts.registerFromPath(path.join(F, 'Inter_800ExtraBold.ttf'), 'JB');
const C = {bg:'#0b1418', line:'rgba(151,255,228,.07)', text:'#e6f4f1', dim:'#7f9a9b', mint:'#97ffe4', up:'#3ddc97', dn:'#ff6b6b', amber:'#ffc95e'};
const f = x => { x = +x; const a = Math.abs(x); const s = a >= 1000 ? x.toFixed(a >= 10000 ? 0 : 1).replace(/\.0$/, '') : String(+x.toPrecision(5)), [i, d] = s.split('.'); return i.replace(/\B(?=(\d{3})+$)/g, '\u00a0') + (d ? ',' + d : ''); };
function ring(g, x, y, r){ g.strokeStyle = C.mint; g.lineWidth = r * 0.26; g.beginPath(); g.arc(x, y, r * 0.87, 0, 7); g.stroke(); g.fillStyle = C.mint; g.beginPath(); g.arc(x, y, r * 0.39, 0, 7); g.fill(); }
// p = plan or null; o = {coin, title, sub, tag, levels:[{y,label,color}]}
function draw(candles, p, o){
  const W = 1280, HH = 800, L = 36, R = 210, T = 130, B = 64, cv = createCanvas(W, HH), g = cv.getContext('2d'), n = Math.min(120, candles.length), c = candles.slice(-n), fut = 26;
  const gr = g.createLinearGradient(0, 0, W, HH); gr.addColorStop(0, '#0f1f25'); gr.addColorStop(1, C.bg); g.fillStyle = gr; g.fillRect(0, 0, W, HH);
  const px = c[c.length - 1][4], ys = c.flatMap(x => [x[2], x[3]]).concat(p ? [p.sl, ...p.tp, ...p.e] : []), hi = Math.max(...ys), lo = Math.min(...ys), pad = (hi - lo) * 0.05 || hi * 0.01;
  const Y = v => T + (hi + pad - v) / (hi - lo + 2 * pad) * (HH - T - B), step = (W - L - R) / (n + fut), X = i => L + (i + 0.5) * step, xe = W - R;
  g.font = '18px JM'; g.textBaseline = 'middle';
  for(let i = 0; i <= 5; i++){ const y = T + (HH - T - B) * i / 5; g.fillStyle = C.line; g.fillRect(L, y, xe - L, 1); }
  let lastDay = ''; g.textAlign = 'center';
  c.forEach((x, i) => { const d = new Date(x[0] + 36e5), k = d.getUTCDate() + '. ' + (d.getUTCMonth() + 1) + '.'; if(d.getUTCHours() === 0 && k !== lastDay && i > 2){ lastDay = k; g.fillStyle = C.line; g.fillRect(X(i), T, 1, HH - T - B); g.fillStyle = C.dim; g.fillText(k, X(i), HH - B + 24); } });
  if(p){
    const x0 = p.t ? Math.max(0, c.findIndex(x => x[0] >= p.t)) : n; const xs = p.t && c[c.length - 1][0] < p.t ? X(n - 1) + step : X(x0 || 0);
    const box = (a, b, col) => { g.fillStyle = col; g.fillRect(xs, Math.min(Y(a), Y(b)), xe - xs, Math.abs(Y(a) - Y(b))); };
    box(p.e[0], p.tp[1], 'rgba(61,220,151,.10)'); box(p.e[0], p.tp[0], 'rgba(61,220,151,.10)'); box(p.e[0], p.e[1], 'rgba(151,255,228,.26)'); box(p.e[1], p.sl, 'rgba(255,107,107,.20)');
  }
  const w = Math.max(2, step * 0.66);
  c.forEach((x, i) => { const up = x[4] >= x[1]; g.fillStyle = up ? C.up : C.dn; g.fillRect(X(i) - 0.75, Y(x[2]), 1.5, Math.max(1, Y(x[3]) - Y(x[2]))); g.fillRect(X(i) - w / 2, Math.min(Y(x[1]), Y(x[4])), w, Math.max(1.5, Math.abs(Y(x[1]) - Y(x[4])))); });
  // price labels on the right, pushed apart so they never overlap
  const lab = (p ? [[p.tp[1], 'Cieľ 2', C.up], [p.tp[0], 'Cieľ 1', C.up], [p.e[0], 'Vstup 1', C.mint], [p.e[1], 'Vstup 2', C.mint], [p.sl, 'Stop', C.dn]] : (o.levels || []).filter(l => l.y <= hi + pad && l.y >= lo - pad).map(l => [l.y, l.label, l.color === 'up' ? C.up : C.dn])).concat([[px, 'Cena', C.text]]).map(([v, t, col]) => ({v, t, col, y:Y(v), ly:Y(v)})).sort((a, b) => a.y - b.y);
  for(let k = 0; k < 40; k++) for(let i = 1; i < lab.length; i++){ const d = 34 - (lab[i].ly - lab[i - 1].ly); if(d > 0){ lab[i].ly += d / 2; lab[i - 1].ly -= d / 2; } }
  for(const l of lab){
    g.strokeStyle = l.col; g.globalAlpha = 0.75; g.lineWidth = 1.5; g.setLineDash(l.t === 'Cena' ? [3, 5] : [9, 6]); g.beginPath(); g.moveTo(l.t === 'Cena' ? L : X(Math.max(0, n - 40)), l.y); g.lineTo(xe, l.y); g.lineTo(xe + 10, l.ly); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
    g.fillStyle = l.t === 'Cena' ? C.text : l.col; g.beginPath(); g.roundRect(xe + 10, l.ly - 15, R - 22, 30, 7); g.fill();
    g.fillStyle = '#08120f'; g.textAlign = 'left'; g.font = '16px JM'; g.fillText(l.t, xe + 20, l.ly + 1); g.textAlign = 'right'; g.font = '18px JB'; g.fillText(f(l.v), W - 22, l.ly + 1);
  }
  g.textAlign = 'left'; g.fillStyle = C.text; g.font = '46px JB'; g.fillText(o.coin, L, 52); let x = L + g.measureText(o.coin).width + 20;
  if(o.tag){ g.font = '24px JB'; const tw = g.measureText(o.tag).width + 32; g.fillStyle = p ? (p.dir > 0 ? C.up : C.dn) : C.amber; g.beginPath(); g.roundRect(x, 30, tw, 44, 10); g.fill(); g.fillStyle = '#08120f'; g.fillText(o.tag, x + 16, 53); }
  g.fillStyle = C.dim; g.font = '20px JM'; g.fillText(o.sub || '', L, 99);
  ring(g, W - 262, 52, 21); g.fillStyle = C.text; g.font = '26px JB'; g.fillText('J.A.R.V.I.S.', W - 228, 53);
  g.fillStyle = C.dim; g.font = '16px JM'; g.textAlign = 'right'; g.fillText('1h graf, Hyperliquid', W - 22, HH - B + 24);
  return cv.toBuffer('image/png');
}
module.exports = {draw, f};
