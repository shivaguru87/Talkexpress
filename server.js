require("dotenv").config();
const express = require("express");
const path = require("path");
const { Pool } = require("pg");

const app = express();
const PORT = Number(process.env.PORT || 3000);
const PUBLIC_DIR = path.join(__dirname, "public");

const PI_API_KEY = (process.env.PI_API_KEY || process.env.PI_NETWORK_API_KEY || "").trim();
const DEMO_MODE = String(process.env.DEMO_MODE || "true").toLowerCase() === "true";
const TALKCHATT_URL = (process.env.TALKCHATT_URL || "https://talkchatt3334.pinet.com").replace(/\/+$/, "");
const EDIT_DELETE_WINDOW_MS = 60 * 60 * 1000;

const SUBSCRIPTION_PLANS = {
  standard: { id: "standard", label: "Standard", pricePi: 0.5, durationDays: 30, dailyPosts: 5 },
  creator: { id: "creator", label: "Creator", pricePi: 1, durationDays: 30, dailyPosts: 25 }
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

function decorateUser(row) {
  if (!row) return row;
  const founder = isFounder(row);
  const unlimited = isUnlimitedUser(row);
  const activePass = Number(row.plan_expires_at || 0) > Date.now();
  return {
    ...row,
    is_founder: founder,
    is_unlimited: unlimited,
    plan_active: founder || unlimited || activePass,
    trust_score: founder ? 100 : row.trust_score
  };
}

function decoratePostRow(r) {
  const founder = isFounder(r);
  const unlimited = isUnlimitedUser(r);
  return {
    ...r,
    is_founder: founder,
    is_unlimited: unlimited,
    trust_score: founder ? 100 : r.trust_score
  };
}

function sanitizeLink(raw) {
  const s = String(raw || "").trim().slice(0, 500);
  if (!s) return { url: null, valid: true };

  if (!/^(https:\/\/|pi:\/\/)/i.test(s)) return { url: null, valid: false };
  if (/[\s\\]/.test(s)) return { url: null, valid: false };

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
  const normalized = scheme + parsed.host + parsed.pathname + parsed.search + parsed.hash;
  return { url: normalized.slice(0, 500), valid: true };
}

function isValidPiWallet(addr) {
  return /^G[A-Z2-7]{55}$/.test(String(addr || "").trim());
}

function getDailyPostLimit(user) {
  if (hasUnlimitedAccess(user)) return 999999;
  if (Number(user.trust_score) < 40) return 0;
  const activePass = Number(user.plan_expires_at || 0) > Date.now();
  if (!activePass && !DEMO_MODE) return 0;
  if (user.plan_tier === "creator") return 25;
  if (user.plan_tier === "standard") return 5;
  return DEMO_MODE ? 5 : 0;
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

    ALTER TABLE users ADD COLUMN IF NOT EXISTS display_name TEXT NOT NULL DEFAULT '';
    ALTER TABLE users ADD COLUMN IF NOT EXISTS country TEXT NOT NULL DEFAULT '';
    ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_id TEXT NOT NULL DEFAULT 'av_initials';
    ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_bg TEXT NOT NULL DEFAULT 'bg_purple';
    ALTER TABLE users ADD COLUMN IF NOT EXISTS pinned_post_id TEXT;

    CREATE TABLE IF NOT EXISTS subscriptions (
      id TEXT PRIMARY KEY,
      uid TEXT NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
      tier TEXT NOT NULL,
      amount_pi NUMERIC(10, 4) NOT NULL,
      payment_id TEXT,
      txid TEXT,
      status TEXT NOT NULL DEFAULT 'active',
      starts_at BIGINT NOT NULL,
      expires_at BIGINT NOT NULL,
      created_at BIGINT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_subscriptions_uid ON subscriptions (uid, created_at DESC);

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
    ALTER TABLE posts ADD COLUMN IF NOT EXISTS fires INT NOT NULL DEFAULT 0;
    ALTER TABLE posts ADD COLUMN IF NOT EXISTS dislikes INT NOT NULL DEFAULT 0;
    ALTER TABLE posts ADD COLUMN IF NOT EXISTS flags INT NOT NULL DEFAULT 0;
    ALTER TABLE posts ADD COLUMN IF NOT EXISTS views INT NOT NULL DEFAULT 0;
    ALTER TABLE posts ADD COLUMN IF NOT EXISTS repost_of TEXT;
    ALTER TABLE posts ADD COLUMN IF NOT EXISTS quote_of TEXT;
    ALTER TABLE posts ADD COLUMN IF NOT EXISTS updated_at BIGINT;
    CREATE INDEX IF NOT EXISTS idx_posts_created_at ON posts (created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_posts_parent_id ON posts (parent_id);
    CREATE INDEX IF NOT EXISTS idx_posts_repost_of ON posts (repost_of);
    CREATE INDEX IF NOT EXISTS idx_posts_quote_of ON posts (quote_of);

    CREATE TABLE IF NOT EXISTS post_reactions (
      post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
      uid TEXT NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
      kind TEXT NOT NULL,
      created_at BIGINT NOT NULL,
      PRIMARY KEY (post_id, uid, kind)
    );
    CREATE INDEX IF NOT EXISTS idx_post_reactions_post ON post_reactions (post_id);

    CREATE TABLE IF NOT EXISTS bookmarks (
      uid TEXT NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
      post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
      created_at BIGINT NOT NULL,
      PRIMARY KEY (uid, post_id)
    );
    CREATE INDEX IF NOT EXISTS idx_bookmarks_uid_created ON bookmarks (uid, created_at DESC);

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
    CREATE INDEX IF NOT EXISTS idx_dms_pair ON dms (recipient_uid, status, created_at DESC);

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
  if (DEMO_MODE && String(accessToken || "").startsWith("demo_")) {
    const raw = String(accessToken).replace("demo_", "").trim() || "Pioneer";
    return { uid: `demo_${raw.toLowerCase()}`, username: raw };
  }
  const resp = await fetch("https://api.minepi.com/v2/me", {
    headers: { Authorization: `Bearer ${accessToken}` }
  });
  if (!resp.ok) throw new Error("Invalid Pi access token");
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

async function activateSubscription(uid, tier, paymentId = null, txid = null) {
  const plan = SUBSCRIPTION_PLANS[tier];
  if (!plan) throw new Error("Invalid subscription tier.");
  const now = Date.now();
  const expiresAt = now + plan.durationDays * 86400 * 1000;
  const id = `sub_${now}_${Math.random().toString(36).slice(2, 7)}`;

  const result = await pool.query(
    `UPDATE users SET plan_tier = $1, plan_expires_at = $2 WHERE uid = $3 RETURNING *`,
    [tier, expiresAt, uid]
  );
  if (!result.rows.length) throw new Error("User not found.");

  await pool.query(
    `INSERT INTO subscriptions (id, uid, tier, amount_pi, payment_id, txid, status, starts_at, expires_at, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, 'active', $7, $8, $9)`,
    [id, uid, tier, plan.pricePi, paymentId, txid, now, expiresAt, now]
  );

  const counts = await getUserCounts(uid);
  return { ...decorateUser(result.rows[0]), ...counts };
}

app.use(express.json({ limit: "256kb" }));
app.use(express.static(PUBLIC_DIR));

app.use(async (req, res, next) => {
  if (req.path.startsWith("/api/")) {
    if (!pool) return res.status(503).json({ ok: false, error: "Database not configured." });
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
    demoMode: DEMO_MODE,
    talkchattUrl: TALKCHATT_URL,
    hasPiApiKey: Boolean(PI_API_KEY),
    plans: SUBSCRIPTION_PLANS
  });
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const me = await verifyPiToken(req.body?.accessToken);
    const founder = isFounder(me);
    const now = Date.now();
    const result = await pool.query(
      `INSERT INTO users (uid, username, is_founder, trust_score, created_at)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (uid) DO UPDATE
         SET username = EXCLUDED.username,
             is_founder = EXCLUDED.is_founder,
             trust_score = CASE WHEN EXCLUDED.is_founder THEN 100 ELSE users.trust_score END
       RETURNING *`,
      [me.uid, me.username, founder, founder ? 100 : 50, now]
    );
    const counts = await getUserCounts(me.uid);
    return res.json({ ok: true, user: { ...decorateUser(result.rows[0]), ...counts } });
  } catch (err) {
    return res.status(401).json({ ok: false, error: err.message });
  }
});

app.post("/api/payments/approve", async (req, res) => {
  try {
    const { paymentId } = req.body || {};
    if (!paymentId) return res.status(400).json({ ok: false, error: "Missing paymentId." });
    if (PI_API_KEY) {
      const r = await fetch(`https://api.minepi.com/v2/payments/${encodeURIComponent(paymentId)}/approve`, {
        method: "POST",
        headers: { Authorization: `Key ${PI_API_KEY}` }
      });
      if (!r.ok) return res.status(502).json({ ok: false, error: "Pi payment approval failed." });
    }
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/api/payments/complete", async (req, res) => {
  try {
    const { uid, tier, paymentId, txid } = req.body || {};
    if (!uid || !SUBSCRIPTION_PLANS[tier]) {
      return res.status(400).json({ ok: false, error: "Invalid uid or subscription tier." });
    }
    if (PI_API_KEY && paymentId && txid) {
      const r = await fetch(`https://api.minepi.com/v2/payments/${encodeURIComponent(paymentId)}/complete`, {
        method: "POST",
        headers: { Authorization: `Key ${PI_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ txid })
      });
      if (!r.ok) return res.status(502).json({ ok: false, error: "Pi payment completion failed." });
    }
    const user = await activateSubscription(uid, tier, paymentId || null, txid || null);
    return res.json({ ok: true, user });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/api/subscriptions/activate", async (req, res) => {
  try {
    const { uid, tier } = req.body || {};
    if (!uid) return res.status(401).json({ ok: false, error: "Sign in required." });
    if (!SUBSCRIPTION_PLANS[tier]) return res.status(400).json({ ok: false, error: "Invalid tier." });
    if (!DEMO_MODE && !PI_API_KEY) {
      return res.status(403).json({ ok: false, error: "Pi payment verification is not configured." });
    }
    const user = await activateSubscription(uid, tier, DEMO_MODE ? `demo_sub_${Date.now()}` : null, null);
    return res.json({ ok: true, user });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/api/demo/set-tier", async (req, res) => {
  if (!DEMO_MODE) return res.status(403).json({ ok: false, error: "Disabled in production." });
  const { uid, tier } = req.body || {};
  if (!uid) return res.status(401).json({ ok: false, error: "Sign in required." });
  if (!["free", "standard", "creator"].includes(tier)) {
    return res.status(400).json({ ok: false, error: "Invalid tier" });
  }
  if (tier === "free") {
    const result = await pool.query(
      `UPDATE users SET plan_tier = 'free', plan_expires_at = 0 WHERE uid = $1 RETURNING *`,
      [uid]
    );
    if (!result.rows.length) return res.status(404).json({ ok: false, error: "User not found" });
    const counts = await getUserCounts(uid);
    return res.json({ ok: true, user: { ...decorateUser(result.rows[0]), ...counts } });
  }
  const user = await activateSubscription(uid, tier, `demo_switch_${Date.now()}`, null);
  return res.json({ ok: true, user });
});

app.patch("/api/profile", async (req, res) => {
  try {
    const { uid, displayName, country, avatarId, avatarBg, bio, walletAddress } = req.body || {};
    if (!uid) return res.status(401).json({ ok: false, error: "Sign in required." });
    const existingRes = await pool.query(`SELECT * FROM users WHERE uid = $1`, [uid]);
    if (!existingRes.rows.length) return res.status(404).json({ ok: false, error: "User not found" });
    const existing = existingRes.rows[0];

    const cleanDisplayName = String(displayName || "").trim().slice(0, 30);
    if (!isFounder(existing) && BLOCKED_DISPLAY_NAMES.some((w) => cleanDisplayName.toLowerCase().includes(w))) {
      return res.status(400).json({ ok: false, error: "Display name contains a reserved word." });
    }

    const cleanCountry = String(country || "").trim().slice(0, 60);
    const cleanAvatar = ALLOWED_AVATARS.has(avatarId) ? avatarId : "av_initials";
    const cleanBg = ALLOWED_BG.has(avatarBg) ? avatarBg : "bg_purple";
    const cleanBio = String(bio || "").trim().slice(0, 200);
    const cleanWallet = String(walletAddress || "").trim();

    if (cleanWallet && !isValidPiWallet(cleanWallet)) {
      return res.status(400).json({
        ok: false,
        error: "Invalid Pi public wallet address. Must start with G and be 56 characters."
      });
    }

    const walletChanged = Boolean(cleanWallet && cleanWallet !== existing.wallet_address);
    const result = await pool.query(
      `UPDATE users
       SET display_name = $1,
           country = $2,
           avatar_id = $3,
           avatar_bg = $4,
           bio = $5,
           wallet_address = NULLIF($6, ''),
           wallet_updated_at = CASE WHEN $7 THEN $8 ELSE wallet_updated_at END
       WHERE uid = $9 RETURNING *`,
      [cleanDisplayName, cleanCountry, cleanAvatar, cleanBg, cleanBio, cleanWallet, walletChanged, Date.now(), uid]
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
      const fRes = await pool.query(
        `SELECT 1 FROM follows WHERE follower_uid = $1 AND following_uid = $2`,
        [viewerUid, target.uid]
      );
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
       FROM posts p
       JOIN users u ON u.uid = p.author_uid
       WHERE p.author_uid = $1 AND p.parent_id IS NULL
       ORDER BY (p.id = u.pinned_post_id) DESC, p.created_at DESC
       LIMIT 100`,
      [target.uid]
    );

    return res.json({
      ok: true,
      user: { ...decorateUser(target), ...counts, is_following: isFollowing },
      posts: pRes.rows.map(decoratePostRow)
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/api/posts/:id/pin", async (req, res) => {
  try {
    const postId = String(req.params.id || "");
    const uid = String(req.body?.uid || "");
    if (!uid) return res.status(401).json({ ok: false, error: "Sign in to pin posts." });

    const pRes = await pool.query(`SELECT id, author_uid FROM posts WHERE id = $1`, [postId]);
    if (!pRes.rows.length) return res.status(404).json({ ok: false, error: "Post not found." });
    if (pRes.rows[0].author_uid !== uid) {
      return res.status(403).json({ ok: false, error: "You can only pin your own posts." });
    }

    const uRes = await pool.query(`SELECT pinned_post_id FROM users WHERE uid = $1`, [uid]);
    const currentPin = uRes.rows[0]?.pinned_post_id || null;
    const nextPin = currentPin === postId ? null : postId;

    await pool.query(`UPDATE users SET pinned_post_id = $1 WHERE uid = $2`, [nextPin, uid]);
    return res.json({ ok: true, pinnedPostId: nextPin, pinned: Boolean(nextPin) });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

app.delete("/api/users/:uid", async (req, res) => {
  try {
    const targetUid = String(req.params.uid || "");
    const requesterUid = String(req.body?.uid || req.query.uid || "");
    if (!targetUid || targetUid !== requesterUid) {
      return res.status(403).json({ ok: false, error: "You can only delete your own account." });
    }
    const del = await pool.query(`DELETE FROM users WHERE uid = $1 RETURNING uid`, [targetUid]);
    if (!del.rows.length) return res.status(404).json({ ok: false, error: "User not found." });
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/api/users/:targetUid/follow", async (req, res) => {
  try {
    const { followerUid } = req.body || {};
    const { targetUid } = req.params;
    if (!followerUid || followerUid === targetUid) {
      return res.status(400).json({ ok: false, error: "Invalid follow request." });
    }
    const existing = await pool.query(
      `SELECT 1 FROM follows WHERE follower_uid = $1 AND following_uid = $2`,
      [followerUid, targetUid]
    );
    let following = false;
    if (existing.rows.length) {
      await pool.query(`DELETE FROM follows WHERE follower_uid = $1 AND following_uid = $2`, [followerUid, targetUid]);
    } else {
      await pool.query(
        `INSERT INTO follows (follower_uid, following_uid, created_at) VALUES ($1, $2, $3)`,
        [followerUid, targetUid, Date.now()]
      );
      following = true;
    }
    const targetCnt = await pool.query(`SELECT COUNT(*)::int AS cnt FROM follows WHERE following_uid = $1`, [targetUid]);
    const followerCnt = await pool.query(`SELECT COUNT(*)::int AS cnt FROM follows WHERE follower_uid = $1`, [followerUid]);
    return res.json({
      ok: true,
      following,
      followersCount: targetCnt.rows[0].cnt,
      followingCount: followerCnt.rows[0].cnt
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

app.get("/api/search", async (req, res) => {
  try {
    const q = String(req.query.q || "").trim().replace(/^@/, "").slice(0, 120);
    const uid = String(req.query.uid || "");
    if (!q) return res.json({ ok: true, users: [], posts: [] });
    const like = `%${q.toLowerCase()}%`;

    const uRes = await pool.query(
      `SELECT uid, username, display_name, country, avatar_id, avatar_bg, bio, trust_score, is_founder, plan_tier, plan_expires_at, wallet_address,
              (SELECT COUNT(*)::int FROM follows WHERE following_uid = users.uid) AS followers_count
       FROM users
       WHERE LOWER(username) LIKE $1 OR LOWER(display_name) LIKE $1 OR LOWER(bio) LIKE $1
       ORDER BY followers_count DESC, username ASC
       LIMIT 15`,
      [like]
    );

    const params = [like];
    let viewerSelect = `, ARRAY[]::text[] AS my_reactions, FALSE AS my_reposted, FALSE AS my_bookmarked, FALSE AS author_is_following`;
    if (uid) {
      const idx = params.push(uid);
      viewerSelect = `,
        COALESCE(
          (SELECT ARRAY_AGG(pr.kind) FROM post_reactions pr WHERE pr.post_id = COALESCE(p.repost_of, p.id) AND pr.uid = $${idx}),
          ARRAY[]::text[]
        ) AS my_reactions,
        EXISTS(
          SELECT 1 FROM posts rp WHERE rp.repost_of = COALESCE(p.repost_of, p.id) AND rp.author_uid = $${idx}
        ) AS my_reposted,
        EXISTS(
          SELECT 1 FROM bookmarks bm WHERE bm.post_id = COALESCE(p.repost_of, p.id) AND bm.uid = $${idx}
        ) AS my_bookmarked,
        EXISTS(
          SELECT 1 FROM follows f WHERE f.follower_uid = $${idx} AND f.following_uid = p.author_uid
        ) AS author_is_following`;
    }

    const pRes = await pool.query(
      `SELECT p.*, u.username, u.display_name, u.country, u.avatar_id, u.avatar_bg,
              u.plan_tier, u.plan_expires_at, u.trust_score, u.is_founder, u.wallet_address, u.wallet_updated_at, u.pinned_post_id,
              (SELECT COUNT(*)::int FROM posts c WHERE c.parent_id = COALESCE(p.repost_of, p.id)) AS comment_count,
              (SELECT COUNT(*)::int FROM posts r WHERE r.repost_of = COALESCE(p.repost_of, p.id)) AS repost_count,
              (SELECT COUNT(*)::int FROM posts q WHERE q.quote_of = COALESCE(p.repost_of, p.id)) AS quote_count,
              (SELECT COUNT(*)::int FROM bookmarks bm WHERE bm.post_id = COALESCE(p.repost_of, p.id)) AS bookmarks_count,
              op.id AS orig_id, op.body AS orig_body, op.link_url AS orig_link_url, op.created_at AS orig_created_at,
              ou.username AS orig_username, ou.display_name AS orig_display_name, ou.country AS orig_country,
              ou.avatar_id AS orig_avatar_id, ou.avatar_bg AS orig_avatar_bg, ou.trust_score AS orig_trust_score,
              ou.is_founder AS orig_is_founder
              ${viewerSelect}
       FROM posts p
       JOIN users u ON u.uid = p.author_uid
       LEFT JOIN posts op ON op.id = COALESCE(p.repost_of, p.quote_of)
       LEFT JOIN users ou ON ou.uid = op.author_uid
       WHERE p.parent_id IS NULL
         AND (
           LOWER(p.body) LIKE $1
           OR LOWER(COALESCE(p.link_url, '')) LIKE $1
           OR LOWER(u.username) LIKE $1
           OR LOWER(u.display_name) LIKE $1
           OR LOWER(COALESCE(op.body, '')) LIKE $1
         )
       ORDER BY p.created_at DESC
       LIMIT 40`,
      params
    );

    return res.json({
      ok: true,
      users: uRes.rows.map(decorateUser),
      posts: pRes.rows.map(decoratePostRow)
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

app.get("/api/bookmarks/:uid", async (req, res) => {
  try {
    const uid = String(req.params.uid || "");
    const result = await pool.query(
      `SELECT p.*, u.username, u.display_name, u.country, u.avatar_id, u.avatar_bg,
              u.plan_tier, u.plan_expires_at, u.trust_score, u.is_founder, u.wallet_address, u.wallet_updated_at, u.pinned_post_id,
              b.created_at AS bookmarked_at,
              TRUE AS my_bookmarked,
              (SELECT COUNT(*)::int FROM posts c WHERE c.parent_id = COALESCE(p.repost_of, p.id)) AS comment_count,
              (SELECT COUNT(*)::int FROM posts r WHERE r.repost_of = COALESCE(p.repost_of, p.id)) AS repost_count,
              (SELECT COUNT(*)::int FROM posts q WHERE q.quote_of = COALESCE(p.repost_of, p.id)) AS quote_count,
              (SELECT COUNT(*)::int FROM bookmarks bm WHERE bm.post_id = COALESCE(p.repost_of, p.id)) AS bookmarks_count,
              COALESCE(
                (SELECT ARRAY_AGG(pr.kind) FROM post_reactions pr WHERE pr.post_id = COALESCE(p.repost_of, p.id) AND pr.uid = $1),
                ARRAY[]::text[]
              ) AS my_reactions,
              EXISTS(
                SELECT 1 FROM posts rp WHERE rp.repost_of = COALESCE(p.repost_of, p.id) AND rp.author_uid = $1
              ) AS my_reposted,
              EXISTS(
                SELECT 1 FROM follows f WHERE f.follower_uid = $1 AND f.following_uid = p.author_uid
              ) AS author_is_following
       FROM bookmarks b
       JOIN posts p ON p.id = b.post_id
       JOIN users u ON u.uid = p.author_uid
       WHERE b.uid = $1
       ORDER BY b.created_at DESC
       LIMIT 100`,
      [uid]
    );
    return res.json({ ok: true, posts: result.rows.map(decoratePostRow) });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/api/posts/:id/bookmark", async (req, res) => {
  try {
    const { uid } = req.body || {};
    if (!uid) return res.status(401).json({ ok: false, error: "Sign in to bookmark posts." });
    const origRes = await pool.query(`SELECT id, repost_of FROM posts WHERE id = $1`, [req.params.id]);
    if (!origRes.rows.length) return res.status(404).json({ ok: false, error: "Post not found." });
    const targetId = origRes.rows[0].repost_of || origRes.rows[0].id;

    const existing = await pool.query(
      `SELECT 1 FROM bookmarks WHERE uid = $1 AND post_id = $2`,
      [uid, targetId]
    );
    let bookmarked = false;
    if (existing.rows.length) {
      await pool.query(`DELETE FROM bookmarks WHERE uid = $1 AND post_id = $2`, [uid, targetId]);
    } else {
      await pool.query(
        `INSERT INTO bookmarks (uid, post_id, created_at) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
        [uid, targetId, Date.now()]
      );
      bookmarked = true;
    }
    const cnt = await pool.query(`SELECT COUNT(*)::int AS cnt FROM bookmarks WHERE uid = $1`, [uid]);
    const postCnt = await pool.query(`SELECT COUNT(*)::int AS cnt FROM bookmarks WHERE post_id = $1`, [targetId]);
    return res.json({
      ok: true,
      bookmarked,
      postId: targetId,
      bookmarksCount: cnt.rows[0].cnt,
      postBookmarksCount: postCnt.rows[0].cnt
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

app.get("/api/posts/:id", async (req, res) => {
  try {
    const rawId = String(req.params.id || "");
    const uid = String(req.query.uid || "");
    const params = [rawId];
    let viewerSelect = `, ARRAY[]::text[] AS my_reactions, FALSE AS my_reposted, FALSE AS my_bookmarked, FALSE AS author_is_following`;
    if (uid) {
      const idx = params.push(uid);
      viewerSelect = `,
        COALESCE(
          (SELECT ARRAY_AGG(pr.kind) FROM post_reactions pr WHERE pr.post_id = COALESCE(p.repost_of, p.id) AND pr.uid = $${idx}),
          ARRAY[]::text[]
        ) AS my_reactions,
        EXISTS(
          SELECT 1 FROM posts rp WHERE rp.repost_of = COALESCE(p.repost_of, p.id) AND rp.author_uid = $${idx}
        ) AS my_reposted,
        EXISTS(
          SELECT 1 FROM bookmarks bm WHERE bm.post_id = COALESCE(p.repost_of, p.id) AND bm.uid = $${idx}
        ) AS my_bookmarked,
        EXISTS(
          SELECT 1 FROM follows f WHERE f.follower_uid = $${idx} AND f.following_uid = p.author_uid
        ) AS author_is_following`;
    }

    const result = await pool.query(
      `SELECT p.*, u.username, u.display_name, u.country, u.avatar_id, u.avatar_bg,
              u.plan_tier, u.plan_expires_at, u.trust_score, u.is_founder, u.wallet_address, u.wallet_updated_at, u.pinned_post_id,
              (p.id = u.pinned_post_id) AS is_pinned,
              (SELECT COUNT(*)::int FROM posts c WHERE c.parent_id = COALESCE(p.repost_of, p.id)) AS comment_count,
              (SELECT COUNT(*)::int FROM posts r WHERE r.repost_of = COALESCE(p.repost_of, p.id)) AS repost_count,
              (SELECT COUNT(*)::int FROM posts q WHERE q.quote_of = COALESCE(p.repost_of, p.id)) AS quote_count,
              (SELECT COUNT(*)::int FROM bookmarks bm WHERE bm.post_id = COALESCE(p.repost_of, p.id)) AS bookmarks_count,
              op.id AS orig_id, op.body AS orig_body, op.link_url AS orig_link_url, op.created_at AS orig_created_at,
              ou.username AS orig_username, ou.display_name AS orig_display_name, ou.country AS orig_country,
              ou.avatar_id AS orig_avatar_id, ou.avatar_bg AS orig_avatar_bg, ou.trust_score AS orig_trust_score,
              ou.is_founder AS orig_is_founder
              ${viewerSelect}
       FROM posts p
       JOIN users u ON u.uid = p.author_uid
       LEFT JOIN posts op ON op.id = COALESCE(p.repost_of, p.quote_of)
       LEFT JOIN users ou ON ou.uid = op.author_uid
       WHERE p.id = $1 LIMIT 1`,
      params
    );
    if (!result.rows.length) return res.status(404).json({ ok: false, error: "Post not found." });
    return res.json({ ok: true, post: decoratePostRow(result.rows[0]) });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

app.get("/api/posts", async (req, res) => {
  try {
    const feed = String(req.query.feed || "all");
    const uid = String(req.query.uid || "");
    const params = [];
    let where = `WHERE p.parent_id IS NULL`;
    if (feed === "following" && uid) {
      params.push(uid);
      where += ` AND p.author_uid IN (SELECT following_uid FROM follows WHERE follower_uid = $1)`;
    }

    let extraSelect = `, ARRAY[]::text[] AS my_reactions, FALSE AS my_reposted, FALSE AS my_bookmarked, FALSE AS author_is_following`;
    if (uid) {
      const idx = params.push(uid);
      extraSelect = `,
        COALESCE(
          (SELECT ARRAY_AGG(pr.kind) FROM post_reactions pr WHERE pr.post_id = COALESCE(p.repost_of, p.id) AND pr.uid = $${idx}),
          ARRAY[]::text[]
        ) AS my_reactions,
        EXISTS(
          SELECT 1 FROM posts rp WHERE rp.repost_of = COALESCE(p.repost_of, p.id) AND rp.author_uid = $${idx}
        ) AS my_reposted,
        EXISTS(
          SELECT 1 FROM bookmarks bm WHERE bm.post_id = COALESCE(p.repost_of, p.id) AND bm.uid = $${idx}
        ) AS my_bookmarked,
        EXISTS(
          SELECT 1 FROM follows f WHERE f.follower_uid = $${idx} AND f.following_uid = p.author_uid
        ) AS author_is_following`;
    }

    const result = await pool.query(
      `SELECT p.*, u.username, u.display_name, u.country, u.avatar_id, u.avatar_bg,
              u.plan_tier, u.plan_expires_at, u.trust_score, u.is_founder, u.wallet_address, u.wallet_updated_at, u.pinned_post_id,
              (SELECT COUNT(*)::int FROM posts c WHERE c.parent_id = COALESCE(p.repost_of, p.id)) AS comment_count,
              (SELECT COUNT(*)::int FROM posts r WHERE r.repost_of = COALESCE(p.repost_of, p.id)) AS repost_count,
              (SELECT COUNT(*)::int FROM posts q WHERE q.quote_of = COALESCE(p.repost_of, p.id)) AS quote_count,
              (SELECT COUNT(*)::int FROM bookmarks bm WHERE bm.post_id = COALESCE(p.repost_of, p.id)) AS bookmarks_count,
              op.id AS orig_id, op.body AS orig_body, op.link_url AS orig_link_url, op.created_at AS orig_created_at,
              ou.username AS orig_username, ou.display_name AS orig_display_name, ou.country AS orig_country,
              ou.avatar_id AS orig_avatar_id, ou.avatar_bg AS orig_avatar_bg, ou.trust_score AS orig_trust_score,
              ou.is_founder AS orig_is_founder
              ${extraSelect}
       FROM posts p
       JOIN users u ON u.uid = p.author_uid
       LEFT JOIN posts op ON op.id = COALESCE(p.repost_of, p.quote_of)
       LEFT JOIN users ou ON ou.uid = op.author_uid
       ${where}
       ORDER BY p.created_at DESC
       LIMIT 100`,
      params
    );
    return res.json({ ok: true, posts: result.rows.map(decoratePostRow) });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/api/posts", async (req, res) => {
  try {
    const { uid, body, linkUrl, parentId, quoteOf } = req.body || {};
    if (!uid) return res.status(401).json({ ok: false, error: "Sign in to post." });
    const cleanBody = String(body || "").trim().slice(0, 500);
    if (!cleanBody) return res.status(400).json({ ok: false, error: "Post cannot be empty." });

    const userRes = await pool.query(`SELECT * FROM users WHERE uid = $1`, [uid]);
    if (!userRes.rows.length) return res.status(404).json({ ok: false, error: "User not found." });
    const user = decorateUser(userRes.rows[0]);

    const limit = getDailyPostLimit(user);
    if (limit === 0) {
      return res.status(403).json({ ok: false, error: "Active pass (0.5 or 1 Pi/month) and Trust Score >= 40 required to post." });
    }

    if (!hasUnlimitedAccess(user)) {
      const since = Date.now() - 86400 * 1000;
      const countRes = await pool.query(
        `SELECT COUNT(*)::int AS cnt FROM posts WHERE author_uid = $1 AND created_at >= $2`,
        [uid, since]
      );
      if (countRes.rows[0].cnt >= limit) {
        return res.status(429).json({ ok: false, error: `Daily post limit (${limit}) reached.` });
      }
    }

    const id = `post_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const linkCheck = sanitizeLink(linkUrl);
    if (!linkCheck.valid) {
      return res.status(400).json({ ok: false, error: "Only Pi Fireside Forum and .pinet.com links are allowed." });
    }
    await pool.query(
      `INSERT INTO posts (id, author_uid, parent_id, quote_of, body, link_url, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [id, uid, parentId || null, quoteOf || null, cleanBody, linkCheck.url, Date.now()]
    );
    return res.json({ ok: true, id });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

app.patch("/api/posts/:id", async (req, res) => {
  try {
    const postId = req.params.id;
    const { uid, body, linkUrl } = req.body || {};
    const cleanBody = String(body || "").trim().slice(0, 500);
    if (!uid) return res.status(401).json({ ok: false, error: "Sign in to edit posts." });
    if (!cleanBody) return res.status(400).json({ ok: false, error: "Post cannot be empty." });

    const existingRes = await pool.query(`SELECT * FROM posts WHERE id = $1`, [postId]);
    if (!existingRes.rows.length) return res.status(404).json({ ok: false, error: "Post not found." });
    const existing = existingRes.rows[0];

    if (existing.author_uid !== uid) return res.status(403).json({ ok: false, error: "You can only edit your own posts." });
    if (existing.repost_of) return res.status(400).json({ ok: false, error: "Simple reposts cannot be edited." });
    if (!canModifyPost(existing.created_at)) return res.status(403).json({ ok: false, error: "Posts can only be edited within 1 hour of posting." });

    let safeLink = existing.link_url;
    if (linkUrl !== undefined) {
      const linkCheck = sanitizeLink(linkUrl);
      if (!linkCheck.valid) {
        return res.status(400).json({ ok: false, error: "Only Pi Fireside Forum and .pinet.com links are allowed." });
      }
      safeLink = linkCheck.url;
    }
    const updated = await pool.query(
      `UPDATE posts SET body = $1, link_url = $2, updated_at = $3 WHERE id = $4 RETURNING *`,
      [cleanBody, safeLink, Date.now(), postId]
    );
    return res.json({ ok: true, post: updated.rows[0] });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

app.delete("/api/posts/:id", async (req, res) => {
  try {
    const postId = req.params.id;
    const uid = String(req.body?.uid || req.query.uid || "");
    if (!uid) return res.status(401).json({ ok: false, error: "Sign in to delete posts." });

    const existingRes = await pool.query(`SELECT * FROM posts WHERE id = $1`, [postId]);
    if (!existingRes.rows.length) return res.status(404).json({ ok: false, error: "Post not found." });
    const existing = existingRes.rows[0];

    if (existing.author_uid !== uid) return res.status(403).json({ ok: false, error: "You can only delete your own posts." });
    if (!canModifyPost(existing.created_at)) return res.status(403).json({ ok: false, error: "Posts can only be deleted within 1 hour of posting." });

    await pool.query(`UPDATE users SET pinned_post_id = NULL WHERE pinned_post_id = $1`, [postId]);
    await pool.query(`DELETE FROM posts WHERE parent_id = $1 OR repost_of = $1 OR id = $1`, [postId]);
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/api/posts/:id/repost", async (req, res) => {
  try {
    const { uid } = req.body || {};
    const targetId = req.params.id;
    if (!uid) return res.status(401).json({ ok: false, error: "Sign in to repost." });

    const origRes = await pool.query(`SELECT id, repost_of FROM posts WHERE id = $1`, [targetId]);
    if (!origRes.rows.length) return res.status(404).json({ ok: false, error: "Post not found." });
    const rootId = origRes.rows[0].repost_of || origRes.rows[0].id;

    const existing = await pool.query(
      `SELECT id FROM posts WHERE author_uid = $1 AND repost_of = $2 LIMIT 1`,
      [uid, rootId]
    );
    let reposted = false;
    if (existing.rows.length) {
      await pool.query(`DELETE FROM posts WHERE id = $1`, [existing.rows[0].id]);
    } else {
      const id = `rp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      await pool.query(
        `INSERT INTO posts (id, author_uid, repost_of, body, created_at) VALUES ($1, $2, $3, '', $4)`,
        [id, uid, rootId, Date.now()]
      );
      reposted = true;
    }
    const cnt = await pool.query(`SELECT COUNT(*)::int AS cnt FROM posts WHERE repost_of = $1`, [rootId]);
    return res.json({ ok: true, reposted, repostCount: cnt.rows[0].cnt });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/api/posts/:id/react", async (req, res) => {
  try {
    const { uid, kind } = req.body || {};
    const rawId = req.params.id;
    if (!uid || !["fire", "dislike", "flag"].includes(kind)) {
      return res.status(400).json({ ok: false, error: "Invalid reaction." });
    }
    const origRes = await pool.query(`SELECT id, repost_of FROM posts WHERE id = $1`, [rawId]);
    const postId = origRes.rows.length ? (origRes.rows[0].repost_of || origRes.rows[0].id) : rawId;

    const existing = await pool.query(
      `SELECT 1 FROM post_reactions WHERE post_id = $1 AND uid = $2 AND kind = $3`,
      [postId, uid, kind]
    );
    let active = false;
    if (existing.rows.length) {
      await pool.query(`DELETE FROM post_reactions WHERE post_id = $1 AND uid = $2 AND kind = $3`, [postId, uid, kind]);
    } else {
      await pool.query(
        `INSERT INTO post_reactions (post_id, uid, kind, created_at) VALUES ($1, $2, $3, $4)`,
        [postId, uid, kind, Date.now()]
      );
      active = true;
    }

    const counts = await pool.query(
      `SELECT
         COUNT(*) FILTER (WHERE kind = 'fire')::int AS fires,
         COUNT(*) FILTER (WHERE kind = 'dislike')::int AS dislikes,
         COUNT(*) FILTER (WHERE kind = 'flag')::int AS flags
       FROM post_reactions WHERE post_id = $1`,
      [postId]
    );
    const { fires, dislikes, flags } = counts.rows[0];
    await pool.query(`UPDATE posts SET fires = $1, dislikes = $2, flags = $3 WHERE id = $4`, [fires, dislikes, flags, postId]);

    if (kind === "flag" && active && flags >= 3) {
      const pRes = await pool.query(`SELECT author_uid FROM posts WHERE id = $1`, [postId]);
      if (pRes.rows.length) await adjustTrust(pRes.rows[0].author_uid, -3, "Post flagged by multiple users");
    }
    return res.json({ ok: true, active, fires, dislikes, flags });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/api/posts/:id/view", async (req, res) => {
  try {
    const origRes = await pool.query(`SELECT id, repost_of FROM posts WHERE id = $1`, [req.params.id]);
    const targetId = origRes.rows.length ? (origRes.rows[0].repost_of || origRes.rows[0].id) : req.params.id;
    await pool.query(`UPDATE posts SET views = views + 1 WHERE id = $1`, [targetId]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.get("/api/posts/:id/comments", async (req, res) => {
  try {
    const origRes = await pool.query(`SELECT id, repost_of FROM posts WHERE id = $1`, [req.params.id]);
    const targetId = origRes.rows.length ? (origRes.rows[0].repost_of || origRes.rows[0].id) : req.params.id;
    const result = await pool.query(
      `SELECT p.*, u.username, u.display_name, u.country, u.avatar_id, u.avatar_bg,
              u.plan_tier, u.plan_expires_at, u.trust_score, u.is_founder
       FROM posts p JOIN users u ON u.uid = p.author_uid
       WHERE p.parent_id = $1 ORDER BY p.created_at ASC LIMIT 100`,
      [targetId]
    );
    res.json({ ok: true, comments: result.rows.map(decoratePostRow) });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.get("/api/predictions", async (req, res) => {
  try {
    const uid = String(req.query.uid || "");
    const preds = await pool.query(
      `SELECT pr.*, u.username, u.plan_tier, u.plan_expires_at, u.trust_score, u.is_founder
       FROM predictions pr JOIN users u ON u.uid = pr.author_uid
       ORDER BY pr.created_at DESC LIMIT 50`
    );
    const votes = await pool.query(
      `SELECT prediction_id, option_index, COUNT(*)::int AS cnt
       FROM prediction_votes GROUP BY prediction_id, option_index`
    );
    const myVotes = {};
    if (uid) {
      const mv = await pool.query(`SELECT prediction_id, option_index FROM prediction_votes WHERE uid = $1`, [uid]);
      for (const row of mv.rows) myVotes[row.prediction_id] = row.option_index;
    }
    res.json({ ok: true, predictions: preds.rows.map(decorateUser), votes: votes.rows, myVotes });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/api/predictions", async (req, res) => {
  try {
    const { uid, question, options, daysOpen, hoursOpen } = req.body || {};
    if (!uid) return res.status(401).json({ ok: false, error: "Sign in to publish predictions." });
    const cleanQ = String(question || "").trim().slice(0, 280);
    const cleanOpts = (Array.isArray(options) ? options : [])
      .map((o) => String(o || "").trim().slice(0, 25))
      .filter(Boolean)
      .slice(0, 4);
    if (!cleanQ || cleanOpts.length < 2) {
      return res.status(400).json({ ok: false, error: "Provide a question and at least 2 options (max 25 chars each)." });
    }
    const days = daysOpen != null ? Math.max(1, Math.min(7, Number(daysOpen))) : null;
    const msOpen = days != null ? days * 86400 * 1000 : Math.max(1, Math.min(168, Number(hoursOpen || 24))) * 3600 * 1000;
    const id = `pred_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    await pool.query(
      `INSERT INTO predictions (id, author_uid, question, options, closes_at, created_at)
       VALUES ($1, $2, $3, $4::jsonb, $5, $6)`,
      [id, uid, cleanQ, JSON.stringify(cleanOpts), Date.now() + msOpen, Date.now()]
    );
    return res.json({ ok: true, id });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/api/predictions/:id/vote", async (req, res) => {
  try {
    const { uid, optionIndex } = req.body || {};
    if (!uid) return res.status(401).json({ ok: false, error: "Sign in to vote." });
    const idx = Number(optionIndex);
    const predRes = await pool.query(`SELECT * FROM predictions WHERE id = $1`, [req.params.id]);
    if (!predRes.rows.length) return res.status(404).json({ ok: false, error: "Prediction not found" });
    const pred = predRes.rows[0];
    const opts = Array.isArray(pred.options) ? pred.options : [];
    if (!Number.isInteger(idx) || idx < 0 || idx >= opts.length) return res.status(400).json({ ok: false, error: "Invalid option index." });
    if (pred.status !== "open" || Date.now() > Number(pred.closes_at)) return res.status(400).json({ ok: false, error: "Voting is closed for this prediction." });
    await pool.query(
      `INSERT INTO prediction_votes (prediction_id, uid, option_index, created_at)
       VALUES ($1, $2, $3, $4) ON CONFLICT (prediction_id, uid) DO NOTHING`,
      [req.params.id, uid, idx, Date.now()]
    );
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

app.get("/api/dms/:uid", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT d.*, s.username AS sender_username, r.username AS recipient_username
       FROM dms d JOIN users s ON s.uid = d.sender_uid JOIN users r ON r.uid = d.recipient_uid
       WHERE d.sender_uid = $1 OR d.recipient_uid = $1 ORDER BY d.created_at DESC LIMIT 150`,
      [req.params.uid]
    );
    res.json({ ok: true, dms: result.rows });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/api/dms", async (req, res) => {
  try {
    const { senderUid, recipientUid: rawRecipientUid, recipientUsername, body } = req.body || {};
    if (!senderUid) return res.status(401).json({ ok: false, error: "Sign in to send DMs." });
    const cleanBody = String(body || "").trim().slice(0, 500);
    if (!cleanBody) return res.status(400).json({ ok: false, error: "Message cannot be empty." });
    const senderRes = await pool.query(`SELECT * FROM users WHERE uid = $1`, [senderUid]);
    if (!senderRes.rows.length) return res.status(404).json({ ok: false, error: "Sender not found." });
    const sender = decorateUser(senderRes.rows[0]);

    let targetRes;
    if (rawRecipientUid) {
      targetRes = await pool.query(`SELECT uid FROM users WHERE uid = $1`, [String(rawRecipientUid).trim()]);
    } else {
      targetRes = await pool.query(
        `SELECT uid FROM users WHERE LOWER(username) = LOWER($1)`,
        [String(recipientUsername || "").replace(/^@/, "").trim()]
      );
    }
    if (!targetRes.rows.length) return res.status(404).json({ ok: false, error: "User not found. You can also try messaging them on Talkchatt." });
    const recipientUid = targetRes.rows[0].uid;
    if (recipientUid === senderUid) return res.status(400).json({ ok: false, error: "Cannot DM yourself." });
    const accepted = await pool.query(
      `SELECT 1 FROM dms WHERE ((sender_uid = $1 AND recipient_uid = $2) OR (sender_uid = $2 AND recipient_uid = $1)) AND status = 'accepted' LIMIT 1`,
      [senderUid, recipientUid]
    );
    const status = accepted.rows.length || hasUnlimitedAccess(sender) ? "accepted" : "request";
    if (status === "request") {
      const pending = await pool.query(
        `SELECT 1 FROM dms WHERE sender_uid = $1 AND recipient_uid = $2 AND status = 'request' LIMIT 1`,
        [senderUid, recipientUid]
      );
      if (pending.rows.length) return res.status(429).json({ ok: false, error: "Request already sent. Wait for them to accept, or continue longer chat on Talkchatt." });
    }
    const id = `dm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    await pool.query(
      `INSERT INTO dms (id, sender_uid, recipient_uid, body, status, created_at) VALUES ($1, $2, $3, $4, $5, $6)`,
      [id, senderUid, recipientUid, cleanBody, status, Date.now()]
    );
    return res.json({ ok: true, id, status });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/api/dms/:id/accept", async (req, res) => {
  try {
    const { uid } = req.body || {};
    if (!uid) return res.status(401).json({ ok: false, error: "Sign in required." });
    const result = await pool.query(
      `UPDATE dms SET status = 'accepted' WHERE id = $1 AND recipient_uid = $2 RETURNING id`,
      [req.params.id, String(uid)]
    );
    if (!result.rows.length) return res.status(404).json({ ok: false, error: "DM request not found." });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/api/users/:targetUid/block", async (req, res) => {
  try {
    const { blockerUid, reason } = req.body || {};
    const { targetUid } = req.params;
    if (!blockerUid || blockerUid === targetUid) return res.status(400).json({ ok: false, error: "Invalid block request." });
    await pool.query(
      `INSERT INTO user_blocks (blocker_uid, blocked_uid, reason, created_at)
       VALUES ($1, $2, $3, $4) ON CONFLICT (blocker_uid, blocked_uid) DO NOTHING`,
      [blockerUid, targetUid, String(reason || "").slice(0, 200), Date.now()]
    );
    const cntRes = await pool.query(`SELECT COUNT(*)::int AS cnt FROM user_blocks WHERE blocked_uid = $1`, [targetUid]);
    if (cntRes.rows[0].cnt >= 3) await adjustTrust(targetUid, -3, "Blocked by multiple unique users");
    res.json({ ok: true, totalBlocks: cntRes.rows[0].cnt });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/api/feedback", async (req, res) => {
  try {
    const { uid, message } = req.body || {};
    const clean = String(message || "").trim().slice(0, 500);
    if (!clean) return res.status(400).json({ ok: false, error: "Empty feedback" });
    const id = `fb_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    await pool.query(
      `INSERT INTO feedback (id, uid, message, created_at) VALUES ($1, $2, $3, $4)`,
      [id, uid || null, clean, Date.now()]
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/api/admin/reset-demo", async (req, res) => {
  if (!DEMO_MODE) return res.status(403).json({ ok: false, error: "Disabled in production." });
  const { uid } = req.body || {};
  const userRes = await pool.query(`SELECT uid, username FROM users WHERE uid = $1`, [String(uid || "")]);
  const caller = userRes.rows[0] || { uid: String(uid || ""), username: "" };
  if (!isFounder(caller)) return res.status(403).json({ ok: false, error: "Founder only." });
  await pool.query(`TRUNCATE TABLE bookmarks, post_reactions, follows, dms, prediction_votes, predictions, posts, trust_events, user_blocks, subscriptions, users CASCADE`);
  res.json({ ok: true, message: "Demo tables wiped. Feedback preserved." });
});

if (require.main === module) {
  initDb()
    .then(() => app.listen(PORT, () => console.log(`Talkexpress running on http://localhost:${PORT}`)))
    .catch((err) => { console.error(err); process.exit(1); });
}

module.exports = app;
