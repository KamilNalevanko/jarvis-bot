// How likely is price to touch a level? Table measured on 10 large coins 2020-2023, checked on 2024-2026 and on HL markets it never saw (ZEC, gold, NVDA...).
// Says how far price travels, never in which direction.
const D = 864e5, Z = [0, .1, .2, .3, .4, .5, .6, .8, 1, 1.25, 1.5, 2, 2.5, 3, 4];
const T = {1:[1, .855, .71, .578, .465, .371, .296, .189, .124, .074, .047, .022, .012, .007, .003],
  3:[1, .86, .723, .594, .482, .39, .313, .201, .134, .083, .054, .027, .015, .009, .003],
  7:[1, .863, .726, .598, .489, .394, .321, .215, .147, .096, .065, .035, .02, .011, .005]};
const STOP_Z = 0.8; // a stop this far is touched by ordinary moves within 3 days about 1 time in 5
function vol(L){ // expected daily range: half from 14 days, a quarter from 3 days, a quarter from the last 24 hours
  const now = Math.floor(L.now / D) * D, d = L.d.filter(x => x[0] < now).slice(-14), h = L.c.slice(-24); if(d.length < 14 || h.length < 24) return 0;
  const avg = a => a.reduce((s, x) => s + (x[2] - x[3]) / x[4], 0) / a.length;
  return .5 * avg(d) + .25 * avg(d.slice(-3)) + .25 * (Math.max(...h.map(x => x[2])) - Math.min(...h.map(x => x[3]))) / h[23][4];
}
function chance(v, px, level, days = 3){
  if(!v || !(level > 0)) return null;
  const z = Math.abs(Math.log(level / px)) / (v * Math.sqrt(days)), t = T[days]; if(z >= 4) return t[14];
  const i = Z.findIndex(g => g > z) - 1; return t[i] + (t[i + 1] - t[i]) * (z - Z[i]) / (Z[i + 1] - Z[i]);
}
const say = p => p < .02 ? 'pod 2 %' : p > .95 ? 'nad 95 %' : (p < .1 ? Math.round(p * 100) : Math.round(p * 20) * 5) + ' %';
const calmStop = (v, px, dir) => px * Math.exp(-dir * STOP_Z * v * Math.sqrt(3));
module.exports = {vol, chance, say, calmStop, Z, T, STOP_Z};
