const express = require("express");
const crypto = require("node:crypto");
const path = require("node:path");
const { Pool } = require("pg");

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "20kb" }));
app.use(express.static(path.join(__dirname, "public")));

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === "production";
const pool = process.env.DATABASE_URL ? new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL.includes("localhost") ? false : { rejectUnauthorized: false },
  max: 5,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000
}) : null;
const memoryPlayers = new Map();

const gifts = [
  { id: "rose", name: "Rose", value: 80, emoji: "🌹" },
  { id: "heart", name: "Heart", value: 140, emoji: "💝" },
  { id: "bear", name: "Plush Pepe", value: 260, emoji: "🐸" },
  { id: "cap", name: "Durov's Cap", value: 420, emoji: "🧢" },
  { id: "ring", name: "Signet Ring", value: 720, emoji: "💍" },
  { id: "rocket", name: "Rocket", value: 1100, emoji: "🚀" },
  { id: "trophy", name: "Trophy", value: 1850, emoji: "🏆" },
  { id: "diamond", name: "Diamond", value: 3200, emoji: "💎" },
  { id: "star", name: "Star", value: 5500, emoji: "⭐" }
];
const giftById = new Map(gifts.map(g => [g.id, g]));
const cases = [
  { id: "starter", name: "Стартовый", price: 40, emoji: "🎁", drops: [
    { giftId: "rose", weight: 35 }, { giftId: "heart", weight: 30 }, { giftId: "bear", weight: 20 }, { giftId: "cap", weight: 10 }, { giftId: "ring", weight: 5 }
  ]},
  { id: "premium", name: "Премиум", price: 160, emoji: "💎", drops: [
    { giftId: "heart", weight: 30 }, { giftId: "bear", weight: 28 }, { giftId: "ring", weight: 22 }, { giftId: "rocket", weight: 13 }, { giftId: "trophy", weight: 7 }
  ]},
  { id: "royal", name: "Королевский", price: 500, emoji: "👑", drops: [
    { giftId: "cap", weight: 28 }, { giftId: "ring", weight: 27 }, { giftId: "rocket", weight: 22 }, { giftId: "diamond", weight: 15 }, { giftId: "star", weight: 8 }
  ]}
];
const serverSeed = process.env.SERVER_SEED || crypto.randomBytes(32).toString("hex");
const serverSeedHash = crypto.createHash("sha256").update(serverSeed).digest("hex");
let nonce = 0;

function newPlayer() {
  return {
    balance: 1000,
    inventory: ["rose", "heart", "bear"].map(id => ({ ...giftById.get(id), instanceId: crypto.randomUUID(), collection: "Telegram Gifts" })),
    history: [],
    dailyClaimedAt: null,
    mines: null,
    clientSeed: "korcasino"
  };
}
function getCookie(req, name) {
  const part = (req.headers.cookie || "").split(";").map(v => v.trim()).find(v => v.startsWith(name + "="));
  return part ? decodeURIComponent(part.slice(name.length + 1)) : null;
}
function setPlayerCookie(res, id) {
  res.cookie("kor_player", id, { httpOnly: true, sameSite: "lax", secure: isProd, maxAge: 1000 * 60 * 60 * 24 * 365, path: "/" });
}
async function loadPlayer(req, res, dbClient) {
  let id = getCookie(req, "kor_player");
  if (!id || !/^[0-9a-f-]{36}$/i.test(id)) {
    id = crypto.randomUUID();
    setPlayerCookie(res, id);
  }
  if (dbClient) {
    await dbClient.query("INSERT INTO kor_players (id, state) VALUES ($1, $2::jsonb) ON CONFLICT (id) DO NOTHING", [id, JSON.stringify(newPlayer())]);
    const existing = await dbClient.query("SELECT state FROM kor_players WHERE id = $1 FOR UPDATE", [id]);
    return { id, state: existing.rows[0].state, dbClient };
  }
  if (!memoryPlayers.has(id)) memoryPlayers.set(id, newPlayer());
  return { id, state: memoryPlayers.get(id) };
}
async function savePlayer(player) {
  if (player.dbClient) await player.dbClient.query("UPDATE kor_players SET state = $2::jsonb, updated_at = now() WHERE id = $1", [player.id, JSON.stringify(player.state)]);
  else memoryPlayers.set(player.id, player.state);
}
async function withPlayer(req, res, handler) {
  let dbClient = null;
  try {
    if (pool) { dbClient = await pool.connect(); await dbClient.query("BEGIN"); }
    const player = await loadPlayer(req, res, dbClient);
    await handler(player);
    if (dbClient) {
      if (res.statusCode >= 400) await dbClient.query("ROLLBACK");
      else await dbClient.query("COMMIT");
    }
  } catch (error) {
    if (dbClient) { try { await dbClient.query("ROLLBACK"); } catch {} }
    console.error(error);
    if (!res.headersSent) res.status(500).json({ error: "Внутренняя ошибка сервера" });
  } finally {
    if (dbClient) dbClient.release();
  }
}
function randomUnit(seed, clientSeed, roundNonce, counter = 0) {
  const hex = crypto.createHmac("sha256", seed).update(clientSeed + ":" + roundNonce + ":" + counter).digest("hex");
  return parseInt(hex.slice(0, 13), 16) / 0x10000000000000;
}
function pickWeighted(list, seed, clientSeed, roundNonce) {
  let roll = randomUnit(seed, clientSeed, roundNonce) * list.reduce((s, x) => s + x.weight, 0);
  for (const entry of list) { roll -= entry.weight; if (roll < 0) return entry; }
  return list[list.length - 1];
}
function shuffledMines(seed, clientSeed, roundNonce, count) {
  const cells = Array.from({ length: 25 }, (_, i) => i);
  for (let i = cells.length - 1; i > 0; i--) {
    const j = Math.floor(randomUnit(seed, clientSeed, roundNonce, 100 + i) * (i + 1));
    [cells[i], cells[j]] = [cells[j], cells[i]];
  }
  return cells.slice(0, count);
}
function addHistory(state, type, details) {
  state.history.unshift({ id: crypto.randomUUID(), type, details, at: new Date().toISOString() });
  state.history = state.history.slice(0, 30);
}
function publicState(state) {
  return {
    balance: state.balance,
    inventory: state.inventory,
    gifts,
    cases: cases.map(c => ({ ...c, drops: c.drops.map(d => ({ ...giftById.get(d.giftId), chance: d.weight })) })),
    recentRounds: state.history.slice(0, 10),
    serverSeedHash,
    clientSeed: state.clientSeed,
    mines: state.mines ? { bet: state.mines.bet, mineCount: state.mines.mineCount, picks: state.mines.picks, multiplier: currentMinesMultiplier(state.mines.mineCount, state.mines.picks.length), active: true } : null,
    persistence: pool ? "postgres" : "memory-demo"
  };
}
function currentMinesMultiplier(mineCount, safePicks) {
  if (!safePicks) return 1;
  let probability = 1;
  for (let i = 0; i < safePicks; i++) probability *= (25 - mineCount - i) / (25 - i);
  return probability > 0 ? 0.97 / probability : 0;
}
function publicGift(giftId) { return { ...giftById.get(giftId), collection: "Telegram Gifts", instanceId: crypto.randomUUID() }; }

app.get("/api/health", (_req, res) => res.json({ ok: true, service: "KorCasino", database: pool ? "connected-configured" : "not-configured" }));
app.get("/api/state", (req, res) => withPlayer(req, res, async p => res.json(publicState(p.state))));

app.post("/api/seed", (req, res) => withPlayer(req, res, async p => {
  const seed = String(req.body?.clientSeed || "").trim();
  if (seed.length < 1 || seed.length > 64) return res.status(400).json({ error: "Сид должен содержать от 1 до 64 символов" });
  if (p.state.mines) return res.status(409).json({ error: "Нельзя менять сид во время игры" });
  p.state.clientSeed = seed;
  await savePlayer(p);
  res.json(publicState(p.state));
}));

app.post("/api/bonus/daily", (req, res) => withPlayer(req, res, async p => {
  const now = Date.now();
  if (p.state.dailyClaimedAt && now - p.state.dailyClaimedAt < 86400000) return res.status(409).json({ error: "Ежедневный бонус уже получен" });
  p.state.dailyClaimedAt = now;
  p.state.balance += 50;
  addHistory(p.state, "bonus", { reward: 50 });
  await savePlayer(p);
  res.json({ ok: true, reward: 50, ...publicState(p.state) });
}));

app.post("/api/cases/open", (req, res) => withPlayer(req, res, async p => {
  const selected = cases.find(c => c.id === req.body?.caseId);
  const count = Math.max(1, Math.min(5, Number(req.body?.count) || 1));
  if (!selected) return res.status(404).json({ error: "Кейс не найден" });
  const total = selected.price * count;
  if (p.state.balance < total) return res.status(400).json({ error: "Недостаточно баланса" });
  p.state.balance -= total;
  const wins = [];
  for (let i = 0; i < count; i++) {
    const roundNonce = ++nonce;
    const drop = pickWeighted(selected.drops, serverSeed, p.state.clientSeed, roundNonce);
    const gift = publicGift(drop.giftId);
    p.state.inventory.push(gift);
    wins.push(gift);
    addHistory(p.state, "case", { caseName: selected.name, gift: gift.name, value: gift.value, nonce: roundNonce });
  }
  await savePlayer(p);
  res.json({ ok: true, wins, ...publicState(p.state) });
}));

app.post("/api/upgrade", (req, res) => withPlayer(req, res, async p => {
  const index = p.state.inventory.findIndex(item => item.instanceId === req.body?.itemId);
  const target = giftById.get(String(req.body?.targetGiftId || ""));
  if (index < 0) return res.status(404).json({ error: "Предмет не найден в инвентаре" });
  if (!target) return res.status(404).json({ error: "Подарок-цель не найден" });
  const source = p.state.inventory[index];
  if (target.value <= source.value) return res.status(400).json({ error: "Цель должна быть дороже исходного подарка" });
  const multiplier = target.value / source.value;
  if (multiplier > 50) return res.status(400).json({ error: "Максимальный множитель — ×50" });
  const chance = Math.min(0.95, (source.value / target.value) * 0.96);
  const roundNonce = ++nonce;
  const won = randomUnit(serverSeed, p.state.clientSeed, roundNonce) < chance;
  p.state.inventory.splice(index, 1);
  let prize = null;
  if (won) { prize = publicGift(target.id); p.state.inventory.push(prize); }
  addHistory(p.state, "upgrade", { won, source: source.name, target: target.name, chance, multiplier, nonce: roundNonce });
  await savePlayer(p);
  res.json({ ok: true, won, chance, multiplier, prize, ...publicState(p.state) });
}));

app.post("/api/mines/start", (req, res) => withPlayer(req, res, async p => {
  if (p.state.mines) return res.status(409).json({ error: "Сначала заверши текущий раунд" });
  const bet = Math.floor(Number(req.body?.bet));
  const mineCount = Math.floor(Number(req.body?.mineCount));
  if (!Number.isInteger(bet) || bet < 1 || bet > p.state.balance) return res.status(400).json({ error: "Некорректная ставка" });
  if (!Number.isInteger(mineCount) || mineCount < 1 || mineCount > 24) return res.status(400).json({ error: "Выбери от 1 до 24 мин" });
  const roundNonce = ++nonce;
  const mines = shuffledMines(serverSeed, p.state.clientSeed, roundNonce, mineCount);
  p.state.balance -= bet;
  p.state.mines = { bet, mineCount, mines, picks: [], nonce: roundNonce };
  await savePlayer(p);
  res.json({ ok: true, ...publicState(p.state) });
}));
app.post("/api/mines/pick", (req, res) => withPlayer(req, res, async p => {
  const game = p.state.mines;
  if (!game) return res.status(409).json({ error: "Сначала начни раунд" });
  const cell = Number(req.body?.cell);
  if (!Number.isInteger(cell) || cell < 0 || cell > 24 || game.picks.includes(cell)) return res.status(400).json({ error: "Некорректная клетка" });
  game.picks.push(cell);
  if (game.mines.includes(cell)) {
    p.state.mines = null;
    addHistory(p.state, "mines", { won: false, bet: game.bet, picks: game.picks.length, result: "mine" });
    await savePlayer(p);
    return res.json({ ok: true, hit: true, revealedMines: game.mines, ...publicState(p.state) });
  }
  await savePlayer(p);
  res.json({ ok: true, hit: false, ...publicState(p.state) });
}));
app.post("/api/mines/cashout", (req, res) => withPlayer(req, res, async p => {
  const game = p.state.mines;
  if (!game || game.picks.length < 1) return res.status(409).json({ error: "Открой хотя бы одну безопасную клетку" });
  const multiplier = currentMinesMultiplier(game.mineCount, game.picks.length);
  const payout = Math.floor(game.bet * multiplier);
  p.state.balance += payout;
  p.state.mines = null;
  addHistory(p.state, "mines", { won: true, bet: game.bet, picks: game.picks.length, multiplier, payout });
  await savePlayer(p);
  res.json({ ok: true, hit: false, payout, multiplier, ...publicState(p.state) });
}));

app.get("*", (_req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));
async function start() {
  if (pool) {
    await pool.query(`CREATE TABLE IF NOT EXISTS kor_players (
      id uuid PRIMARY KEY,
      state jsonb NOT NULL,
      updated_at timestamptz NOT NULL DEFAULT now()
    )`);
    await pool.query("CREATE INDEX IF NOT EXISTS kor_players_updated_at_idx ON kor_players (updated_at)");
  } else {
    console.warn("DATABASE_URL is not set: running isolated in-memory demo mode.");
  }
  app.listen(PORT, () => console.log("KorCasino listening on " + PORT));
}
start().catch(error => { console.error("KorCasino startup failed", error); process.exit(1); });
