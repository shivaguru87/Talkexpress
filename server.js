require("dotenv").config();
const express = require("express");
const path = require("path");
const { Pool } = require("pg");

const app = express();
const PORT = Number(process.env.PORT || 3000);
const PUBLIC_DIR = path.join(__dirname, "public");

const PI_API_KEY = (process.env.PI_API_KEY || process.env.PI_NETWORK_API_KEY || "").trim();
const DEMO_MODE = String(process.env.DEMO_MODE || "false").toLowerCase() === "true";
const PI_APP_URL = (process.env.PI_APP_URL || "https://www.talkexpress8475.pinet.com").replace(/\/+$/, "");
const TALKCHATT_URL = (process.env.TALKCHATT_URL || "https://talkchatt3334.pinet.com").replace(/\/+$/, "");
const EDIT_DELETE_WINDOW_MS = 60 * 60 * 1000;

const SUBSCRIPTION_PLANS = {
  standard: { id: "standard", label: "Standard", amountPi: 0.5, days: 30, dailyPostLimit: 5 },
  creator: { id: "creator", label: "Creator", amountPi: 1.0, days: 30, dailyPostLimit: 25 },
};

function parseSet(envVal, lowercase = true) {
  return new Set(
    String(envVal || "")
      .split(",")
      .map((s) => {
        const clean = s.trim().replace(/^@/, "");
        return lowercase ? clean.toLowerCase() : clean;
      })
      .filter(Boolean)
  );
}

const FOUNDER_USERNAMES = parseSet(process.env.FOUNDER_USERNAMES, true);
const FOUNDER_UIDS = parseSet(process.env.FOUNDER_UIDS, false);
const UNLIMITED_USERNAMES = parseSet(process.env.UNLIMITED_USERNAMES, true);

const ALLOWED_AVATARS = new Set([
  "av_initials", "av_pi", "av_rocket", "av_brain", "av_lightning", "av_shield",
  "av_crown", "av_gem", "av_owl", "av_lion", "av_fox", "av_wolf",
  "av_eagle", "av_dragon", "av_cat", "av_dog", "av_panda", "av_robot",
  "av_alien", "av_globe", "av_compass", "av_chart", "av_book", "av_fire"
]);
const ALLOWED_BG = new Set(["bg_purple", "bg_blue", "bg_emerald", "bg_amber", "bg_rose", "bg_slate"]);
const BLOCKED_DISPLAY_NAMES = ["founder", "admin", "official", "pi core", "talkexpress"];

const connectionString =
  process.env.TALKEXPRESS_DATABASE_URL ||
  process.env.DATABASE_URL ||
  process.env.DATABASE_URL_UNPOOLED ||
  "";

const pool = connectionString
  ? new Pool({ connectionString, ssl: { rejectUnauthorized: false } })
  : null;

function isPiBrowserRequest(req) {
  if (String(req.headers["x-pi-browser"] || "") === "1") return true;
  const ua = String(req.headers["user-agent"] || "");
  return /PiBrowser|Pi Network/i.test(ua);
}

function isFounder(user) {
  if (!user) return false;
  const uid = String(user.uid || "").trim();
  const uname = String(user.username || "").trim().replace(/^@/, "").toLowerCase();
  return (uid && FOUNDER_UIDS.has(uid)) || (uname && FOUNDER_USERNAMES.has(uname));
}

function isUnlimitedUser(user) {
  if (!user) return false;
  const uname = String(user.username || "").trim().replace(/^@/, "").toLowerCase();
  return Boolean(uname && UNLIMITED_USERNAMES.has(uname));
}

function hasUnlimitedAccess(user) {
  return isFounder(user) || isUnlimitedUser(user);
}

function getEffectiveTier(row) {
  if (!row) return "free";
  const expiresAt = Number(row.plan_expires_at || 0);
  if (row.plan_tier && row.plan_tier !== "free" && expiresAt > Date.now()) {
    return row.plan_tier;
  }
  return "free";
}

function getDailyPostLimit(user) {
  if (hasUnlimitedAccess(user)) return 999999;
  if (Number(user.trust_score) < 40) return 0;
  const tier = getEffectiveTier(user);
  if (tier === "creator") return SUBSCRIPTION_PLANS.creator.dailyPostLimit;
  if (tier === "standard") return SUBSCRIPTION_PLANS.standard.dailyPostLimit;
  return DEMO_MODE ? 5 : 0;
}

function decorateUser(row) {
  if (!row) return row;
  const founder = isFounder(row);
  const unlimited = isUnlimitedUser(row);
  const effectiveTier = getEffectiveTier(row);
  return {
    ...row,
    plan_tier: effectiveTier,
    is_founder: founder,
    is_unlimited: unlimited,
    daily_post_limit: getDailyPostLimit({ ...row, plan_tier: effectiveTier }),
    trust_score: founder ? 100 : row.trust_score
  };
}

function sanitizeLink(raw) {
  const s = String(raw || "").trim().slice(0, 500);
  if (!s) return { url: null, valid: true };
  if (!/^(https:\/\/|pi:\/\/)/i.test(s) || /[\s\\]/.test(s)) return { url: null, valid: false };

  let parsed;
  try {
    parsed = new URL(s.replace(/^pi:\/\//i, "https://"));
  } catch {
    return { url: null, valid: false };
  }
  if (parsed.username || parsed.password) return { url: null, valid: false };

  const host = parsed.hostname.toLowerCase().replace(/\.$/, "");
  const isPiNet = host === "pinet.com" || host.endsWith(".pinet.com");
  if (!isPiNet) return { url: null, valid: false };

  const scheme = /^pi:\/\//i.test(s) ? "pi://" : "https://";
  return { url: (scheme + parsed.host + parsed.pathname + parsed.search + parsed.hash).slice(0, 500), valid: true };
}

function isValidPiWallet(addr) {
  return /^G[A-Z2-7]{55}$/.test(String(addr || "").trim());
}

function canModifyPost(postCreatedAt) {
  if (DEMO_MODE) return true;
  return (Date.now() - Number(postCreatedAt || 0)) <= EDIT_DELETE_WINDOW_MS;
}

let dbReady = false;
async function initDb() {
  if (!pool || dbReady) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      uid TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL DEFAULT '',
      country TEXT NOT NULL DEFAULT '',
      avatar_id TEXT NOT NULL DEFAULT 'av_initials',
      avatar_bg TEXT NOT NULL DEFAULT 'bg_purple',
      bio TEXT NOT NULL DEFAULT '',
      pinned_post_id TEXT,
      wallet_address TEXT,
      wallet_updated_at BIGINT NOT NULL DEFAULT 0,
      plan_tier TEXT NOT NULL DEFAULT 'free',
      plan_expires_at BIGINT NOT NULL DEFAULT 0,
      trust_score INT NOT NULL DEFAULT 50,
      forecast_correct INT NOT NULL DEFAULT 0,
      forecast_total INT NOT NULL DEFAULT 0,
      is_founder BOOLEAN NOT NULL DEFAULT FALSE,
      created_at BIGINT NOT NULL
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username_lower ON users (LOWER(username));

    CREATE TABLE IF NOT EXISTS subscriptions (
      id TEXT PRIMARY KEY,
      uid TEXT NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
      plan_tier TEXT NOT NULL,
      amount_pi NUMERIC(10, 2) NOT NULL,
      payment_id TEXT NOT NULL UNIQUE,
      txid TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at BIGINT NOT NULL,
      expires_at BIGINT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS follows (
      follower_uid TEXT NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
      following_uid TEXT NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
      created_at BIGINT NOT NULL,
      PRIMARY KEY (follower_uid, following_uid),
      CHECK (follower_uid <> following_uid)
    );
    CREATE INDEX IF NOT EXISTS idx_follows_following ON follows (following_uid);

    CREATE TABLE IF NOT EXISTS posts (
      id TEXT PRIMARY KEY,
      author_uid TEXT NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
      parent_id TEXT,
      repost_of TEXT,
      quote_of TEXT,
      body TEXT NOT NULL,
      link_url TEXT,
      upvotes INT NOT NULL DEFAULT 0,
      fires INT NOT NULL DEFAULT 0,
      dislikes INT NOT NULL DEFAULT 0,
      flags INT NOT NULL DEFAULT 0,
      views INT NOT NULL DEFAULT 0,
      created_at BIGINT NOT NULL,
      updated_at BIGINT
    );
    CREATE INDEX IF NOT EXISTS idx_posts_created_at ON posts (created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_posts_parent_id ON posts (parent_id);

    CREATE TABLE IF NOT EXISTS post_reactions (
      post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
      uid TEXT NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
      kind TEXT NOT NULL,
      created_at BIGINT NOT NULL,
      PRIMARY KEY (post_id, uid, kind)
    );

    CREATE TABLE IF NOT EXISTS bookmarks (
      uid TEXT NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
      post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
      created_at BIGINT NOT NULL,
      PRIMARY KEY (uid, post_id)
    );

    CREATE TABLE IF NOT EXISTS predictions (
      id TEXT PRIMARY KEY,
      author_uid TEXT NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
      question TEXT NOT NULL,
      options JSONB NOT NULL,
      closes_at BIGINT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open',
      winning_option INT,
      resolution_note TEXT DEFAULT '',
      source_url TEXT DEFAULT '',
      created_at BIGINT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS prediction_votes (
      prediction_id TEXT NOT NULL REFERENCES predictions(id) ON DELETE CASCADE,
      uid TEXT NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
      option_index INT NOT NULL,
      created_at BIGINT NOT NULL,
      PRIMARY KEY (prediction_id, uid)
    );

    CREATE TABLE IF NOT EXISTS dms (
      id TEXT PRIMARY KEY,
      sender_uid TEXT NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
      recipient_uid TEXT NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
      body TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'request',
      created_at BIGINT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS trust_events (
      id TEXT PRIMARY KEY,
      uid TEXT NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
      delta INT NOT NULL,
      reason TEXT NOT NULL,
      created_at BIGINT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_blocks (
      blocker_uid TEXT NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
      blocked_uid TEXT NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
      reason TEXT DEFAULT '',
      created_at BIGINT NOT NULL,
      PRIMARY KEY (blocker_uid, blocked_uid)
    );

    CREATE TABLE IF NOT EXISTS feedback (
      id TEXT PRIMARY KEY,
      uid TEXT,
      message TEXT NOT NULL,
      created_at BIGINT NOT NULL
    );
  `);
  dbReady = true;
}

async function getUserCounts(uid) {
  const res = await pool.query(
    `SELECT
       (SELECT COUNT(*)::int FROM follows WHERE following_uid = $1) AS followers_count,
       (SELECT COUNT(*)::int FROM follows WHERE follower_uid = $1) AS following_count,
       (SELECT COUNT(*)::int FROM bookmarks WHERE uid = $1) AS bookmarks_count,
       (SELECT COUNT(*)::int FROM posts WHERE author_uid = $1 AND parent_id IS NULL) AS posts_count`,
    [uid]
  );
  return res.rows[0];
}

async function verifyPiToken(accessToken) {
  const token = String(accessToken || "").trim();
  if (!token) throw new Error("Pi access token is required.");
  const resp = await fetch("https://api.minepi.com/v2/me", {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (!resp.ok) throw new Error("Invalid or expired Pi access token.");
  return resp.json();
}

async function callPiServerApi(endpoint, method = "POST", body = null) {
  if (!PI_API_KEY) {
    const err = new Error("Pi payment API key is not configured yet.");
    err.code = "PI_API_KEY_MISSING";
    throw err;
  }
  const resp = await fetch(`https://api.minepi.com/v2${endpoint}`, {
    method,
    headers: {
      Authorization: `Key ${PI_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: body ? JSON.stringify(body) : undefined
  });
  if (!resp.ok) {
    const text = await resp.text().catch(() => "");
    throw new Error(`Pi API error (${resp.status}): ${text || "request failed"}`);
  }
  return resp.json();
}

async function adjustTrust(uid, delta, reason) {
  const userRes = await pool.query(`SELECT uid, username FROM users WHERE uid = $1`, [uid]);
  if (userRes.rows.length && isFounder(userRes.rows[0])) return;
  const id = `te_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  await pool.query(
    `UPDATE users SET trust_score = GREATEST(0, LEAST(100, trust_score + $1)) WHERE uid = $2`,
    [delta, uid]
  );
  await pool.query(
    `INSERT INTO trust_events (id, uid, delta, reason, created_at) VALUES ($1, $2, $3, $4, $5)`,
    [id, uid, delta, reason, Date.now()]
  );
}

async function activateMonthlySubscription(uid, plan, paymentId, txid, status = "active") {
  const now = Date.now();
  const durationMs = plan.days * 86400 * 1000;
  const id = `sub_${now}_${Math.random().toString(36).slice(2, 7)}`;

  await pool.query(
    `INSERT INTO subscriptions (id, uid, plan_tier, amount_pi, payment_id, txid, status, created_at, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     ON CONFLICT (payment_id) DO UPDATE
       SET txid = COALESCE(EXCLUDED.txid, subscriptions.txid),
           status = EXCLUDED.status,
           expires_at = EXCLUDED.expires_at`,
    [id, uid, plan.id, plan.amountPi, String(paymentId), txid ? String(txid) : null, status, now, now + durationMs]
  );

  const upd = await pool.query(
    `UPDATE users
     SET plan_tier = $2,
         plan_expires_at = GREATEST(plan_expires_at, $3) + $4
     WHERE uid = $1
     RETURNING *`,
    [uid, plan.id, now, durationMs]
  );
  return upd.rows[0] || null;
}

app.use(express.json({ limit: "256kb" }));
app.use(express.static(PUBLIC_DIR));
app.get("/privacy", (req, res) => res.sendFile(path.join(PUBLIC_DIR, "privacy.html")));
app.get("/terms", (req, res) => res.sendFile(path.join(PUBLIC_DIR, "terms.html")));

// Block mutations from outside Pi Browser (read-only outside)
app.use((req, res, next) => {
  if (!req.path.startsWith("/api/")) return next();
  if (req.method === "GET" || req.method === "HEAD") return next();
  if (req.path === "/api/feedback" || req.path === "/api/auth/logout") return next();
  if (!isPiBrowserRequest(req)) {
    return res.status(403).json({
      ok: false,
      code: "PI_BROWSER_REQUIRED",
      error: "Outside browser is read-only. Open in Pi Browser to sign in.",
      piAppUrl: PI_APP_URL
    });
  }
  next();
});

app.use(async (req, res, next) => {
  if (req.path.startsWith("/api/")) {
    try {
      await initDb();
    } catch (err) {
      return res.status(500).json({ ok: false, error: err.message });
    }
  }
  next();
});

app.get("/api/config", (req, res) => {
  res.json({
    ok: true,
    piOnly: true,
    demoMode: DEMO_MODE,
    piAppUrl: PI_APP_URL,
    talkchattUrl: TALKCHATT_URL,
    hasPiApiKey: Boolean(PI_API_KEY),
    plans: SUBSCRIPTION_PLANS
  });
});

// Pi-only sign-in: strict UID binding + username reservation
app.post("/api/auth/login", async (req, res) => {
  try {
    const me = await verifyPiToken(req.body?.accessToken);
    const uid = String(me?.uid || "").trim();
    const username = String(me?.username || "").trim().replace(/^@/, "");
    if (!uid || !username) {
      return res.status(400).json({ ok: false, error: "Invalid Pi profile data." });
    }

    const founder = isFounder({ uid, username });
    const now = Date.now();

    const nameOwner = await pool.query(
      `SELECT uid FROM users WHERE LOWER(username) = LOWER($1) LIMIT 1`,
      [username]
    );
    if (nameOwner.rows.length && nameOwner.rows[0].uid !== uid) {
      return res.status(409).json({
        ok: false,
        error: "This @username is reserved by another Pi account."
      });
    }

    const existingByUid = await pool.query(`SELECT * FROM users WHERE uid = $1 LIMIT 1`, [uid]);
    let row;
    if (!existingByUid.rows.length) {
      const ins = await pool.query(
        `INSERT INTO users (uid, username, is_founder, trust_score, created_at)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [uid, username, founder, founder ? 100 : 50, now]
      );
      row = ins.rows[0];
    } else {
      const upd = await pool.query(
        `UPDATE users
         SET username = $2,
             is_founder = $3,
             trust_score = CASE WHEN $3 THEN 100 ELSE trust_score END
         WHERE uid = $1
         RETURNING *`,
        [uid, username, founder]
      );
      row = upd.rows[0];
    }

    const counts = await getUserCounts(row.uid);
    return res.json({ ok: true, user: { ...decorateUser(row), ...counts } });
  } catch (err) {
    if (err?.code === "23505") {
      return res.status(409).json({ ok: false, error: "Username is already taken." });
    }
    return res.status(401).json({ ok: false, error: err.message });
  }
});

app.post("/api/auth/logout", (req, res) => {
  res.json({ ok: true });
});

// DEMO ONLY: bypass Pi wallet payment so algorithms can be tested freely
app.post("/api/subscriptions/demo-activate", async (req, res) => {
  try {
    if (!DEMO_MODE) {
      return res.status(403).json({
        ok: false,
        error: "Demo bypass is disabled in production. Complete Pi payment to subscribe."
      });
    }
    const { uid, planTier } = req.body || {};
    const plan = SUBSCRIPTION_PLANS[planTier];
    if (!uid || !plan) {
      return res.status(400).json({ ok: false, error: "Invalid user or plan." });
    }
    const check = await pool.query(`SELECT uid FROM users WHERE uid = $1`, [uid]);
    if (!check.rows.length) {
      return res.status(401).json({ ok: false, code: "USER_NOT_FOUND", error: "Session expired. Please sign in again." });
    }

    const paymentId = `demo_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const updatedUser = await activateMonthlySubscription(uid, plan, paymentId, "DEMO_BYPASS", "demo_active");
    const counts = await getUserCounts(uid);
    return res.json({ ok: true, demo: true, user: { ...decorateUser(updatedUser), ...counts } });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

// LAUNCH: Step 1 — Approve Pi Payment on server (records pending row, does NOT grant benefits yet)
app.post("/api/subscriptions/approve", async (req, res) => {
  try {
    const { uid, planTier, paymentId } = req.body || {};
    const plan = SUBSCRIPTION_PLANS[planTier];
    if (!uid || !plan || !paymentId) {
      return res.status(400).json({ ok: false, error: "Missing payment approval fields." });
    }

    await callPiServerApi(`/payments/${encodeURIComponent(paymentId)}/approve`, "POST");

    const now = Date.now();
    const id = `sub_${now}_${Math.random().toString(36).slice(2, 7)}`;
    await pool.query(
      `INSERT INTO subscriptions (id, uid, plan_tier, amount_pi, payment_id, status, created_at, expires_at)
       VALUES ($1, $2, $3, $4, $5, 'approved', $6, $7)
       ON CONFLICT (payment_id) DO NOTHING`,
      [id, uid, plan.id, plan.amountPi, String(paymentId), now, now]
    );

    return res.json({ ok: true });
  } catch (err) {
    return res.status(err.code === "PI_API_KEY_MISSING" ? 503 : 500).json({
      ok: false,
      code: err.code || "APPROVE_FAILED",
      error: err.message
    });
  }
});

// LAUNCH: Step 2 — Complete Pi Payment on server & ONLY NOW activate monthly subscription
app.post("/api/subscriptions/complete", async (req, res) => {
  try {
    const { uid, planTier, paymentId, txid } = req.body || {};
    const plan = SUBSCRIPTION_PLANS[planTier];
    if (!uid || !plan || !paymentId || !txid) {
      return res.status(400).json({ ok: false, error: "Missing payment completion fields." });
    }

    const piResult = await callPiServerApi(
      `/payments/${encodeURIComponent(paymentId)}/complete`,
      "POST",
      { txid: String(txid) }
    );

    const paidAmount = Number(piResult?.amount || 0);
    if (paidAmount < plan.amountPi) {
      return res.status(400).json({ ok: false, error: "Paid amount does not match selected plan." });
    }

    const updatedUser = await activateMonthlySubscription(uid, plan, paymentId, txid, "active");
    if (!updatedUser) {
      return res.status(404).json({ ok: false, error: "User not found." });
    }
    const counts = await getUserCounts(uid);
    return res.json({ ok: true, user: { ...decorateUser(updatedUser), ...counts } });
  } catch (err) {
    return res.status(err.code === "PI_API_KEY_MISSING" ? 503 : 500).json({
      ok: false,
      code: err.code || "COMPLETE_FAILED",
      error: err.message
    });
  }
});

app.patch("/api/profile", async (req, res) => {
  try {
    const { uid, displayName, country, avatarId, avatarBg, bio, walletAddress } = req.body || {};
    const existingRes = await pool.query(`SELECT * FROM users WHERE uid = $1`, [uid]);
    if (!existingRes.rows.length) {
      return res.status(401).json({ ok: false, code: "USER_NOT_FOUND", error: "Session expired. Please sign in again." });
    }
    const existing = existingRes.rows[0];

    const cleanDisplayName = String(displayName || "").trim().slice(0, 30);
    if (!isFounder(existing) && BLOCKED_DISPLAY_NAMES.some((w) => cleanDisplayName.toLowerCase().includes(w))) {
      return res.status(400).json({ ok: false, error: "Display name contains a reserved word." });
    }
    const cleanWallet = String(walletAddress || "").trim();
    if (cleanWallet && !isValidPiWallet(cleanWallet)) {
      return res.status(400).json({ ok: false, error: "Invalid Pi public wallet address." });
    }

    const walletChanged = Boolean(cleanWallet && cleanWallet !== existing.wallet_address);
    const result = await pool.query(
      `UPDATE users
       SET display_name = $1, country = $2, avatar_id = $3, avatar_bg = $4, bio = $5,
           wallet_address = NULLIF($6, ''),
           wallet_updated_at = CASE WHEN $7 THEN $8 ELSE wallet_updated_at END
       WHERE uid = $9 RETURNING *`,
      [
        cleanDisplayName,
        String(country || "").trim().slice(0, 60),
        ALLOWED_AVATARS.has(avatarId) ? avatarId : "av_initials",
        ALLOWED_BG.has(avatarBg) ? avatarBg : "bg_purple",
        String(bio || "").trim().slice(0, 200),
        cleanWallet,
        walletChanged,
        Date.now(),
        uid
      ]
    );
    const counts = await getUserCounts(uid);
    return res.json({ ok: true, user: { ...decorateUser(result.rows[0]), ...counts } });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

app.get("/api/users/:username", async (req, res) => {
  try {
    const clean = String(req.params.username || "").replace(/^@/, "").trim();
    const viewerUid = String(req.query.viewerUid || "");
    const uRes = await pool.query(`SELECT * FROM users WHERE LOWER(username) = LOWER($1)`, [clean]);
    if (!uRes.rows.length) return res.status(404).json({ ok: false, error: "User not found." });
    const target = uRes.rows[0];
    const counts = await getUserCounts(target.uid);
    let isFollowing = false;
    if (viewerUid && viewerUid !== target.uid) {
      const fRes = await pool.query(`SELECT 1 FROM follows WHERE follower_uid = $1 AND following_uid = $2`, [viewerUid, target.uid]);
      isFollowing = fRes.rows.length > 0;
    }
    const pRes = await pool.query(
      `SELECT p.*, u.username, u.display_name, u.country, u.avatar_id, u.avatar_bg,
              u.plan_tier, u.plan_expires_at, u.trust_score, u.is_founder, u.wallet_address, u.pinned_post_id,
              (p.id = u.pinned_post_id) AS is_pinned,
              (SELECT COUNT(*)::int FROM posts c WHERE c.parent_id = COALESCE(p.repost_of, p.id)) AS comment_count,
              (SELECT COUNT(*)::int FROM posts r WHERE r.repost_of = COALESCE(p.repost_of, p.id)) AS repost_count,
              (SELECT COUNT(*)::int FROM posts q WHERE q.quote_of = COALESCE(p.repost_of, p.id)) AS quote_count,
              (SELECT COUNT(*)::int FROM bookmarks bm WHERE bm.post_id = COALESCE(p.repost_of, p.id)) AS bookmarks_count
       FROM posts p JOIN users u ON u.uid = p.author_uid
       WHERE p.author_uid = $1 AND p.parent_id IS NULL
       ORDER BY (p.id = u.pinned_post_id) DESC, p.created_at DESC LIMIT 100`,
      [target.uid]
    );
    return res.json({
      ok: true,
      user: { ...decorateUser(target), ...counts, is_following: isFollowing },
      posts: pRes.rows.map(decorateUser)
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/api/follows/toggle", async (req, res) => {
  try {
    const { followerUid, targetUid } = req.body || {};
    if (!followerUid || !targetUid || followerUid === targetUid) {
      return res.status(400).json({ ok: false, error: "Invalid follow request." });
    }
    const exists = await pool.query(
      `SELECT 1 FROM follows WHERE follower_uid = $1 AND following_uid = $2`,
      [followerUid, targetUid]
    );
    let following;
    if (exists.rows.length) {
      await pool.query(`DELETE FROM follows WHERE follower_uid = $1 AND following_uid = $2`, [followerUid, targetUid]);
      following = false;
    } else {
      await pool.query(
        `INSERT INTO follows (follower_uid, following_uid, created_at) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
        [followerUid, targetUid, Date.now()]
      );
      following = true;
    }
    const counts = await getUserCounts(targetUid);
    return res.json({ ok: true, following, followersCount: counts.followers_count });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

app.get("/api/bootstrap", async (req, res) => {
  try {
    const uid = String(req.query.uid || "");
    const postsRes = await pool.query(
      `SELECT p.*, u.username, u.display_name, u.country, u.avatar_id, u.avatar_bg,
              u.plan_tier, u.plan_expires_at, u.trust_score, u.is_founder, u.wallet_address, u.pinned_post_id,
              (p.id = u.pinned_post_id) AS is_pinned,
              (SELECT COUNT(*)::int FROM posts c WHERE c.parent_id = COALESCE(p.repost_of, p.id)) AS comment_count,
              (SELECT COUNT(*)::int FROM posts r WHERE r.repost_of = COALESCE(p.repost_of, p.id)) AS repost_count,
              (SELECT COUNT(*)::int FROM posts q WHERE q.quote_of = COALESCE(p.repost_of, p.id)) AS quote_count,
              (SELECT COUNT(*)::int FROM bookmarks bm WHERE bm.post_id = COALESCE(p.repost_of, p.id)) AS bookmarks_count
       FROM posts p JOIN users u ON u.uid = p.author_uid
       WHERE p.parent_id IS NULL
       ORDER BY p.created_at DESC LIMIT 150`
    );

    const predsRes = await pool.query(
      `SELECT pr.*, u.username, u.display_name, u.avatar_id, u.avatar_bg, u.trust_score, u.is_founder
       FROM predictions pr JOIN users u ON u.uid = pr.author_uid
       ORDER BY pr.created_at DESC LIMIT 100`
    );

    let bookmarks = [];
    let blockedUids = [];
    let followingUids = [];
    let dms = [];
    let userCounts = null;
    let userMissing = false;

    if (uid) {
      const uRes = await pool.query(`SELECT * FROM users WHERE uid = $1`, [uid]);
      if (uRes.rows.length) {
        userCounts = { ...decorateUser(uRes.rows[0]), ...(await getUserCounts(uid)) };
        const bmRes = await pool.query(`SELECT post_id FROM bookmarks WHERE uid = $1`, [uid]);
        bookmarks = bmRes.rows.map((r) => r.post_id);
        const blRes = await pool.query(`SELECT blocked_uid FROM user_blocks WHERE blocker_uid = $1`, [uid]);
        blockedUids = blRes.rows.map((r) => r.blocked_uid);
        const flRes = await pool.query(`SELECT following_uid FROM follows WHERE follower_uid = $1`, [uid]);
        followingUids = flRes.rows.map((r) => r.following_uid);
        const dmRes = await pool.query(
          `SELECT d.*, su.username AS sender_username, ru.username AS recipient_username
           FROM dms d
           JOIN users su ON su.uid = d.sender_uid
           JOIN users ru ON ru.uid = d.recipient_uid
           WHERE d.sender_uid = $1 OR d.recipient_uid = $1
           ORDER BY d.created_at DESC LIMIT 200`,
          [uid]
        );
        dms = dmRes.rows;
      } else {
        userMissing = true;
      }
    }

    return res.json({
      ok: true,
      posts: postsRes.rows.map(decorateUser),
      predictions: predsRes.rows.map(decorateUser),
      bookmarks,
      blockedUids,
      followingUids,
      dms,
      user: userCounts,
      userMissing
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/api/posts", async (req, res) => {
  try {
    const { authorUid, body, linkUrl, parentId, repostOf, quoteOf } = req.body || {};
    const uRes = await pool.query(`SELECT * FROM users WHERE uid = $1`, [authorUid]);
    if (!uRes.rows.length) {
      return res.status(401).json({ ok: false, code: "USER_NOT_FOUND", error: "Session expired. Please sign in again." });
    }
    const author = uRes.rows[0];

    const limit = getDailyPostLimit(author);
    const dayStart = Date.now() - 86400 * 1000;
    const cntRes = await pool.query(
      `SELECT COUNT(*)::int AS c FROM posts WHERE author_uid = $1 AND parent_id IS NULL AND created_at >= $2`,
      [authorUid, dayStart]
    );
    if (!parentId && !repostOf && cntRes.rows[0].c >= limit) {
      return res.status(403).json({
        ok: false,
        error: limit === 0
          ? "Active monthly Pi subscription (0.5 or 1 Pi/mo) is required to post."
          : `Daily post limit (${limit}) reached.`
      });
    }

    const linkCheck = sanitizeLink(linkUrl);
    if (!linkCheck.valid) {
      return res.status(400).json({ ok: false, error: "Only https://*.pinet.com or pi:// links are allowed." });
    }

    const cleanBody = String(body || "").trim().slice(0, 600);
    if (!cleanBody && !repostOf) {
      return res.status(400).json({ ok: false, error: "Post body cannot be empty." });
    }

    const id = `p_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const now = Date.now();
    await pool.query(
      `INSERT INTO posts (id, author_uid, parent_id, repost_of, quote_of, body, link_url, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [id, authorUid, parentId || null, repostOf || null, quoteOf || null, cleanBody, linkCheck.url, now]
    );
    return res.json({ ok: true, id });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

app.patch("/api/posts/:id", async (req, res) => {
  try {
    const { uid, body } = req.body || {};
    const pRes = await pool.query(`SELECT * FROM posts WHERE id = $1`, [req.params.id]);
    if (!pRes.rows.length) return res.status(404).json({ ok: false, error: "Post not found." });
    const post = pRes.rows[0];
    if (post.author_uid !== uid) return res.status(403).json({ ok: false, error: "Not your post." });
    if (!canModifyPost(post.created_at)) return res.status(403).json({ ok: false, error: "Edit window (1 hour) expired." });
    const clean = String(body || "").trim().slice(0, 600);
    if (!clean) return res.status(400).json({ ok: false, error: "Empty post." });
    await pool.query(`UPDATE posts SET body = $1, updated_at = $2 WHERE id = $3`, [clean, Date.now(), post.id]);
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

app.delete("/api/posts/:id", async (req, res) => {
  try {
    const uid = String(req.query.uid || req.body?.uid || "");
    const pRes = await pool.query(`SELECT * FROM posts WHERE id = $1`, [req.params.id]);
    if (!pRes.rows.length) return res.status(404).json({ ok: false, error: "Post not found." });
    const post = pRes.rows[0];
    if (post.author_uid !== uid) return res.status(403).json({ ok: false, error: "Not your post." });
    if (!canModifyPost(post.created_at)) return res.status(403).json({ ok: false, error: "Delete window (1 hour) expired." });
    await pool.query(`DELETE FROM posts WHERE id = $1`, [post.id]);
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/api/posts/:id/pin", async (req, res) => {
  try {
    const { uid } = req.body || {};
    const pRes = await pool.query(`SELECT * FROM posts WHERE id = $1`, [req.params.id]);
    if (!pRes.rows.length) return res.status(404).json({ ok: false, error: "Post not found." });
    if (pRes.rows[0].author_uid !== uid) return res.status(403).json({ ok: false, error: "Not your post." });
    const uRes = await pool.query(`SELECT pinned_post_id FROM users WHERE uid = $1`, [uid]);
    const nextPin = uRes.rows[0]?.pinned_post_id === req.params.id ? null : req.params.id;
    await pool.query(`UPDATE users SET pinned_post_id = $1 WHERE uid = $2`, [nextPin, uid]);
    return res.json({ ok: true, pinnedPostId: nextPin });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/api/posts/:id/react", async (req, res) => {
  try {
    const { uid, kind } = req.body || {};
    if (!["upvote", "fire", "dislike", "flag"].includes(kind)) {
      return res.status(400).json({ ok: false, error: "Invalid reaction." });
    }
    const pRes = await pool.query(`SELECT * FROM posts WHERE id = $1`, [req.params.id]);
    if (!pRes.rows.length) return res.status(404).json({ ok: false, error: "Post not found." });
    const post = pRes.rows[0];

    const ex = await pool.query(
      `SELECT 1 FROM post_reactions WHERE post_id = $1 AND uid = $2 AND kind = $3`,
      [post.id, uid, kind]
    );
    const colMap = { upvote: "upvotes", fire: "fires", dislike: "dislikes", flag: "flags" };
    const col = colMap[kind];
    if (ex.rows.length) {
      await pool.query(`DELETE FROM post_reactions WHERE post_id = $1 AND uid = $2 AND kind = $3`, [post.id, uid, kind]);
      await pool.query(`UPDATE posts SET ${col} = GREATEST(0, ${col} - 1) WHERE id = $1`, [post.id]);
    } else {
      await pool.query(
        `INSERT INTO post_reactions (post_id, uid, kind, created_at) VALUES ($1, $2, $3, $4)`,
        [post.id, uid, kind, Date.now()]
      );
      await pool.query(`UPDATE posts SET ${col} = ${col} + 1 WHERE id = $1`, [post.id]);
      if (kind === "flag" && post.author_uid !== uid) {
        await adjustTrust(post.author_uid, -2, "post_flagged");
      }
    }
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/api/posts/:id/bookmark", async (req, res) => {
  try {
    const { uid } = req.body || {};
    const ex = await pool.query(`SELECT 1 FROM bookmarks WHERE uid = $1 AND post_id = $2`, [uid, req.params.id]);
    if (ex.rows.length) {
      await pool.query(`DELETE FROM bookmarks WHERE uid = $1 AND post_id = $2`, [uid, req.params.id]);
      return res.json({ ok: true, bookmarked: false });
    }
    await pool.query(`INSERT INTO bookmarks (uid, post_id, created_at) VALUES ($1, $2, $3)`, [uid, req.params.id, Date.now()]);
    return res.json({ ok: true, bookmarked: true });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

app.get("/api/posts/:id/comments", async (req, res) => {
  try {
    const r = await pool.query(
      `SELECT p.*, u.username, u.display_name, u.avatar_id, u.avatar_bg, u.trust_score, u.is_founder
       FROM posts p JOIN users u ON u.uid = p.author_uid
       WHERE p.parent_id = $1 ORDER BY p.created_at ASC LIMIT 100`,
      [req.params.id]
    );
    return res.json({ ok: true, comments: r.rows.map(decorateUser) });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/api/predictions", async (req, res) => {
  try {
    const { authorUid, question, options, closesAt, sourceUrl } = req.body || {};
    const cleanQ = String(question || "").trim().slice(0, 240);
    const cleanOpts = Array.isArray(options) ? options.map((o) => String(o).trim()).filter(Boolean).slice(0, 4) : [];
    if (!cleanQ || cleanOpts.length < 2) {
      return res.status(400).json({ ok: false, error: "Question and at least 2 options required." });
    }
    const id = `pr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    await pool.query(
      `INSERT INTO predictions (id, author_uid, question, options, closes_at, source_url, created_at)
       VALUES ($1, $2, $3, $4::jsonb, $5, $6, $7)`,
      [id, authorUid, cleanQ, JSON.stringify(cleanOpts), Number(closesAt || Date.now() + 86400000), String(sourceUrl || "").slice(0, 300), Date.now()]
    );
    return res.json({ ok: true, id });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/api/predictions/:id/vote", async (req, res) => {
  try {
    const { uid, optionIndex } = req.body || {};
    await pool.query(
      `INSERT INTO prediction_votes (prediction_id, uid, option_index, created_at)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (prediction_id, uid) DO UPDATE SET option_index = EXCLUDED.option_index`,
      [req.params.id, uid, Number(optionIndex), Date.now()]
    );
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/api/predictions/:id/resolve", async (req, res) => {
  try {
    const { uid, winningOption, resolutionNote } = req.body || {};
    const prRes = await pool.query(`SELECT * FROM predictions WHERE id = $1`, [req.params.id]);
    if (!prRes.rows.length) return res.status(404).json({ ok: false, error: "Prediction not found." });
    const pr = prRes.rows[0];
    if (pr.author_uid !== uid) return res.status(403).json({ ok: false, error: "Only the author can resolve." });
    const winIdx = Number(winningOption);
    await pool.query(
      `UPDATE predictions SET status = 'resolved', winning_option = $1, resolution_note = $2 WHERE id = $3`,
      [winIdx, String(resolutionNote || "").slice(0, 300), pr.id]
    );
    const votes = await pool.query(`SELECT uid, option_index FROM prediction_votes WHERE prediction_id = $1`, [pr.id]);
    for (const v of votes.rows) {
      const correct = v.option_index === winIdx;
      await pool.query(
        `UPDATE users SET forecast_total = forecast_total + 1, forecast_correct = forecast_correct + $1 WHERE uid = $2`,
        [correct ? 1 : 0, v.uid]
      );
      await adjustTrust(v.uid, correct ? 2 : -1, correct ? "forecast_correct" : "forecast_wrong");
    }
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/api/dms", async (req, res) => {
  try {
    const { senderUid, recipientUsername, body } = req.body || {};
    const cleanBody = String(body || "").trim().slice(0, 600);
    if (!cleanBody) return res.status(400).json({ ok: false, error: "Empty message." });
    const recRes = await pool.query(
      `SELECT uid FROM users WHERE LOWER(username) = LOWER($1)`,
      [String(recipientUsername || "").replace(/^@/, "").trim()]
    );
    if (!recRes.rows.length) return res.status(404).json({ ok: false, error: "Recipient not found." });
    const recipientUid = recRes.rows[0].uid;

    const blk = await pool.query(
      `SELECT 1 FROM user_blocks WHERE (blocker_uid = $1 AND blocked_uid = $2) OR (blocker_uid = $2 AND blocked_uid = $1)`,
      [senderUid, recipientUid]
    );
    if (blk.rows.length) return res.status(403).json({ ok: false, error: "Messaging blocked." });

    const prior = await pool.query(
      `SELECT 1 FROM dms WHERE (sender_uid = $1 AND recipient_uid = $2 AND status = 'accepted')
       OR (sender_uid = $2 AND recipient_uid = $1 AND status = 'accepted')`,
      [senderUid, recipientUid]
    );
    const id = `dm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const status = prior.rows.length ? "accepted" : "request";
    await pool.query(
      `INSERT INTO dms (id, sender_uid, recipient_uid, body, status, created_at) VALUES ($1, $2, $3, $4, $5, $6)`,
      [id, senderUid, recipientUid, cleanBody, status, Date.now()]
    );
    return res.json({ ok: true, id, status });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/api/dms/:id/decision", async (req, res) => {
  try {
    const { uid, decision } = req.body || {};
    const dmRes = await pool.query(`SELECT * FROM dms WHERE id = $1`, [req.params.id]);
    if (!dmRes.rows.length) return res.status(404).json({ ok: false, error: "Request not found." });
    const dm = dmRes.rows[0];
    if (dm.recipient_uid !== uid) return res.status(403).json({ ok: false, error: "Not authorized." });
    if (decision === "accept") {
      await pool.query(`UPDATE dms SET status = 'accepted' WHERE id = $1`, [dm.id]);
      return res.json({ ok: true, status: "accepted" });
    }
    await pool.query(`DELETE FROM dms WHERE id = $1`, [dm.id]);
    if (decision === "block") {
      await pool.query(
        `INSERT INTO user_blocks (blocker_uid, blocked_uid, reason, created_at) VALUES ($1, $2, 'dm_request', $3) ON CONFLICT DO NOTHING`,
        [uid, dm.sender_uid, Date.now()]
      );
      await adjustTrust(dm.sender_uid, -5, "dm_blocked");
    }
    return res.json({ ok: true, status: decision });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/api/blocks", async (req, res) => {
  try {
    const { blockerUid, blockedUsername, reason } = req.body || {};
    const tRes = await pool.query(
      `SELECT uid FROM users WHERE LOWER(username) = LOWER($1)`,
      [String(blockedUsername || "").replace(/^@/, "").trim()]
    );
    if (!tRes.rows.length) return res.status(404).json({ ok: false, error: "User not found." });
    await pool.query(
      `INSERT INTO user_blocks (blocker_uid, blocked_uid, reason, created_at) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING`,
      [blockerUid, tRes.rows[0].uid, String(reason || "").slice(0, 200), Date.now()]
    );
    await adjustTrust(tRes.rows[0].uid, -5, "user_blocked");
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/api/feedback", async (req, res) => {
  const clean = String(req.body?.message || "").trim().slice(0, 500);
  if (!clean) return res.status(400).json({ ok: false, error: "Empty feedback" });
  const id = `fb_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  await pool.query(`INSERT INTO feedback (id, uid, message, created_at) VALUES ($1, $2, $3, $4)`, [id, req.body?.uid || null, clean, Date.now()]);
  res.json({ ok: true });
});

app.post("/api/admin/reset-demo", async (req, res) => {
  if (!DEMO_MODE) return res.status(403).json({ ok: false, error: "Disabled in production." });
  const uid = String(req.body?.uid || "");
  const userRes = await pool.query(`SELECT uid, username FROM users WHERE uid = $1`, [uid]);
  const caller = userRes.rows[0] || { uid, username: "" };
  if (!isFounder(caller)) return res.status(403).json({ ok: false, error: "Founder only." });
  await pool.query(`TRUNCATE TABLE subscriptions, bookmarks, post_reactions, follows, dms, prediction_votes, predictions, posts, trust_events, user_blocks, users CASCADE`);
  res.json({ ok: true, message: "Demo tables wiped. Feedback preserved." });
});

if (require.main === module) {
  initDb()
    .then(() => app.listen(PORT, () => console.log(`Talkexpress running on http://localhost:${PORT}`)))
    .catch((err) => { console.error(err); process.exit(1); });
}

module.exports = app;
