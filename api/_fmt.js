// Price format shared by the texts and the picture: "48 456", "1 567,4", "0,1234".
const f = x => { x = +x; const a = Math.abs(x); const s = a >= 1000 ? x.toFixed(a >= 10000 ? 0 : 1).replace(/\.0$/, '') : String(+x.toPrecision(5)), [i, d] = s.split('.'); return i.replace(/\B(?=(\d{3})+$)/g, '\u00a0') + (d ? ',' + d : ''); };
module.exports = {f};
