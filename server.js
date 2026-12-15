const express = require("express");
const crypto = require("node:crypto");
const path = require("node:path");
const { Pool } = require("pg");

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "220kb" }));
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

const eternalModels = ["Quantum","Vivid Prize","Atlantis","Fracture","Glitchy Spell","Golden Lock","Inferno","Stolen Bloom","Thor-ny","Winter","3D Glow","Addams","Bronze Sparkle","Golden Shine","Halftone","Ice Artifact","Ink Blaze","Mystic Ink","Paper Bloom","Pop Petal","Rainglow","Silver Flower","Sketchy","Smooch","Vampire","Aurora Veil","Ember Spark","Lunar Charm","Mirage","Moonstone","Nightfall","Opal Dream","Phantom Glow","Poison Ivy","Silent Bloom","Celestial Bud","Cobalt Magic","Fallout","Fireflies","Gentle Magic","Gilded Petal","Jade Bloom","Lilac Relic","Midnight Glow","Mystic Frost","Prism","Purple Bloom","Solar Flare","Sunset Jewel","Twilight Mist"];
const viceModels = ["Dark Lord","Gold Leaf","Red Dragon","Tralashark","Frappuccino","Punk Rock","Royal","Bumblebee","Crystal","Love Glazed","Mega Scoop","Raspberry","Rock Solid","Sub-Zero","Sundae Drive","Viceroy","Bite Me","Cavendish","Champion Cup","Chilly Bones","Choco Cone","Gelato Rose","Gummy Bear","Porcelain","Queen’s Gambit","Scoopzilla","Star Buddy","Stay Chill","Taiyaki","Ube Cream","Vanilla","Vanilla Brick","Vintage Bunny","Wafflesaurus","Cold Paws","Dark Sparkle","Iceman","Mermaid","Sushi","Bamboo Ice","Berry Shake","Birthday","Cherry On Top","Circus","Classic","Disco Funk","Dreamland","Pine Cone","Pumpkin Spice","Unicone"];
const eternalBackdrops = ["Black","Onyx Black","Raspberry","Steel Grey","Pacific Cyan","Midnight Blue","Satin Gold","Moonstone","Chocolate","Pacific Green","Khaki Green","Light Olive","Mystic Pearl","Fandango","Lavender","Grape","Pistachio","Sky Blue","Azure Blue","Coral Red","Rosewood","Ivory White","Platinum","Carmine","Malachite"];
const viceBackdrops = ["Aquamarine","Azure Blue","Cappuccino","Celtic Blue","Cobalt Blue","Coral Red","Dark Lilac","Deep Cyan","Desert Sand","Electric Indigo","Electric Purple","Feldgrau","Fire Engine","French Violet","Malachite","Mint Green","Old Gold","Pacific Green","Pistachio","Silver Blue","Ranger Green","Rifle Green","Sapphire","Seal Brown","Shamrock Green","Tomato","Burgundy","Caramel","Carrot Juice","Chocolate","Dark Green","French Blue","Gunship Green","Indigo Dye","Lemongrass","Light Olive","Marine Blue","Moonstone","Neon Blue","Orange","Persimmon","Pine Green","Platinum","Pure Gold","Purple","Raspberry","Roman Silver","Rosewood","Satin Gold","Sky Blue","Steel Grey","Strawberry","Tactical Pine","Black","Gunmetal","Ivory White","Mexican Pink","Midnight Blue"];
const gifts = [
  { id: "bear", name: "Мишка", value: 15, starPrice: 15, emoji: "🧸", collection: "Telegram Gifts" },
  { id: "rose", name: "Роза", value: 25, starPrice: 25, emoji: "🌹", collection: "Telegram Gifts" },
  { id: "cake", name: "Торт", value: 50, starPrice: 50, emoji: "🎂", collection: "Telegram Gifts" },
  { id: "rocket", name: "Ракета", value: 50, starPrice: 50, emoji: "🚀", collection: "Telegram Gifts" },
  { id: "diamond", name: "Алмаз", value: 100, starPrice: 100, emoji: "💎", collection: "Telegram Gifts" },
  { id: "ring", name: "Кольцо", value: 100, starPrice: 100, emoji: "💍", collection: "Telegram Gifts" },
  { id: "eternal_rose", name: "Eternal Rose", value: 2250, starPrice: 2250, emoji: "🌹", collection: "NFT · Eternal Rose", previewImage: "https://nft.fragment.com/gift/eternalrose-1.large.jpg", previewModel: "Moonstone", previewBackground: "Pistachio", previewSymbol: "Dessert", models: eternalModels, backgrounds: eternalBackdrops, symbols: ["Dessert","Melon","Brain","Chocolate","Shooting Star","Candle","Diamond","Lovely Rain"] },
  { id: "vice_cream", name: "Vice Cream", value: 350, starPrice: 350, emoji: "🍦", collection: "NFT · Vice Cream", previewImage: "https://nft.fragment.com/gift/vicecream-7.large.jpg", previewModel: "Dark Sparkle", previewBackground: "Mystic Pearl", previewSymbol: "Rose", models: viceModels, backgrounds: viceBackdrops, symbols: ["Toilet","Burger","Holy Grail","Coat of Arms","Turkey","Dice","Manta Ray","Morgenstern","Okami Wolf","Visor","Earth","Teru Bōzu","Seahorse","Pyramid","Eagle","Cap","Blood Drop","Coconut","Kashket"] }
];
const giftById = new Map(gifts.map(g => [g.id, g]));
const cases = [
  { id: "starter", name: "Стартовый", price: 40, emoji: "🎁", drops: [
    { giftId: "bear", weight: 40 }, { giftId: "rose", weight: 30 }, { giftId: "cake", weight: 20 }, { giftId: "rocket", weight: 8 }, { giftId: "vice_cream", weight: 2 }
  ]},
  { id: "premium", name: "Премиум", price: 160, emoji: "💎", drops: [
    { giftId: "rose", weight: 25 }, { giftId: "cake", weight: 25 }, { giftId: "rocket", weight: 25 }, { giftId: "diamond", weight: 15 }, { giftId: "vice_cream", weight: 10 }
  ]},
  { id: "royal", name: "Королевский", price: 500, emoji: "👑", drops: [
    { giftId: "rocket", weight: 30 }, { giftId: "diamond", weight: 25 }, { giftId: "ring", weight: 20 }, { giftId: "vice_cream", weight: 15 }, { giftId: "eternal_rose", weight: 10 }
  ]}
];
const serverSeed = process.env.SERVER_SEED || crypto.randomBytes(32).toString("hex");
const serverSeedHash = crypto.createHash("sha256").update(serverSeed).digest("hex");

function newPlayer() {
  return {
    balance: 1000,
    inventory: ["bear", "rose", "cake"].map(id => ({ ...giftById.get(id), instanceId: crypto.randomUUID() })),
    catalogVersion: 2,
    starterGiftsGranted: true,
    history: [],
    dailyClaimedAt: null,
    mines: null,
    clientSeed: "korcasino",
    nonce: 0,
    totalWagered: 0,
    totalWon: 0,
    totalGames: 0,
    ledger: [],
    promoCodesUsed: [],
    profile: { nickname: "", username: "", avatar: "" }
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
    const state = existing.rows[0].state;
    if ((state.catalogVersion || 0) < 2) {
      state.inventory = (state.inventory || []).filter(item => giftById.has(item.id));
      if (state.inventory.length === 0) state.inventory = ["bear", "rose", "cake"].map(giftId => ({ ...giftById.get(giftId), instanceId: crypto.randomUUID() }));
      state.catalogVersion = 2;
      state.starterGiftsGranted = true;
      await dbClient.query("UPDATE kor_players SET state = $2::jsonb, updated_at = now() WHERE id = $1", [id, JSON.stringify(state)]);
    }
    state.history ||= [];
    state.ledger ||= [];
    state.promoCodesUsed ||= [];
    state.profile ||= { nickname: "", username: "", avatar: "" };
    state.profile.nickname ||= ""; state.profile.username ||= ""; state.profile.avatar ||= "";
    state.nonce ||= 0;
    state.totalWagered ||= 0;
    state.totalWon ||= 0;
    state.totalGames ||= 0;
    return { id, state, dbClient };
  }
  if (!memoryPlayers.has(id)) memoryPlayers.set(id, newPlayer());
  const state = memoryPlayers.get(id);
    if ((state.catalogVersion || 0) < 2) {
    state.inventory = (state.inventory || []).filter(item => giftById.has(item.id));
    if (state.inventory.length === 0) state.inventory = ["bear", "rose", "cake"].map(giftId => ({ ...giftById.get(giftId), instanceId: crypto.randomUUID() }));
    state.catalogVersion = 2;
    state.starterGiftsGranted = true;
  }
  state.history ||= [];
  state.ledger ||= [];
  state.promoCodesUsed ||= [];
  state.profile ||= { nickname: "", username: "", avatar: "" };
  state.profile.nickname ||= ""; state.profile.username ||= ""; state.profile.avatar ||= "";
  state.nonce ||= 0;
  state.totalWagered ||= 0;
  state.totalWon ||= 0;
  state.totalGames ||= 0;
  return { id, state };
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
  state.history = state.history.slice(0, 50);
}
function addLedger(state, type, amount, details = {}) {
  state.ledger.unshift({ id: crypto.randomUUID(), type, amount, details, at: new Date().toISOString() });
  state.ledger = state.ledger.slice(0, 100);
}
function nextNonce(state) {
  state.nonce = (Number(state.nonce) || 0) + 1;
  return state.nonce;
}
function publicState(state) {
  return {
    balance: state.balance,
    profile: state.profile || { nickname: "", username: "", avatar: "" },
    inventory: state.inventory,
    gifts,
    cases: cases.map(c => ({ ...c, drops: c.drops.map(d => ({ ...giftById.get(d.giftId), chance: d.weight })) })),
    recentRounds: state.history.slice(0, 10),
    ledger: (state.ledger || []).slice(0, 20),
    stats: { totalWagered: state.totalWagered || 0, totalWon: state.totalWon || 0, totalGames: state.totalGames || 0, vipLevel: Math.floor((state.totalWagered || 0) / 1000) + 1 },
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
function publicGift(giftId) {
  const gift = giftById.get(giftId);
  const item = { ...gift, collection: gift.collection || "Telegram Gifts", instanceId: crypto.randomUUID() };
  if (gift.models?.length) {
    item.model = gift.previewModel;
    item.background = gift.previewBackground;
    item.symbol = gift.previewSymbol;
    item.image = gift.previewImage;
    item.collectionSize = gift.id === "eternal_rose" ? "50 моделей · 60 фонов · 191 узор" : "50 моделей · 80 фонов · 300 узоров";
    delete item.models; delete item.backgrounds; delete item.symbols;
  }
  return item;
}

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
  addLedger(p.state, "daily_bonus", 50);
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
  p.state.totalWagered = (p.state.totalWagered || 0) + total;
  p.state.totalGames = (p.state.totalGames || 0) + count;
  addLedger(p.state, "case_open", -total, { caseId: selected.id, count });
  const wins = [];
  for (let i = 0; i < count; i++) {
    const roundNonce = nextNonce(p.state);
    const drop = pickWeighted(selected.drops, serverSeed, p.id + ":" + p.state.clientSeed, roundNonce);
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
  const roundNonce = nextNonce(p.state);
  const roll = randomUnit(serverSeed, p.id + ":" + p.state.clientSeed, roundNonce);
  const won = roll < chance;
  p.state.inventory.splice(index, 1);
  p.state.totalWagered = (p.state.totalWagered || 0) + source.value;
  p.state.totalGames = (p.state.totalGames || 0) + 1;
  let prize = null;
  if (won) { prize = publicGift(target.id); p.state.inventory.push(prize); p.state.totalWon = (p.state.totalWon || 0) + target.value; }
  addHistory(p.state, "upgrade", { won, source: source.name, target: target.name, chance, multiplier, nonce: roundNonce });
  addLedger(p.state, "upgrade", won ? target.value : 0, { source: source.name, target: target.name, stake: source.value });
  await savePlayer(p);
  res.json({ ok: true, won, chance, roll, multiplier, prize, ...publicState(p.state) });
}));

app.post("/api/inventory/sell", (req, res) => withPlayer(req, res, async p => {
  const index = p.state.inventory.findIndex(item => item.instanceId === req.body?.itemId);
  if (index < 0) return res.status(404).json({ error: "Предмет не найден" });
  const [item] = p.state.inventory.splice(index, 1);
  const payout = Math.floor(item.value * 0.8);
  p.state.balance += payout;
  addHistory(p.state, "sell", { item: item.name, value: item.value, payout });
  addLedger(p.state, "gift_sale", payout, { item: item.name, nominalValue: item.value });
  await savePlayer(p);
  res.json({ ok: true, sold: item, payout, ...publicState(p.state) });
}));

app.post("/api/promo/redeem", (req, res) => withPlayer(req, res, async p => {
  const code = String(req.body?.code || "").trim().toUpperCase();
  const promos = { KORSTART: 100, WELCOME100: 100, GIFT50: 50 };
  if (!promos[code]) return res.status(404).json({ error: "Промокод не найден" });
  if ((p.state.promoCodesUsed || []).includes(code)) return res.status(409).json({ error: "Этот промокод уже использован" });
  p.state.promoCodesUsed = [...(p.state.promoCodesUsed || []), code];
  p.state.balance += promos[code];
  addHistory(p.state, "promo", { code, reward: promos[code] });
  addLedger(p.state, "promo", promos[code], { code });
  await savePlayer(p);
  res.json({ ok: true, reward: promos[code], ...publicState(p.state) });
}));

app.get("/api/profile", (req, res) => withPlayer(req, res, async p => res.json({
  ok: true, playerId: p.id, profile: p.state.profile || { nickname: "", username: "", avatar: "" },
  stats: publicState(p.state).stats, ledger: (p.state.ledger || []).slice(0, 50),
  history: p.state.history.slice(0, 50), inventoryCount: p.state.inventory.length
})));

app.post("/api/profile", (req, res) => withPlayer(req, res, async p => {
  const nickname = String(req.body?.nickname || "").trim();
  const username = String(req.body?.username || "").trim().replace(/^@+/, "").toLowerCase();
  const avatar = String(req.body?.avatar || "");
  if (nickname.length < 2 || nickname.length > 24) return res.status(400).json({ error: "Ник должен содержать от 2 до 24 символов" });
  if (!/^[a-z0-9_]{3,20}$/.test(username)) return res.status(400).json({ error: "@username: 3–20 символов, латиница, цифры и _" });
  if (avatar && (!/^data:image\/(png|jpeg|webp);base64,/.test(avatar) || avatar.length > 180000)) return res.status(400).json({ error: "Аватар должен быть JPG, PNG или WebP до 130 КБ" });
  if (pool) {
    const duplicate = await p.dbClient.query(
      "SELECT id FROM kor_players WHERE lower(coalesce(state->'profile'->>'username','')) = $1 AND id <> $2 LIMIT 1",
      [username, p.id]
    );
    if (duplicate.rowCount) return res.status(409).json({ error: "Этот @username уже занят" });
  } else {
    for (const [id, state] of memoryPlayers.entries()) {
      if (id !== p.id && String(state.profile?.username || "").toLowerCase() === username) return res.status(409).json({ error: "Этот @username уже занят" });
    }
  }
  p.state.profile = { nickname, username, avatar: avatar || p.state.profile?.avatar || "" };
  await savePlayer(p);
  res.json({ ok: true, profile: p.state.profile, ...publicState(p.state) });
}));

app.post("/api/mines/start", (req, res) => withPlayer(req, res, async p => {
  if (p.state.mines) return res.status(409).json({ error: "Сначала заверши текущий раунд" });
  const bet = Math.floor(Number(req.body?.bet));
  const mineCount = Math.floor(Number(req.body?.mineCount));
  if (!Number.isInteger(bet) || bet < 1 || bet > p.state.balance) return res.status(400).json({ error: "Некорректная ставка" });
  if (!Number.isInteger(mineCount) || mineCount < 1 || mineCount > 24) return res.status(400).json({ error: "Выбери от 1 до 24 мин" });
  const roundNonce = nextNonce(p.state);
  const mines = shuffledMines(serverSeed, p.id + ":" + p.state.clientSeed, roundNonce, mineCount);
  p.state.balance -= bet;
  p.state.totalWagered = (p.state.totalWagered || 0) + bet;
  p.state.totalGames = (p.state.totalGames || 0) + 1;
  addLedger(p.state, "mines_bet", -bet, { mineCount });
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
  p.state.totalWon = (p.state.totalWon || 0) + payout;
  addLedger(p.state, "mines_cashout", payout, { multiplier });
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
