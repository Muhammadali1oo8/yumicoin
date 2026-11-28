
const express = require("express");
const Database = require("better-sqlite3");
const crypto = require("crypto");
const path = require("path");

const app = express();
const db = new Database(process.env.DB_PATH || "yumicoin.db");
const PORT = process.env.PORT || 3000;
const BOT_TOKEN = process.env.BOT_TOKEN || "";
const ADMIN_IDS = (process.env.ADMIN_IDS || "").split(",").filter(Boolean);

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, username TEXT,
  coins INTEGER NOT NULL DEFAULT 0, last_daily INTEGER DEFAULT 0,
  referred_by TEXT, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS gifts (
  id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL,
  emoji TEXT NOT NULL DEFAULT '🎁', price INTEGER NOT NULL,
  active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL,
  amount INTEGER NOT NULL, reason TEXT NOT NULL, created_at INTEGER NOT NULL
);
`);

const settingDefaults = {
  tap_reward: "1",
  daily_reward: "25",
  referral_reward: "50",
  taps_per_day: "1000"
};

for (const [k, v] of Object.entries(settingDefaults)) {
  db.prepare("INSERT OR IGNORE INTO settings(key,value) VALUES(?,?)").run(k, v);
}

if (db.prepare("SELECT COUNT(*) n FROM gifts").get().n === 0) {
  const ins = db.prepare("INSERT INTO gifts(title,emoji,price) VALUES(?,?,?)");
  [["Kichik sovg‘a", "🎁", 1000], ["Yurak", "❤️", 5000], ["Oltin sovg‘a", "🌟", 20000]].forEach(x => ins.run(...x));
}

const now = () => Math.floor(Date.now() / 1000);

function verifyTelegram(initData) {
  if (!BOT_TOKEN) throw new Error("BOT_TOKEN serverda sozlanmagan");

  const p = new URLSearchParams(initData || "");
  const hash = p.get("hash");

  if (!hash) throw new Error("Telegram tasdiqlash ma'lumoti topilmadi");

  p.delete("hash");

  const check = [...p.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join("\n");

  const secret = crypto.createHmac("sha256", "WebAppData").update(BOT_TOKEN).digest();
  const expected = crypto.createHmac("sha256", secret).update(check).digest("hex");

  if (hash.length !== expected.length ||
      !crypto.timingSafeEqual(Buffer.from(hash), Buffer.from(expected))) {
    throw new Error("Telegram imzosi noto‘g‘ri");
  }

  const authDate = Number(p.get("auth_date") || 0);
  if (!authDate || now() - authDate > 86400) {
    throw new Error("Sessiya eskirgan, botni qayta oching");
  }

  return JSON.parse(p.get("user") || "{}");
}

function auth(req, res, next) {
  try {
    const tg = verifyTelegram(req.headers["x-telegram-init-data"]);
    if (!tg.id) throw new Error("Foydalanuvchi aniqlanmadi");
    req.tg = tg;
    next();
  } catch (e) {
    res.status(401).json({ error: e.message });
  }
}

function getSetting(k) {
  return Number(db.prepare("SELECT value FROM settings WHERE key=?").get(k)?.value || 0);
}

function ensureUser(tg, startParam) {
  const id = String(tg.id);
  const exists = db.prepare("SELECT id FROM users WHERE id=?").get(id);

  if (!exists) {
    const ref = String(startParam || "").startsWith("ref_") ? String(startParam).slice(4) : "";
    const validRef = ref && ref !== id && db.prepare("SELECT id FROM users WHERE id=?").get(ref) ? ref : null;

    db.prepare("INSERT INTO users(id,name,username,referred_by,created_at) VALUES(?,?,?,?,?)")
      .run(id, [tg.first_name, tg.last_name].filter(Boolean).join(" ") || "O‘yinchi", tg.username || null, validRef, now());

    if (validRef) {
      const reward = getSetting("referral_reward");
      db.prepare("UPDATE users SET coins=coins+? WHERE id=?").run(reward, validRef);
      db.prepare("INSERT INTO transactions(user_id,amount,reason,created_at) VALUES(?,?,?,?)")
        .run(validRef, reward, "Referal mukofoti", now());
    }
  } else {
    db.prepare("UPDATE users SET name=?,username=? WHERE id=?")
      .run([tg.first_name, tg.last_name].filter(Boolean).join(" ") || "O‘yinchi", tg.username || null, id);
  }

  return db.prepare("SELECT * FROM users WHERE id=?").get(id);
}

app.get("/api/me", auth, (req, res) => {
  const u = ensureUser(req.tg, req.query.start);
  const gifts = db.prepare("SELECT id,title,emoji,price FROM gifts WHERE active=1 ORDER BY price").all();
  const count = db.prepare("SELECT COUNT(*) n FROM users WHERE referred_by=?").get(u.id).n;

  res.json({
    user: { id: u.id, name: u.name, coins: u.coins, referrals: count },
    settings: {
      tapReward: getSetting("tap_reward"),
      dailyReward: getSetting("daily_reward"),
      tapsPerDay: getSetting("taps_per_day")
    },
    gifts,
    refLink: `https://t.me/${process.env.BOT_USERNAME || "YOUR_BOT_USERNAME"}?start=ref_${u.id}`
  });
});

app.post("/api/tap", auth, (req, res) => {
  const u = ensureUser(req.tg, "");
  const day = Math.floor(now() / 86400);
  const key = `taps_${u.id}_${day}`;
  const current = Number(db.prepare("SELECT value FROM settings WHERE key=?").get(key)?.value || 0);
  const limit = getSetting("taps_per_day");

  if (current >= limit) return res.status(429).json({ error: "Bugungi bosish limiti tugadi" });

  const reward = getSetting("tap_reward");

  const tx = db.transaction(() => {
    db.prepare("UPDATE users SET coins=coins+? WHERE id=?").run(reward, u.id);
    db.prepare("INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(key, String(current + 1));
    db.prepare("INSERT INTO transactions(user_id,amount,reason,created_at) VALUES(?,?,?,?)").run(u.id, reward, "Coin bosish", now());
  });

  tx();
  res.json({ coins: db.prepare("SELECT coins FROM users WHERE id=?").get(u.id).coins, reward });
});

app.post("/api/daily", auth, (req, res) => {
  const u = ensureUser(req.tg, "");
  const day = Math.floor(now() / 86400);

  if (Math.floor(u.last_daily / 86400) === day) {
    return res.status(400).json({ error: "Bugungi bonus allaqachon olingan" });
  }

  const reward = getSetting("daily_reward");
  db.prepare("UPDATE users SET coins=coins+?,last_daily=? WHERE id=?").run(reward, now(), u.id);
  db.prepare("INSERT INTO transactions(user_id,amount,reason,created_at) VALUES(?,?,?,?)").run(u.id, reward, "Kunlik bonus", now());

  res.json({ coins: u.coins + reward, reward });
});

app.post("/api/gift/buy", auth, (req, res) => {
  const u = ensureUser(req.tg, "");
  const gift = db.prepare("SELECT * FROM gifts WHERE id=? AND active=1").get(Number(req.body.giftId));

  if (!gift) return res.status(404).json({ error: "Sovg‘a topilmadi" });
  if (u.coins < gift.price) return res.status(400).json({ error: "Coin yetarli emas" });

  const tx = db.transaction(() => {
    db.prepare("UPDATE users SET coins=coins-? WHERE id=?").run(gift.price, u.id);
    db.prepare("INSERT INTO transactions(user_id,amount,reason,created_at) VALUES(?,?,?,?)")
      .run(u.id, -gift.price, `Sovg‘a: ${gift.title}`, now());
  });

  tx();
  res.json({ ok: true, coins: u.coins - gift.price, message: "Sovg‘a xaridi qayd etildi" });
});

function admin(req, res, next) {
  if (!ADMIN_IDS.includes(String(req.tg.id))) {
    return res.status(403).json({ error: "Admin ruxsati yo‘q" });
  }
  next();
}

app.get("/api/admin", auth, admin, (req, res) => {
  res.json({
    settings: Object.fromEntries(db.prepare("SELECT key,value FROM settings WHERE key NOT LIKE 'taps_%'").all().map(x => [x.key, x.value])),
    gifts: db.prepare("SELECT * FROM gifts ORDER BY price").all(),
    users: db.prepare("SELECT COUNT(*) n FROM users").get().n
  });
});

app.post("/api/admin/settings", auth, admin, (req, res) => {
  const allowed = ["tap_reward", "daily_reward", "referral_reward", "taps_per_day"];

  const tx = db.transaction(() => {
    for (const k of allowed) {
      if (req.body[k] !== undefined) {
        const v = Number(req.body[k]);
        if (!Number.isInteger(v) || v < 0 || v > 100000000) {
          throw new Error("Noto‘g‘ri qiymat: " + k);
        }
        db.prepare("INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value")
          .run(k, String(v));
      }
    }
  });

  try {
    tx();
    res.json({ ok: true });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

app.post("/api/admin/gifts", auth, admin, (req, res) => {
  const { id, title, emoji, price, active } = req.body;

  if (!title || !Number.isInteger(Number(price)) || Number(price) < 0) {
    return res.status(400).json({ error: "Sovg‘a nomi va narxini tekshiring" });
  }

  if (id) {
    db.prepare("UPDATE gifts SET title=?,emoji=?,price=?,active=? WHERE id=?")
      .run(title, emoji || "🎁", Number(price), active ? 1 : 0, Number(id));
  } else {
    db.prepare("INSERT INTO gifts(title,emoji,price,active) VALUES(?,?,?,?)")
      .run(title, emoji || "🎁", Number(price), active === false ? 0 : 1);
  }

  res.json({ ok: true });
});

app.delete("/api/admin/gifts/:id", auth, admin, (req, res) => {
  db.prepare("UPDATE gifts SET active=0 WHERE id=?").run(Number(req.params.id));
  res.json({ ok: true });
});

app.get("/api/health", (req, res) => res.json({ ok: true, service: "Yumicoin" }));

app.listen(PORT, () => console.log(`Yumicoin running on ${PORT}`));
    
