// Economic calendar proxy. The ForexFactory weekly feed has no CORS header, so the browser can't read it directly.
// Vercel caches the answer for an hour. If the feed refuses us (it rate-limits shared cloud IPs), we fall back to
// the Fed's published 2026 FOMC schedule so the biggest event is never missed.
const FOMC_2026 = ['2026-01-28', '2026-03-18', '2026-04-29', '2026-06-17', '2026-07-29', '2026-09-16', '2026-10-28', '2026-12-09'];
const fomcFallback = () => FOMC_2026.map(d => ({title:'FOMC rate decision', date:`${d}T14:00:00-04:00`, impact:'High', forecast:'', previous:''}));

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  try{
    const r = await fetch('https://nfs.faireconomy.media/ff_calendar_thisweek.json', {headers:{'User-Agent':'Mozilla/5.0 (compatible; jarvis-calendar/1.0)'}});
    if(!r.ok) throw new Error('upstream ' + r.status);
    const data = await r.json();
    const events = data
      .filter(e => e.country === 'USD' && (e.impact === 'High' || e.impact === 'Medium'))
      .map(e => ({title:e.title, date:e.date, impact:e.impact, forecast:e.forecast || '', previous:e.previous || ''}));
    res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=7200');
    res.status(200).json({events, source:'forexfactory', updated:Date.now()});
  }catch(e){
    res.setHeader('Cache-Control', 's-maxage=900');
    res.status(200).json({events:fomcFallback(), source:'fomc-schedule', note:String(e && e.message || e), updated:Date.now()});
  }
};
