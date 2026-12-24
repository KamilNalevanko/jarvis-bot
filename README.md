# J.A.R.V.I.S. server bot

**Pullback calls** (`api/_calls.js` rules and simulator, `api/calls.js` for the app, `api/telegram.js` calls on request, hourly alerts in `api/notify.js`): a 48h move of at least 2.5 average daily ranges in the direction of the daily trend, limits at 0.618 and 0.786 of its retrace. Backtest 2020-2026 on 10 large coins: 475 trades, about +0.05 R per trade since 2024, not statistically proven.

**Since 24 Dec 2026 the 24/7 demo bot runs on Vercel** (`api/bot.js`, Telegram in `api/notify.js`, rules in `api/_trend.js`): daily trend following on BTC and ETH. It replaced the 4h score setups, which averaged 0.00 R over 2020-2026 on 76 coins (`api/_core.js` is their old simulator). The GitHub Actions version below is switched off (old workflow kept in `bot/github-workflow.old.yml`).

Each run:
1. settles open demo trades with 5-minute candles since the last run,
2. scans the 30 most traded Hyperliquid perps on 4h and 1h with the same engine as the app (`index.html`),
3. opens TRADE IT setups (4h only, score ≥ 11, daily trend on the same side, ADX ≥ 20, R:R ≥ 2, max 3 open and max 2 in one direction, 1 % risk, 24 h pause on a coin after its stop, daily stop 3 %); exits: 50 % at TP1 and stop to entry, rest at TP2,
4. mirrors each trade to your **Hyperliquid TESTNET** account (2 limit entries, each with exchange-side SL and TP),
5. saves `state.json` (for the app) and `REPORT.md` (readable here on GitHub).

Orders can only go to `api.hyperliquid-testnet.xyz`. There is no mainnet code path in the bot.

Telegram: with secrets `TG_TOKEN` and `TG_CHAT` the bot messages you about new calls, filled entries, TP1, closes and a daily summary.

Settings live in `config.json`. Secrets (`HL_ADDR`, `HL_KEY`, `TG_TOKEN`, `TG_CHAT`) live in GitHub → Settings → Secrets and variables → Actions and are never visible in the repository.
