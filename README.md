# KorCasino

A Telegram-gifts platform with a custom KorCasino identity. **CS2 skins are intentionally excluded.**

## Included in this repository

- Responsive dark interface for desktop and mobile
- Telegram gift catalogue and per-player inventory
- Gift-to-gift upgrade with displayed multiplier and success chance
- Gift cases with published drop weights and multi-open API
- Mines with server-side board generation, individual picks and cashout
- Daily virtual-credit bonus
- Per-player browser sessions
- PostgreSQL JSONB player-state persistence when `DATABASE_URL` is configured
- Basic round history and server-seed hash display

## Stack

- Node.js 20+
- Express
- PostgreSQL via `pg` (Neon-compatible)
- Static frontend in `public/`

## Local development

```bash
npm install
npm start
```

Without `DATABASE_URL`, the server runs in isolated in-memory demo mode. Player data is then lost when the process restarts. With `DATABASE_URL`, the server creates `kor_players` if it does not exist and persists each player's state.

## Environment variables

- `PORT` — provided by hosting platform
- `DATABASE_URL` — PostgreSQL connection string (use Neon pooled endpoint for web requests)
- `SERVER_SEED` — long random secret; set as a private environment variable in production and never commit it

## Database

The initial schema is in `migrations/001_create_players.sql`. The app currently keeps a player's demo balance, gift inventory, daily bonus timestamp, active Mines round and recent history in a JSONB state document. For a production launch, move the wallet ledger, item inventory, game rounds, promotions, referrals and audit trail into normalized tables and add stronger transaction/idempotency controls.

## Product roadmap

The feature direction is a RubUP-like breadth of Telegram-gift functionality while keeping KorCasino's own brand and excluding CS2 items:
- Telegram login and verified gift ownership/delivery
- Gift market, selling and withdrawal/delivery workflows
- Promo codes, referral rewards, VIP tiers and cashback
- Additional games, tournaments and case battles
- Full provably-fair verification with seed rotation/reveal and public verifier
- Admin dashboard, moderation, limits and audit log

## Important

This is currently a virtual-credit prototype, not a production gambling or payment system. No real-money deposits or withdrawals, no Telegram gift transfers, and no verified ownership of real gifts are implemented. The current fairness seed/nonce flow is a development foundation, not a complete independently verifiable production scheme. Do not accept real funds or promise real prizes until authentication, security review, compliance, payment and Telegram integrations are complete.
