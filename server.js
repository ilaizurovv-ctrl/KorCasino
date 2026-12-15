const express = require("express");
const crypto = require("node:crypto");
const path = require("node:path");

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const PORT = process.env.PORT || 3000;
const serverSeed = process.env.SERVER_SEED || crypto.randomBytes(32).toString("hex");
const serverSeedHash = crypto.createHash("sha256").update(serverSeed).digest("hex");

// Prototype data. Replace with Neon/PostgreSQL before enabling multi-user accounts.
const state = {
  balance: 1000,
  inventory: [
    { id: "g1", name: "Plush Pepe", collection: "Telegram Gifts", value: 250, emoji: "🐸" },
    { id: "g2", name: "Durov's Cap", collection: "Telegram Gifts", value: 420, emoji: "🧢" },
    { id: "g3", name: "Signet Ring", collection: "Telegram Gifts", value: 160, emoji: "💍" }
  ],
  rounds: [],
  dailyClaimedAt: null
};

const cases = [
  { id: "starter", name: "Стартовый", price: 40, emoji: "🎁", drops: [
    { name: "Сердце", emoji: "💝", value: 25, weight: 50 },
    { name: "Роза", emoji: "🌹", value: 55, weight: 30 },
    { name: "Plush Pepe", emoji: "🐸", value: 250, weight: 15 },
    { name: "Durov's Cap", emoji: "🧢", value: 700, weight: 5 }
  ]},
  { id: "premium", name: "Премиум", price: 150, emoji: "💎", drops: [
    { name: "Роза", emoji: "🌹", value: 100, weight: 45 },
    { name: "Signet Ring", emoji: "💍", value: 220, weight: 30 },
    { name: "Plush Pepe", emoji: "🐸", value: 500, weight: 20 },
    { name: "Durov's Cap", emoji: "🧢", value: 1800, weight: 5 }
  ]}
];

function fairNumber(clientSeed, nonce) {
  const digest = crypto.createHmac("sha256", serverSeed).update(clientSeed + ":" + nonce).digest("hex");
  return parseInt(digest.slice(0, 12), 16) / 0xffffffffffff;
}
function publicState() {
  return {
    balance: state.balance,
    inventory: state.inventory,
    cases: cases.map(({ drops, ...c }) => ({ ...c, drops: drops.map(d => ({ ...d, chance: d.weight })) })),
    serverSeedHash,
    recentRounds: state.rounds.slice(-8).reverse()
  };
}
function addRound(type, result) {
  const round = { id: crypto.randomUUID(), type, result, at: new Date().toISOString() };
  state.rounds.push(round);
  return round;
}

app.get("/api/health", (_req, res) => res.json({ ok: true, service: "KorCasino" }));
app.get("/api/state", (_req, res) => res.json(publicState()));

app.post("/api/bonus/daily", (_req, res) => {
  const now = Date.now();
  if (state.dailyClaimedAt && now - state.dailyClaimedAt < 86400000) {
    return res.status(409).json({ error: "Ежедневный бонус уже получен" });
  }
  state.dailyClaimedAt = now;
  state.balance += 50;
  res.json({ ok: true, reward: 50, ...publicState() });
});

app.post("/api/cases/open", (req, res) => {
  const { caseId, clientSeed = "korcasino-player", count = 1 } = req.body || {};
  const selected = cases.find(c => c.id === caseId);
  const qty = Math.max(1, Math.min(5, Number(count) || 1));
  if (!selected) return res.status(404).json({ error: "Кейс не найден" });
  const total = selected.price * qty;
  if (state.balance < total) return res.status(400).json({ error: "Недостаточно баланса" });
  state.balance -= total;
  const wins = [];
  for (let i = 0; i < qty; i++) {
    const n = state.rounds.length + 1;
    let roll = fairNumber(String(clientSeed), n) * 100;
    let drop = selected.drops[selected.drops.length - 1];
    for (const candidate of selected.drops) {
      roll -= candidate.weight;
      if (roll < 0) { drop = candidate; break; }
    }
    const item = { id: crypto.randomUUID(), name: drop.name, collection: "Telegram Gifts", value: drop.value, emoji: drop.emoji };
    state.inventory.push(item);
    wins.push(item);
    addRound("case", { caseId, item, nonce: n, clientSeed: String(clientSeed), serverSeedHash });
  }
  res.json({ ok: true, wins, ...publicState() });
});

app.post("/api/upgrade", (req, res) => {
  const { itemId, targetValue, clientSeed = "korcasino-player" } = req.body || {};
  const index = state.inventory.findIndex(item => item.id === itemId);
  if (index < 0) return res.status(404).json({ error: "Предмет не найден" });
  const item = state.inventory[index];
  const target = Number(targetValue);
  if (!Number.isFinite(target) || target <= item.value || target > item.value * 50) {
    return res.status(400).json({ error: "Цель должна быть дороже предмета, максимум ×50" });
  }
  const chance = Math.min(0.95, (item.value / target) * 0.96);
  const nonce = state.rounds.length + 1;
  const won = fairNumber(String(clientSeed), nonce) < chance;
  state.inventory.splice(index, 1);
  let prize = null;
  if (won) {
    prize = { id: crypto.randomUUID(), name: "Подарок улучшения", collection: "Telegram Gifts", value: Math.round(target), emoji: "🎁" };
    state.inventory.push(prize);
  }
  addRound("upgrade", { won, chance, multiplier: target / item.value, sourceItem: item.name, prize, nonce, clientSeed: String(clientSeed), serverSeedHash });
  res.json({ ok: true, won, chance, prize, ...publicState() });
});

app.post("/api/mines", (req, res) => {
  const { bet, mines = 3, picks = [], cashout = false, clientSeed = "korcasino-player" } = req.body || {};
  const wager = Number(bet);
  const mineCount = Math.max(1, Math.min(24, Number(mines) || 3));
  if (!Number.isFinite(wager) || wager < 1 || wager > state.balance) return res.status(400).json({ error: "Некорректная ставка" });
  if (cashout) return res.status(400).json({ error: "Нет активного раунда для вывода" });
  if (!Array.isArray(picks) || picks.length > 25) return res.status(400).json({ error: "Некорректные клетки" });
  const nonce = state.rounds.length + 1;
  const digest = crypto.createHmac("sha256", serverSeed).update(String(clientSeed) + ":" + nonce).digest();
  const mineCells = new Set();
  for (let i = 0; i < 25; i++) {
    const v = digest.readUInt32BE((i * 4) % 28) % 25;
    if (mineCells.size < mineCount) mineCells.add(v);
  }
  const hit = picks.some(p => mineCells.has(Number(p)));
  const safePicks = picks.map(Number).filter(p => Number.isInteger(p) && p >= 0 && p < 25);
  const multiplier = safePicks.length ? Math.max(1, Math.pow(25 / (25 - mineCount), safePicks.length) * 0.96) : 1;
  state.balance -= wager;
  const payout = hit ? 0 : Math.floor(wager * multiplier);
  state.balance += payout;
  addRound("mines", { bet: wager, mines: mineCount, picks: safePicks, hit, multiplier, payout, nonce, clientSeed: String(clientSeed), serverSeedHash });
  res.json({ ok: true, hit, payout, multiplier, balance: state.balance, mineCount, ...publicState() });
});

app.get("*", (_req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));
app.listen(PORT, () => console.log("KorCasino listening on " + PORT));
