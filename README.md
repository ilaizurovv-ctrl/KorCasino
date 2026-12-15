# KorCasino

A Telegram-gifts gaming platform inspired by the broad feature set of RubUP, with **no CS2 skins**.

## Planned product scope
- Telegram gift inventory, item values and upgrade calculator (multipliers and visible chances)
- Gift cases with published drop tables and multi-open
- Daily gift, promo codes, bonuses, VIP/cashback and referrals
- Mines and additional mini-games
- Profile, balance, activity history and fairness verification
- Telegram account connection and gift delivery integration

## Current prototype
The first commit provides a Node/Express app and demo API routes for state, daily bonus, gift cases, upgrade and Mines. Demo data is in memory and resets when the process restarts. It is not a real-money product and does not yet connect to Telegram or process deposits/withdrawals.

## Run locally
```bash
npm install
npm start
```

Set `DATABASE_URL` only after the PostgreSQL persistence layer is configured. Do not enable real-money deposits, withdrawals or transferable prizes until legal, age-gating, payment-provider and Telegram integration requirements are reviewed.
