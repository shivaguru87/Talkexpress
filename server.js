<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>Talkexpress — Text-First Pi Social</title>
  <script src="https://sdk.minepi.com/pi-sdk.js"></script>
  <style>
    :root {
      --bg: #0f1117; --card: #181b24; --border: #2a2f3d; --text: #f3f4f6;
      --muted: #9ca3af; --accent: #a855f7; --accent-soft: rgba(168, 85, 247, 0.16);
      --ok: #22c55e; --warn: #f59e0b; --danger: #ef4444;
    }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: var(--bg); color: var(--text); padding-bottom: 80px; }
    .demo-banner { background: #422006; color: #fde68a; font-size: 12px; text-align: center; padding: 6px 12px; border-bottom: 1px solid #854d0e; display: none; }
    header { position: sticky; top: 0; z-index: 20; background: rgba(15, 17, 23, 0.94); backdrop-filter: blur(8px); border-bottom: 1px solid var(--border); padding: 12px 16px; display: flex; align-items: center; justify-content: space-between; gap: 10px; }
    .brand { font-weight: 800; font-size: 18px; letter-spacing: -0.02em; }
    .brand span { color: var(--accent); }
    .container { max-width: 740px; margin: 0 auto; padding: 14px 12px; }
    .status { font-size: 12px; color: var(--muted); min-height: 18px; margin-bottom: 10px; }
    .tabs { display: grid; grid-template-columns: repeat(6, 1fr); gap: 6px; margin-bottom: 14px; }
    @media (max-width: 640px) { .tabs { grid-template-columns: repeat(3, 1fr); } }
    .tab-btn { background: var(--card); color: var(--muted); border: 1px solid var(--border); border-radius: 10px; padding: 10px 6px; font-size: 12px; font-weight: 600; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 4px; }
    .tab-btn.active { background: var(--accent-soft); color: #fff; border-color: var(--accent); }
    .pill-row { display: flex; gap: 6px; margin-bottom: 12px; flex-wrap: wrap; align-items: center; }
    .pill { background: var(--card); color: var(--muted); border: 1px solid var(--border); border-radius: 999px; padding: 6px 14px; font-size: 12px; font-weight: 600; cursor: pointer; }
    .pill.active { background: var(--accent-soft); color: #fff; border-color: var(--accent); }
    .panel { display: none; }
    .panel.active { display: block; }
    .card { background: var(--card); border: 1px solid var(--border); border-radius: 14px; padding: 14px; margin-bottom: 12px; position: relative; }
    .row { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
    .user-head { display: flex; align-items: center; gap: 10px; }
    .clickable-user { cursor: pointer; }
    .clickable-user:hover strong { text-decoration: underline; }
    .post-click-area { cursor: pointer; }
    .avatar-circle { width: 38px; height: 38px; border-radius: 999px; display: inline-flex; align-items: center; justify-content: center; font-size: 18px; font-weight: 700; color: #fff; flex-shrink: 0; border: 1px solid rgba(255,255,255,0.14); }
    .avatar-circle.lg { width: 52px; height: 52px; font-size: 24px; }
    .bg_purple { background: #7e22ce; } .bg_blue { background: #1d4ed8; } .bg_emerald { background: #047857; }
    .bg_amber { background: #b45309; } .bg_rose { background: #be123c; } .bg_slate { background: #334155; }
    .avatar-grid { display: grid; grid-template-columns: repeat(6, 1fr); gap: 6px; margin: 8px 0 12px; }
    .av-choice { background: #0f1117; border: 1px solid var(--border); border-radius: 10px; padding: 8px 4px; font-size: 18px; cursor: pointer; text-align: center; color: #fff; }
    .av-choice.selected { border-color: var(--accent); background: var(--accent-soft); }
    .color-row { display: flex; gap: 8px; margin: 6px 0 12px; flex-wrap: wrap; }
    .color-dot { width: 28px; height: 28px; border-radius: 999px; cursor: pointer; border: 2px solid transparent; }
    .color-dot.selected { border-color: #fff; transform: scale(1.08); }
    .badge { display: inline-flex; align-items: center; gap: 4px; font-size: 11px; padding: 2px 8px; border-radius: 999px; background: #232735; color: var(--text); border: 1px solid var(--border); cursor: default; }
    .badge.trust-high { border-color: var(--ok); color: #86efac; } .badge.trust-mid { border-color: var(--warn); color: #fde68a; } .badge.trust-low { border-color: var(--danger); color: #fca5a5; }
    .badge.founder { border-color: var(--accent); color: #e9d5ff; background: rgba(168,85,247,0.18); }
    .badge.vip { border-color: #38bdf8; color: #bae6fd; } .badge.expert { border-color: #f59e0b; color: #fde68a; } .badge.creator { border-color: #ec4899; color: #fbcfe8; }
    .badge.helper { border-color: #14b8a6; color: #99f6e4; } .badge.early { border-color: #a3e635; color: #d9f99d; } .badge.community { border-color: var(--border); }
    .badge.wallet-pill { border-color: rgba(34, 197, 94, 0.45); color: #86efac; background: rgba(34, 197, 94, 0.12); cursor: pointer; }
    .badge.count-pill { background: var(--accent-soft); border-color: var(--accent); color: #e9d5ff; padding: 1px 7px; font-weight: 700; }
    .badge.pin-pill { border-color: var(--accent); color: #e9d5ff; background: rgba(168,85,247,0.16); }
    .flag-svg { width: 18px; height: 13px; object-fit: cover; border-radius: 2px; vertical-align: middle; margin-left: 5px; box-shadow: 0 0 0 1px rgba(255,255,255,0.15); display: inline-block; }
    input, textarea, select { width: 100%; background: #0f1117; color: var(--text); border: 1px solid var(--border); border-radius: 10px; padding: 10px 12px; font-size: 14px; margin-top: 6px; margin-bottom: 10px; }
    textarea { min-height: 82px; resize: vertical; }
    .opt-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
    @media (max-width: 520px) { .opt-grid { grid-template-columns: 1fr; } }
    button.btn { background: var(--accent); color: #fff; border: none; border-radius: 10px; padding: 9px 14px; font-size: 13px; font-weight: 600; cursor: pointer; }
    button.btn:disabled { opacity: 0.6; cursor: not-allowed; }
    button.btn-secondary, a.btn-secondary { background: #232735; color: var(--text); border: 1px solid var(--border); border-radius: 10px; padding: 7px 11px; font-size: 12px; font-weight: 600; cursor: pointer; text-decoration: none; display: inline-flex; align-items: center; gap: 4px; }
    button.btn-secondary.following, button.btn-secondary.active-react { border-color: var(--accent); background: var(--accent-soft); color: #fff; }
    button.btn-dollar { background: rgba(34, 197, 94, 0.14); color: #86efac; border: 1px solid rgba(34, 197, 94, 0.45); border-radius: 999px; width: 32px; height: 32px; font-weight: 800; font-size: 14px; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; }
    button.btn-danger-solid { background: #991b1b; color: #fff; border: 1px solid #ef4444; border-radius: 10px; padding: 9px 14px; font-size: 13px; font-weight: 600; cursor: pointer; }
    .menu-item { width: 100%; text-align: left; background: transparent; color: var(--text); border: none; border-radius: 8px; padding: 10px 12px; font-size: 13px; font-weight: 600; cursor: pointer; display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .menu-item:hover:not(:disabled) { background: rgba(255,255,255,0.08); }
    .menu-item:disabled { opacity: 0.45; cursor: not-allowed; }
    .menu-item.danger { color: #fca5a5; }
    .link-chip { display: inline-block; margin-top: 8px; padding: 5px 10px; border-radius: 8px; background: #1e2230; border: 1px solid #353b4f; color: #c084fc; font-size: 12px; text-decoration: none; word-break: break-all; }
    .repost-tag { font-size: 12px; color: var(--muted); margin-bottom: 6px; font-weight: 600; }
    .quote-card { margin-top: 8px; padding: 10px 12px; border-radius: 12px; background: #12151d; border: 1px solid var(--border); }
    .meta { font-size: 12px; color: var(--muted); }
    .post-body { margin: 8px 0; line-height: 1.45; white-space: pre-wrap; word-break: break-word; }
    .actions { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 8px; align-items: center; }
    .opt-btn { position: relative; overflow: hidden; width: 100%; text-align: left; background: #0f1117; color: var(--text); border: 1px solid var(--border); border-radius: 10px; padding: 9px 12px; margin-top: 6px; cursor: pointer; display: flex; justify-content: space-between; font-size: 13px; }
    .opt-btn.voted { border-color: var(--accent); }
    .opt-bar { position: absolute; inset: 0 auto 0 0; background: rgba(168, 85, 247, 0.22); pointer-events: none; }
    .opt-label, .opt-meta { position: relative; z-index: 1; }
    .warn-box { font-size: 12px; background: rgba(245, 158, 11, 0.12); border: 1px solid rgba(245, 158, 11, 0.35); color: #fde68a; padding: 8px 10px; border-radius: 10px; margin-bottom: 10px; }
    .danger-box { font-size: 12px; background: rgba(239, 68, 68, 0.12); border: 1px solid rgba(239, 68, 68, 0.45); color: #fecaca; padding: 10px 12px; border-radius: 10px; margin-bottom: 10px; }
    .stats-row { display: flex; gap: 14px; margin-top: 8px; font-size: 13px; color: var(--muted); flex-wrap: wrap; }
    .stats-row strong { color: var(--text); }
    .comment-box { display: none; margin-top: 10px; border-top: 1px solid var(--border); padding-top: 10px; }
    .comment-item { padding: 8px; border-radius: 10px; background: #12151d; margin-bottom: 6px; font-size: 13px; }
    .share-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; margin-top: 10px; }
    .modal-backdrop { position: fixed; inset: 0; z-index: 50; background: rgba(0, 0, 0, 0.72); display: none; align-items: center; justify-content: center; padding: 14px; }
    .modal-backdrop.open { display: flex; }
    .modal-card { width: 100%; max-width: 580px; max-height: 88vh; overflow-y: auto; background: var(--card); border: 1px solid var(--border); border-radius: 16px; padding: 16px; }
  </style>
</head>
<body>
  <div id="demo-banner" class="demo-banner">Beta / Demo Mode — Test algorithms freely. All demo data resets before public launch.</div>

  <header>
    <div class="brand">Talk<span>express</span></div>
    <div class="row">
      <a class="btn-secondary" href="https://talkchatt3334.pinet.com" target="_blank" rel="noopener noreferrer">Talkchatt ↗</a>
      <button id="auth-btn" class="btn" onclick="signIn()">Sign In</button>
      <button id="signout-btn" class="btn-secondary" style="display:none;" onclick="signOut()">Sign Out</button>
    </div>
  </header>

  <div class="container">
    <div id="status" class="status">Loading Talkexpress...</div>

    <div id="demo-login-card" class="card" style="display:none;">
      <div class="meta">Testing outside Pi Browser? Sign in with a demo username:</div>
      <div class="row" style="margin-top:6px;">
        <input id="demo-username" type="text" placeholder="e.g. DemoPioneer" style="flex:1; margin:0;" />
        <button class="btn" onclick="demoSignIn()">Enter Demo</button>
      </div>
    </div>

    <div class="tabs">
      <button class="tab-btn active" onclick="switchTab('feed', this)">Feed</button>
      <button class="tab-btn" onclick="switchTab('predictions', this)">Predictions</button>
      <button class="tab-btn" onclick="switchTab('dms', this)">DMs <span id="tab-dm-badge" class="badge count-pill" style="display:none;">0</span></button>
      <button class="tab-btn" onclick="switchTab('bookmarks', this)">Bookmarks</button>
      <button class="tab-btn" onclick="switchTab('tier-report', this)">Tier &amp; Report</button>
      <button class="tab-btn" onclick="switchTab('profile', this)">Profile</button>
    </div>

    <section id="tab-feed" class="panel active">
      <div class="card">
        <div class="meta">New text note (no images/videos — only Fireside Forum &amp; .pinet.com links allowed)</div>
        <textarea id="post-body" maxlength="500" placeholder="What's happening on Pi?"></textarea>
        <input id="post-link" type="url" placeholder="Optional link (e.g. https://fireside.pinet.com/... or https://app.pinet.com)" />
        <div class="row"><span class="meta">Max 500 chars</span><button class="btn" onclick="createPost()">Post</button></div>
      </div>
      <div class="card" style="padding:10px 12px;">
        <div class="row" style="gap:8px;">
          <input id="search-input" type="search" placeholder="Search posts or @username..." style="flex:1; margin:0;" oninput="onSearchInput()" />
          <button class="btn-secondary" id="search-clear-btn" style="display:none;" onclick="clearSearch()">Clear</button>
        </div>
      </div>
      <div id="search-results" style="display:none;"></div>
      <div class="pill-row">
        <button class="pill active" id="feed-pill-all" onclick="setFeedMode('all')">All</button>
        <button class="pill" id="feed-pill-following" onclick="setFeedMode('following')">Following</button>
      </div>
      <div id="feed-list"></div>
    </section>

    <section id="tab-predictions" class="panel">
      <div class="card">
        <div class="meta">Create a text-only prediction (locked once voted · max 25 chars per option)</div>
        <input id="pred-question" type="text" maxlength="280" placeholder="Question (max 280 chars, e.g. Will Pi hit X milestone?)" />
        <div class="opt-grid">
          <input id="pred-opt-1" type="text" maxlength="25" placeholder="Option 1 (required)" />
          <input id="pred-opt-2" type="text" maxlength="25" placeholder="Option 2 (required)" />
          <input id="pred-opt-3" type="text" maxlength="25" placeholder="Option 3 (optional)" />
          <input id="pred-opt-4" type="text" maxlength="25" placeholder="Option 4 (optional)" />
        </div>
        <label class="meta">Duration (days)</label>
        <select id="pred-days">
          <option value="1">1 day</option><option value="2">2 days</option><option value="3" selected>3 days</option>
          <option value="4">4 days</option><option value="5">5 days</option><option value="6">6 days</option><option value="7">7 days</option>
        </select>
        <button class="btn" onclick="createPrediction()">Publish Prediction</button>
      </div>
      <div id="predictions-list"></div>
    </section>

    <section id="tab-dms" class="panel">
      <div class="card">
        <div class="meta">Send DM (1-message Request Gate for strangers)</div>
        <input id="dm-to" type="text" placeholder="Recipient @username" />
        <textarea id="dm-body" maxlength="500" placeholder="Write a short message..."></textarea>
        <button class="btn" onclick="sendDm()">Send Message</button>
      </div>
      <div class="pill-row">
        <button class="pill active" id="dm-pill-threads" onclick="setDmFilter('threads')">Threads</button>
        <button class="pill" id="dm-pill-requests" onclick="setDmFilter('requests')">Requests <span id="dm-req-count" class="badge count-pill" style="display:none;">0</span></button>
      </div>
      <div id="dms-list"></div>
    </section>

    <section id="tab-bookmarks" class="panel">
      <div class="card">
        <div class="row" style="margin-bottom:8px;">
          <strong>Saved Bookmarks</strong>
          <button class="btn-secondary" onclick="loadBookmarksTab()">Refresh</button>
        </div>
        <div id="bookmarks-list"><div class="meta">Sign in to view saved bookmarks.</div></div>
      </div>
    </section>

    <section id="tab-tier-report" class="panel">
      <div class="card" id="demo-tier-card" style="display:none;">
        <div class="row" style="margin-bottom:8px;">
          <strong>Demo Tier Switcher</strong>
          <span class="badge">Current: <strong id="tier-current-label" style="margin-left:3px;">free</strong></span>
        </div>
        <div class="meta" style="margin-bottom:10px;">Test posting quotas without spending Pi</div>
        <div class="row">
          <button class="btn-secondary" onclick="setDemoTier('free')">Free</button>
          <button class="btn-secondary" onclick="setDemoTier('standard')">Standard (5/day)</button>
          <button class="btn-secondary" onclick="setDemoTier('creator')">Creator (25/day)</button>
        </div>
      </div>

      <div class="card">
        <strong style="display:block; margin-bottom:6px;">Report a Bug or Share Feedback</strong>
        <div class="meta">Kept when demo resets</div>
        <textarea id="fb-message" maxlength="500" placeholder="What should we improve before launch?"></textarea>
        <button class="btn" onclick="sendFeedback()">Send Feedback</button>
      </div>

      <div class="card" id="delete-account-card" style="display:none;">
        <div class="danger-box"><strong>Danger Zone:</strong> Deleting your profile permanently deletes all of your posts, reposts, quotes, predictions, votes, DMs, follows, bookmarks, and account data. This cannot be undone.</div>
        <button class="btn-danger-solid" type="button" onclick="openDeleteModal()">Delete Account</button>
      </div>
    </section>

    <section id="tab-profile" class="panel">
      <div class="card" id="profile-summary">
        <div class="meta">Sign in to view your badges, Trust Score, followers, and donation wallet.</div>
      </div>

      <div class="card" id="profile-edit" style="display:none;">
        <div class="row" style="margin-bottom:8px;"><strong>Edit Profile</strong><button class="btn-secondary" onclick="toggleProfileEdit(false)">Cancel</button></div>
        <label class="meta">Display Name (real @username stays visible beside it)</label>
        <input id="prof-display-name" type="text" maxlength="30" placeholder="e.g. Alex Builder" />
        <label class="meta">Country</label>
        <select id="prof-country"></select>
        <label class="meta">Choose Avatar (zero storage)</label>
        <div id="avatar-grid" class="avatar-grid"></div>
        <label class="meta">Avatar Background Color</label>
        <div id="color-row" class="color-row"></div>
        <label class="meta">Bio</label>
        <input id="prof-bio" type="text" maxlength="200" placeholder="Short bio (max 200 chars)" />
        <div id="wallet-edit-box">
          <div class="warn-box"><strong>Zero-custody donation wallet:</strong> Only paste your <strong>public Pi receiving address</strong> (starts with <code>G</code>, 56 chars).</div>
          <label class="meta">Public Pi Donation Wallet (G...)</label>
          <input id="prof-wallet" type="text" placeholder="GABC..." />
        </div>
        <div id="edit-save-msg" class="meta" style="margin-bottom:8px;"></div>
        <div class="row"><span class="meta">Saving requires a rewarded ad</span><button id="save-profile-btn" class="btn" type="button" onclick="saveProfile()">Watch Ad &amp; Save</button></div>
      </div>

      <div class="card" id="my-posts-card" style="display:none;">
        <div class="row" style="margin-bottom:8px;">
          <strong id="my-posts-heading">Posts</strong>
          <button class="btn-secondary" onclick="loadMyProfilePosts()">Refresh</button>
        </div>
        <div id="my-posts-list"><div class="meta">No posts yet.</div></div>
      </div>
    </section>
  </div>

  <!-- Modals -->
  <div id="post-detail-modal" class="modal-backdrop" onclick="if(event.target===this)closePostDetailModal()">
    <div class="modal-card">
      <div class="row" style="margin-bottom:10px;">
        <strong>Post &amp; Replies</strong>
        <button class="btn-secondary" onclick="closePostDetailModal()">Close</button>
      </div>
      <div id="post-detail-body"><div class="meta">Loading post...</div></div>
    </div>
  </div>
  <div id="post-sheet-modal" class="modal-backdrop" onclick="if(event.target===this)closePostSheet()"><div class="modal-card" style="max-width:380px;"><div class="row" style="margin-bottom:10px;"><strong id="sheet-title">Options</strong><button class="btn-secondary" onclick="closePostSheet()">Close</button></div><div id="sheet-items" style="display:flex; flex-direction:column; gap:4px;"></div></div></div>
  <div id="user-modal" class="modal-backdrop" onclick="if(event.target===this)closeUserModal()"><div class="modal-card"><div class="row" style="margin-bottom:10px;"><strong>Pioneer Profile</strong><button class="btn-secondary" onclick="closeUserModal()">Close</button></div><div id="user-modal-body"><div class="meta">Loading profile...</div></div></div></div>
  <div id="quote-modal" class="modal-backdrop" onclick="if(event.target===this)closeQuoteModal()"><div class="modal-card"><div class="row" style="margin-bottom:10px;"><strong>Quote Post</strong><button class="btn-secondary" onclick="closeQuoteModal()">Cancel</button></div><textarea id="quote-body" maxlength="500" placeholder="Add your thoughts..."></textarea><div id="quote-preview" class="quote-card"></div><div class="row" style="margin-top:10px;"><span class="meta">Max 500 chars</span><button class="btn" type="button" onclick="submitQuotePost()">Publish Quote</button></div></div></div>
  <div id="edit-post-modal" class="modal-backdrop" onclick="if(event.target===this)closeEditPostModal()"><div class="modal-card"><div class="row" style="margin-bottom:10px;"><strong>Edit Post</strong><button class="btn-secondary" onclick="closeEditPostModal()">Cancel</button></div><div id="edit-post-rule" class="meta" style="margin-bottom:6px;"></div><textarea id="edit-post-body" maxlength="500"></textarea><input id="edit-post-link" type="url" placeholder="Optional .pinet.com link (e.g. https://fireside.pinet.com/...)" /><div class="row"><span class="meta">Max 500 chars</span><button class="btn" type="button" onclick="submitEditPost()">Save Changes</button></div></div></div>
  <div id="share-modal" class="modal-backdrop" onclick="if(event.target===this)closeShareModal()"><div class="modal-card"><div class="row" style="margin-bottom:8px;"><strong>Share Post</strong><button class="btn-secondary" onclick="closeShareModal()">Close</button></div><div id="share-preview" class="quote-card" style="margin-top:0;"></div><div id="share-sources" class="share-grid"></div></div></div>
  <div id="delete-modal" class="modal-backdrop" onclick="if(event.target===this)closeDeleteModal()"><div class="modal-card"><div class="row" style="margin-bottom:10px;"><strong>Delete Account?</strong><button class="btn-secondary" onclick="closeDeleteModal()">Cancel</button></div><div class="danger-box"><strong>Warning:</strong> Deleting your profile permanently deletes <strong>all of your data</strong>.</div><div class="row"><button class="btn-secondary" onclick="closeDeleteModal()">Keep Account</button><button id="confirm-delete-btn" class="btn-danger-solid" type="button" onclick="confirmDeleteAccount()">Yes, Delete Everything</button></div></div></div>

  <script>
    const TALKCHATT_URL = "https://talkchatt3334.pinet.com";
    const EDIT_WINDOW_MS = 60 * 60 * 1000;
    let appConfig = { demoMode: true, talkchattUrl: TALKCHATT_URL };
    let currentUser = null, feedMode = "all", dmFilter = "threads", cachedDms = [];
    let selectedAvatar = "av_initials", selectedBg = "bg_purple";
    let followedUids = new Set(), bookmarkedPostIds = new Set(), mutedUids = new Set(), openCommentPosts = new Set();
    let savingProfile = false, pendingQuotePost = null, editingPostId = null, activeDetailPostId = null;
    let cachedPostsById = {}, searchTimer = null;

    const AVATARS = [
      { id: "av_initials", icon: "AB" }, { id: "av_pi", icon: "π" }, { id: "av_rocket", icon: "🚀" }, { id: "av_brain", icon: "🧠" },
      { id: "av_lightning", icon: "⚡" }, { id: "av_shield", icon: "🛡️" }, { id: "av_crown", icon: "👑" }, { id: "av_gem", icon: "💎" },
      { id: "av_owl", icon: "🦉" }, { id: "av_lion", icon: "🦁" }, { id: "av_fox", icon: "🦊" }, { id: "av_wolf", icon: "🐺" },
      { id: "av_eagle", icon: "🦅" }, { id: "av_dragon", icon: "🐉" }, { id: "av_cat", icon: "🐱" }, { id: "av_dog", icon: "🐶" },
      { id: "av_panda", icon: "🐼" }, { id: "av_robot", icon: "🤖" }, { id: "av_alien", icon: "👽" }, { id: "av_globe", icon: "🌍" },
      { id: "av_compass", icon: "🧭" }, { id: "av_chart", icon: "📈" }, { id: "av_book", icon: "📚" }, { id: "av_fire", icon: "🔥" }
    ];
    const AVATAR_COLORS = [
      { id: "bg_purple", hex: "#7e22ce" }, { id: "bg_blue", hex: "#1d4ed8" }, { id: "bg_emerald", hex: "#047857" },
      { id: "bg_amber", hex: "#b45309" }, { id: "bg_rose", hex: "#be123c" }, { id: "bg_slate", hex: "#334155" }
    ];
    const COUNTRIES = ["", "India", "United States", "United Kingdom", "Canada", "Australia", "Philippines", "Nigeria", "South Korea", "Vietnam", "Indonesia", "Germany", "France", "Spain", "Italy", "Brazil", "Mexico", "Japan", "China", "Singapore", "Malaysia", "UAE", "Saudi Arabia", "Pakistan", "Bangladesh", "Nepal", "Sri Lanka", "South Africa", "Kenya", "Ghana", "Egypt", "Turkey", "Russia", "Ukraine", "Poland", "Netherlands", "Sweden", "Argentina", "Colombia", "Other"];
    const COUNTRY_CODES = { India: "in", "United States": "us", "United Kingdom": "gb", Canada: "ca", Australia: "au", Philippines: "ph", Nigeria: "ng", "South Korea": "kr", Vietnam: "vn", Indonesia: "id", Germany: "de", France: "fr", Spain: "es", Italy: "it", Brazil: "br", Mexico: "mx", Japan: "jp", China: "cn", Singapore: "sg", Malaysia: "my", UAE: "ae", "Saudi Arabia": "sa", Pakistan: "pk", Bangladesh: "bd", Nepal: "np", "Sri Lanka": "lk", "South Africa": "za", Kenya: "ke", Ghana: "gh", Egypt: "eg", Turkey: "tr", Russia: "ru", Ukraine: "ua", Poland: "pl", Netherlands: "nl", Sweden: "se", Argentina: "ar", Colombia: "co" };
    const BADGE_INFO = {
      founder: { label: "Founder", cls: "founder", tip: "Founder of Talkexpress" }, unlimited: { label: "Unlimited", cls: "vip", tip: "Unlimited posting & DM access" },
      expert: { label: "Expert", cls: "expert", tip: "10+ resolved predictions" }, creator: { label: "Creator", cls: "creator", tip: "Active Creator Pass" },
      trusted: { label: "Trusted", cls: "trust-high", tip: "Trust Score 85+" }, helper: { label: "Helper", cls: "helper", tip: "Helpful community replies" },
      early: { label: "Early Pioneer", cls: "early", tip: "Joined during Beta" }, community: { label: "Community", cls: "", tip: "Verified member" }
    };

    function setStatus(msg) { document.getElementById("status").textContent = msg || ""; }
    function escapeHtml(str) { return String(str || "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); }
    function countryFlag(name) {
      if (!name) return "";
      const code = COUNTRY_CODES[name];
      if (!code) return name === "Other" ? ` <svg class="flag-svg" viewBox="0 0 24 18"><rect width="24" height="18" fill="#1e293b"/><circle cx="12" cy="9" r="6" fill="none" stroke="#93c5fd" stroke-width="1.5"/></svg>` : "";
      return `<img class="flag-svg" src="https://flagcdn.com/${code}.svg" alt="${escapeHtml(name)}" loading="lazy" />`;
    }
    function timeAgo(ts) {
      const diff = Math.max(0, Math.floor((Date.now() - Number(ts || 0)) / 1000));
      if (diff < 10) return "just now"; if (diff < 60) return `${diff}s ago`;
      const m = Math.floor(diff / 60); if (m < 60) return `${m}m ago`;
      const h = Math.floor(m / 60); if (h < 24) return `${h}h ago`;
      const d = Math.floor(h / 24); if (d < 7) return `${d}d ago`;
      return new Date(Number(ts)).toLocaleDateString(undefined, { month: "short", day: "numeric" });
    }
    function formatTimeLeft(closesAt) {
      const remMs = Number(closesAt || 0) - Date.now();
      if (remMs <= 0) return "Ended";
      const totalMins = Math.floor(remMs / 60000);
      const days = Math.floor(totalMins / 1440), hours = Math.floor((totalMins % 1440) / 60), mins = totalMins % 60;
      if (days >= 1) return hours > 0 ? `${days}d ${hours}h left` : `${days}d left`;
      if (hours >= 1) return mins > 0 ? `${hours}h ${mins}m left` : `${hours}h left`;
      return `${Math.max(1, mins)}m left`;
    }
    function canModifyPostClient(post) { return !post ? false : (appConfig.demoMode ? true : (Date.now() - Number(post.created_at || 0)) <= EDIT_WINDOW_MS); }
    function trustClass(score) { const n = Number(score ?? 50); return n >= 80 ? "trust-high" : (n < 40 ? "trust-low" : "trust-mid"); }
    function renderAvatarHtml(user, extraCls = "") {
      const found = AVATARS.find((a) => a.id === (user.avatar_id || "av_initials"));
      const initials = String(user.username || "P").replace(/^@/, "").slice(0, 2).toUpperCase();
      return `<div class="avatar-circle ${escapeHtml(user.avatar_bg || "bg_purple")} ${extraCls}">${escapeHtml((!found || user.avatar_id === "av_initials") ? initials : found.icon)}</div>`;
    }
    function getUserBadges(user) {
      const list = [];
      if (user.is_founder) list.push("founder");
      if (user.is_unlimited && !user.is_founder) list.push("unlimited");
      if (Number(user.trust_score) >= 85 && !list.includes("trusted")) list.push("trusted");
      if (user.plan_tier === "creator" && !list.includes("creator")) list.push("creator");
      if (!list.includes("community")) list.push("community");
      return list;
    }
    function renderBadgeChip(key) {
      const b = BADGE_INFO[key] || BADGE_INFO.community;
      return `<span class="badge ${b.cls}" onclick="setStatus('${escapeHtml(b.label + ": " + b.tip)}')">${escapeHtml(b.label)}</span>`;
    }
    async function copyWallet(addr) {
      if (!addr) return setStatus("No donation wallet set yet.");
      try { await navigator.clipboard.writeText(addr); setStatus("Copied Pi wallet address."); } catch { setStatus("Wallet: " + addr); }
    }

    async function togglePinPost(postId) {
      if (!currentUser) return setStatus("Sign in to pin posts.");
      const resp = await fetch(`/api/posts/${encodeURIComponent(postId)}/pin`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: currentUser.uid })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.ok) return setStatus(data.error || "Could not pin post.");
      currentUser.pinned_post_id = data.pinnedPostId;
      localStorage.setItem("talkexpress_user", JSON.stringify(currentUser));
      setStatus(data.pinned ? "Post pinned to top of profile." : "Unpinned post.");
      loadMyProfilePosts();
      loadPosts();
      if (activeDetailPostId) openPostDetail(activeDetailPostId);
    }

    function closePostDetailModal() {
      activeDetailPostId = null;
      document.getElementById("post-detail-modal").classList.remove("open");
    }

    async function openPostDetail(postId) {
      const modal = document.getElementById("post-detail-modal");
      const bodyEl = document.getElementById("post-detail-body");
      activeDetailPostId = postId;
      modal.classList.add("open");
      bodyEl.innerHTML = `<div class="meta">Loading post &amp; replies...</div>`;

      const uidParam = currentUser ? `?uid=${encodeURIComponent(currentUser.uid)}` : "";
      const [pResp, cResp] = await Promise.all([
        fetch(`/api/posts/${encodeURIComponent(postId)}${uidParam}`),
        fetch(`/api/posts/${encodeURIComponent(postId)}/comments`)
      ]);
      const pData = await pResp.json().catch(() => ({}));
      const cData = await cResp.json().catch(() => ({}));

      if (!pResp.ok || !pData.ok || !pData.post) {
        bodyEl.innerHTML = `<div class="meta">${escapeHtml(pData.error || "Post not found.")}</div>`;
        return;
      }

      const p = pData.post;
      const targetId = p.repost_of || p.id;
      cachedPostsById[p.id] = p;
      cachedPostsById[targetId] = p;
      fetch(`/api/posts/${encodeURIComponent(targetId)}/view`, { method: "POST" }).catch(() => {});

      const myReacts = Array.isArray(p.my_reactions) ? p.my_reactions : [];
      const isSaved = Boolean(p.my_bookmarked) || bookmarkedPostIds.has(targetId);
      const isPinned = Boolean(p.is_pinned || (p.pinned_post_id && p.pinned_post_id === p.id));
      const bookmarksCount = Number(p.bookmarks_count || 0);
      const comments = cData.comments || [];
      const displayName = p.display_name || ("@" + p.username);

      bodyEl.innerHTML = `
        ${isPinned ? `<div class="repost-tag">📌 Pinned post</div>` : ""}
        <div class="row">
          <div class="user-head clickable-user" onclick="closePostDetailModal(); openUserProfile('${escapeHtml(p.username)}')">
            ${renderAvatarHtml(p, "lg")}
            <div>
              <strong>${escapeHtml(displayName)}${countryFlag(p.country)}</strong>
              <div class="meta">@${escapeHtml(p.username)} · ${timeAgo(p.created_at)}${p.updated_at ? " · edited" : ""}</div>
            </div>
          </div>
          <span class="badge ${trustClass(p.trust_score)}">Trust ${Number(p.trust_score ?? 50)}</span>
        </div>
        <div class="post-body" style="font-size:15px;">${escapeHtml(p.repost_of ? (p.orig_body || "[Repost]") : p.body)}</div>
        ${p.link_url ? `<a class="link-chip" href="${escapeHtml(p.link_url)}" target="_blank" rel="noopener noreferrer">↗ ${escapeHtml(p.link_url)}</a>` : ""}
        <div class="stats-row">
          <span><strong>${Number(p.comment_count || comments.length)}</strong> Replies</span>
          <span><strong>${Number(p.repost_count || 0)}</strong> Reposts</span>
          <span><strong>${Number(p.fires || 0)}</strong> Fires</span>
          <span><strong>${Number(p.views || 0)}</strong> Views</span>
          <span><strong>${bookmarksCount}</strong> Bookmarks</span>
        </div>
        <div class="actions">
          <button class="btn-secondary ${myReacts.includes("fire") ? "active-react" : ""}" onclick="reactPost('${escapeHtml(targetId)}', 'fire')">🔥 ${Number(p.fires || 0)}</button>
          <button class="btn-secondary ${p.my_reposted ? "active-react" : ""}" onclick="repostPost('${escapeHtml(targetId)}')">🔁 ${Number(p.repost_count || 0)}</button>
          <button class="btn-secondary ${isSaved ? "active-react" : ""}" onclick="toggleBookmark('${escapeHtml(targetId)}')">📑 ${isSaved ? "Saved" : "Bookmark"} ${bookmarksCount}</button>
          <button class="btn-secondary ${myReacts.includes("dislike") ? "active-react" : ""}" onclick="reactPost('${escapeHtml(targetId)}', 'dislike')">👎 ${Number(p.dislikes || 0)}</button>
          <button class="btn-secondary ${myReacts.includes("flag") ? "active-react" : ""}" onclick="reactPost('${escapeHtml(targetId)}', 'flag')">🚩 ${Number(p.flags || 0)}</button>
          <button class="btn-secondary" onclick="openShareModal('${escapeHtml(targetId)}')">↗</button>
        </div>
        <div style="margin-top:12px; border-top:1px solid var(--border); padding-top:12px;">
          <strong style="display:block; margin-bottom:8px;">Replies (${comments.length})</strong>
          <div class="row" style="margin-bottom:10px;">
            <input id="detail-reply-input" type="text" placeholder="Post your reply..." style="flex:1; margin:0;" />
            <button class="btn" onclick="sendDetailReply('${escapeHtml(targetId)}')">Reply</button>
          </div>
          ${comments.length ? comments.map((c) => `
            <div class="comment-item">
              <div class="row">
                <strong class="clickable-user" onclick="closePostDetailModal(); openUserProfile('${escapeHtml(c.username)}')">@${escapeHtml(c.username)}</strong>
                <span class="meta">${timeAgo(c.created_at)}</span>
              </div>
              <div style="margin-top:4px;">${escapeHtml(c.body)}</div>
            </div>
          `).join("") : `<div class="meta">No replies yet.</div>`}
        </div>
      `;
    }

    async function sendDetailReply(targetId) {
      if (!currentUser) return setStatus("Sign in to reply.");
      const input = document.getElementById("detail-reply-input");
      const body = (input?.value || "").trim();
      if (!body) return;
      const r = await fetch("/api/posts", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ uid: currentUser.uid, parentId: targetId, body })
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.ok) return setStatus(d.error || "Could not reply.");
      input.value = "";
      loadPosts();
      loadBookmarksTab();
      loadMyProfilePosts();
      openPostDetail(targetId);
    }

    function openPostMoreSheet(postId) {
      const p = cachedPostsById[postId]; if (!p) return;
      const isMe = currentUser && currentUser.uid === p.author_uid;
      const isRepost = Boolean(p.repost_of);
      const targetId = p.repost_of || p.id;
      const isFol = Boolean(p.author_is_following) || followedUids.has(p.author_uid);
      const isSaved = Boolean(p.my_bookmarked) || bookmarkedPostIds.has(targetId);
      const isPinned = currentUser && currentUser.pinned_post_id === p.id;
      const canMod = isMe && canModifyPostClient(p);
      const items = [];
      items.push(`<button class="menu-item" onclick="closePostSheet(); openPostDetail('${escapeHtml(targetId)}')">💬 Open post &amp; replies</button>`);
      if (currentUser) items.push(`<button class="menu-item" onclick="closePostSheet(); toggleBookmark('${escapeHtml(targetId)}')">${isSaved ? "🔖 Remove bookmark" : "📑 Bookmark post"}</button>`);
      if (isMe && !isRepost) items.push(`<button class="menu-item" onclick="closePostSheet(); togglePinPost('${escapeHtml(p.id)}')">${isPinned ? "📌 Unpin from profile" : "📌 Pin to profile top"}</button>`);
      if (currentUser && !isMe) items.push(`<button class="menu-item" onclick="closePostSheet(); openDmWith('${escapeHtml(p.username)}')">✉️ DM @${escapeHtml(p.username)}</button>`);
      if (isMe && !isRepost) items.push(`<button class="menu-item" ${canMod ? "" : "disabled"} onclick="closePostSheet(); openEditPostModal('${escapeHtml(p.id)}')">✏️ Edit post</button>`);
      if (isMe) items.push(`<button class="menu-item danger" ${canMod ? "" : "disabled"} onclick="closePostSheet(); deletePost('${escapeHtml(p.id)}')">🗑 Delete post</button>`);
      items.push(`<button class="menu-item" onclick="closePostSheet(); copyPostLink('${escapeHtml(targetId)}')">🔗 Copy link</button>`);
      items.push(`<button class="menu-item" onclick="closePostSheet(); openShareModal('${escapeHtml(targetId)}')">📤 Share outside Pi Browser</button>`);
      if (currentUser && !isMe) {
        items.push(`<button class="menu-item" onclick="closePostSheet(); toggleFollow('${escapeHtml(p.author_uid)}')">${isFol ? "✓ Unfollow @" + escapeHtml(p.username) : "+ Follow @" + escapeHtml(p.username)}</button>`);
        items.push(`<button class="menu-item" onclick="closePostSheet(); muteUser('${escapeHtml(p.author_uid)}', '${escapeHtml(p.username)}')">🔇 Mute @${escapeHtml(p.username)}</button>`);
        items.push(`<button class="menu-item danger" onclick="closePostSheet(); blockUser('${escapeHtml(p.author_uid)}', '${escapeHtml(p.username)}')">🚫 Block @${escapeHtml(p.username)}</button>`);
      }
      if (currentUser) items.push(`<button class="menu-item" onclick="closePostSheet(); reactPost('${escapeHtml(p.id)}', 'flag')">🚩 Report / Flag</button>`);
      document.getElementById("sheet-title").textContent = "Post Options";
      document.getElementById("sheet-items").innerHTML = items.join("");
      document.getElementById("post-sheet-modal").classList.add("open");
    }

    function openRepostSheet(postId) {
      const p = cachedPostsById[postId]; if (!p) return;
      const targetId = p.repost_of || p.id;
      document.getElementById("sheet-title").textContent = "Repost or Quote";
      document.getElementById("sheet-items").innerHTML = `
        <button class="menu-item" onclick="closePostSheet(); repostPost('${escapeHtml(targetId)}')">🔁 ${p.my_reposted ? "Undo Repost (Neon)" : "Repost (Neon)"} <span>${Number(p.repost_count || 0)}</span></button>
        <button class="menu-item" onclick="closePostSheet(); openQuoteModal('${escapeHtml(targetId)}')">❞ Quote Post <span>${Number(p.quote_count || 0)}</span></button>
      `;
      document.getElementById("post-sheet-modal").classList.add("open");
    }
    function closePostSheet() { document.getElementById("post-sheet-modal").classList.remove("open"); }
    function toggleProfileEdit(show) {
      const editCard = document.getElementById("profile-edit");
      if (!currentUser) { editCard.style.display = "none"; return; }
      editCard.style.display = show ? "block" : "none";
      if (show) editCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
    function buildProfileSelectors() {
      const countrySel = document.getElementById("prof-country");
      countrySel.innerHTML = COUNTRIES.map((c) => `<option value="${escapeHtml(c)}">${c ? escapeHtml(c) : "Select country (optional)"}</option>`).join("");
      countrySel.value = currentUser?.country || "";
      document.getElementById("avatar-grid").innerHTML = AVATARS.map((a) => `<button type="button" class="av-choice ${selectedAvatar === a.id ? "selected" : ""}" onclick="selectedAvatar='${a.id}'; buildProfileSelectors();">${escapeHtml(a.icon)}</button>`).join("");
      document.getElementById("color-row").innerHTML = AVATAR_COLORS.map((c) => `<div class="color-dot ${selectedBg === c.id ? "selected" : ""}" style="background:${c.hex}" onclick="selectedBg='${c.id}'; buildProfileSelectors();"></div>`).join("");
    }
    function switchTab(name, btn) {
      document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
      document.querySelectorAll(".panel").forEach((p) => p.classList.remove("active"));
      if (btn) btn.classList.add("active");
      document.getElementById("tab-" + name).classList.add("active");
      if (name === "feed") loadPosts();
      if (name === "predictions") loadPredictions();
      if (name === "dms") loadDms();
      if (name === "bookmarks") loadBookmarksTab();
      if (name === "tier-report") updateTierReportUI();
      if (name === "profile") { renderProfile(); loadMyProfilePosts(); }
    }
    function setFeedMode(mode) { feedMode = mode; document.getElementById("feed-pill-all").classList.toggle("active", mode === "all"); document.getElementById("feed-pill-following").classList.toggle("active", mode === "following"); loadPosts(); }
    function onSearchInput() { const q = document.getElementById("search-input").value.trim(); document.getElementById("search-clear-btn").style.display = q ? "inline-flex" : "none"; clearTimeout(searchTimer); if (!q) { document.getElementById("search-results").style.display = "none"; return; } searchTimer = setTimeout(() => runSearch(q), 220); }
    function clearSearch() { document.getElementById("search-input").value = ""; document.getElementById("search-clear-btn").style.display = "none"; document.getElementById("search-results").style.display = "none"; }
    async function runSearch(q) {
      const box = document.getElementById("search-results"); box.style.display = "block"; box.innerHTML = `<div class="card meta">Searching...</div>`;
      const uidParam = currentUser ? `&uid=${encodeURIComponent(currentUser.uid)}` : "";
      const resp = await fetch(`/api/search?q=${encodeURIComponent(q)}${uidParam}`);
      const data = await resp.json();
      const users = (data.users || []).filter((u) => !mutedUids.has(u.uid));
      const posts = (data.posts || []).filter((p) => !mutedUids.has(p.author_uid));
      for (const p of posts) cachedPostsById[p.id] = p;
      box.innerHTML = `<div class="card"><div class="meta"><strong>Pioneers</strong> (${users.length})</div>${users.map((u) => `<div class="comment-item row" style="cursor:pointer;" onclick="openUserProfile('${escapeHtml(u.username)}')"><strong>@${escapeHtml(u.username)}</strong><span class="badge">${Number(u.followers_count||0)} followers</span></div>`).join("") || `<div class="meta">None</div>`}<div class="meta" style="margin-top:10px;"><strong>Posts</strong> (${posts.length})</div>${posts.map((p) => `<div class="comment-item" style="cursor:pointer;" onclick="openPostDetail('${escapeHtml(p.repost_of || p.id)}')"><strong>@${escapeHtml(p.username)}</strong>: ${escapeHtml(p.body || p.orig_body || "[Repost]")}</div>`).join("") || `<div class="meta">None</div>`}</div>`;
    }

    function updateTierReportUI() {
      const tierCard = document.getElementById("demo-tier-card");
      const delCard = document.getElementById("delete-account-card");
      const lbl = document.getElementById("tier-current-label");
      if (tierCard) tierCard.style.display = appConfig.demoMode ? "block" : "none";
      if (lbl) lbl.textContent = currentUser?.plan_tier || "free";
      if (delCard) delCard.style.display = currentUser ? "block" : "none";
    }

    async function initApp() {
      buildProfileSelectors();
      try { if (window.Pi) window.Pi.init({ version: "2.0", sandbox: false }); const r = await fetch("/api/config"); const d = await r.json().catch(() => ({})); if (d.ok) appConfig = { ...appConfig, ...d }; } catch {}
      if (appConfig.demoMode) document.getElementById("demo-banner").style.display = "block";
      updateTierReportUI();
      const cached = localStorage.getItem("talkexpress_user");
      if (cached) { try { currentUser = JSON.parse(cached); updateAuthUI(); } catch {} }
      await Promise.all([loadPosts(), loadPredictions()]);
      if (currentUser) { loadDms(); loadMyProfilePosts(); }
      setStatus(currentUser ? `Signed in as @${currentUser.username}` : "Browsing as guest.");
      setInterval(() => { if (document.getElementById("tab-predictions").classList.contains("active")) loadPredictions(); }, 30000);
    }

    function updateAuthUI() {
      const btn = document.getElementById("auth-btn");
      const signoutBtn = document.getElementById("signout-btn");
      const myPostsCard = document.getElementById("my-posts-card");
      const isOutsidePi = !/PiBrowser/i.test(navigator.userAgent || "");

      if (currentUser) {
        btn.textContent = currentUser.display_name || ("@" + currentUser.username);
        if (signoutBtn) signoutBtn.style.display = "inline-flex";
        document.getElementById("demo-login-card").style.display = "none";
        if (myPostsCard) myPostsCard.style.display = "block";
      } else {
        btn.textContent = "Sign In";
        if (signoutBtn) signoutBtn.style.display = "none";
        document.getElementById("demo-login-card").style.display = (appConfig.demoMode && isOutsidePi) ? "block" : "none";
        document.getElementById("profile-edit").style.display = "none";
        if (myPostsCard) myPostsCard.style.display = "none";
      }
      updateTierReportUI();
      renderProfile();
    }

    function signOut() {
      currentUser = null;
      cachedDms = [];
      followedUids = new Set();
      bookmarkedPostIds = new Set();
      localStorage.removeItem("talkexpress_user");
      closePostDetailModal();
      closePostSheet();
      closeUserModal();
      closeQuoteModal();
      closeEditPostModal();
      closeShareModal();
      closeDeleteModal();
      updateAuthUI();
      updateDmBadges();
      renderDmsList();
      loadPosts();
      setStatus("Signed out.");
    }

    async function loginWithToken(accessToken) {
      const resp = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accessToken }) });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.ok) throw new Error(data.error || "Login failed");
      currentUser = data.user; localStorage.setItem("talkexpress_user", JSON.stringify(currentUser));
      updateAuthUI(); setStatus(`Signed in as @${currentUser.username}`); loadDms(); loadPosts(); loadMyProfilePosts();
    }
    async function signIn() {
      try {
        if (!window.Pi) { if (appConfig.demoMode) { document.getElementById("demo-login-card").style.display = "block"; return; } window.location.href = "https://minepi.com/pi-browser/"; return; }
        const auth = await window.Pi.authenticate(["username", "payments"], () => {});
        await loginWithToken(auth.accessToken);
      } catch (err) { setStatus(err?.message || "Sign-in cancelled."); }
    }
    async function demoSignIn() { const name = document.getElementById("demo-username").value.trim() || "DemoPioneer"; try { await loginWithToken("demo_" + name); } catch (err) { setStatus(err?.message || "Demo login failed"); } }

    function renderEmbeddedOriginal(p) {
      if (!p.orig_id) return "";
      return `<div class="quote-card" onclick="event.stopPropagation(); openUserProfile('${escapeHtml(p.orig_username || "")}')"><strong>${escapeHtml(p.orig_display_name || ("@" + (p.orig_username || "user")))}${countryFlag(p.orig_country)}</strong> <span class="meta">@${escapeHtml(p.orig_username || "")} · ${timeAgo(p.orig_created_at)}</span><div class="post-body" style="margin-bottom:0;">${escapeHtml(p.orig_body || "")}</div></div>`;
    }

    function renderPostCardHtml(p) {
      const primaryBadge = getUserBadges(p)[0];
      const displayName = p.display_name || ("@" + p.username);
      const myReacts = Array.isArray(p.my_reactions) ? p.my_reactions : [];
      const targetId = p.repost_of || p.id;
      const isRepost = Boolean(p.repost_of);
      const isPinned = Boolean(p.is_pinned || (p.pinned_post_id && p.pinned_post_id === p.id));
      const isSaved = Boolean(p.my_bookmarked) || bookmarkedPostIds.has(targetId);
      const bookmarksCount = Number(p.bookmarks_count || 0);
      const walletBtn = p.wallet_address ? `<button class="btn-dollar" onclick="event.stopPropagation(); copyWallet('${escapeHtml(p.wallet_address)}')">$</button>` : "";
      const linkHtml = p.link_url ? `<a class="link-chip" href="${escapeHtml(p.link_url)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()">↗ ${escapeHtml(p.link_url)}</a>` : "";
      const bodyHtml = isRepost ? renderEmbeddedOriginal(p) : `<div class="post-body">${escapeHtml(p.body)}</div>${p.quote_of ? renderEmbeddedOriginal(p) : ""}`;
      return `
        <div class="card">
          ${isPinned ? `<div class="repost-tag">📌 Pinned post</div>` : ""}
          ${isRepost ? `<div class="repost-tag">🔁 Reposted by @${escapeHtml(p.username)}</div>` : ""}
          <div class="row">
            <div class="user-head clickable-user" onclick="openUserProfile('${escapeHtml(p.username)}')">
              ${renderAvatarHtml(p)}
              <div><strong>${escapeHtml(displayName)}${countryFlag(p.country)}</strong> <span class="meta">@${escapeHtml(p.username)}</span>
                <div style="display:flex; gap:4px; flex-wrap:wrap; margin-top:3px;">${renderBadgeChip(primaryBadge)}<span class="badge ${trustClass(p.trust_score)}">Trust ${Number(p.trust_score ?? 50)}</span></div>
              </div>
            </div>
            <div class="row">${walletBtn}<button class="btn-secondary" onclick="event.stopPropagation(); openPostMoreSheet('${escapeHtml(p.id)}')">•••</button></div>
          </div>
          <div class="post-click-area" onclick="openPostDetail('${escapeHtml(targetId)}')">${bodyHtml}${linkHtml}<div class="meta" style="margin-top:4px;">${timeAgo(p.created_at)}${p.updated_at ? " · edited" : ""}</div></div>
          <div class="actions">
            <button class="btn-secondary ${myReacts.includes("fire") ? "active-react" : ""}" onclick="reactPost('${escapeHtml(targetId)}', 'fire')">🔥 ${Number(p.fires || 0)}</button>
            <button class="btn-secondary" onclick="openPostDetail('${escapeHtml(targetId)}')">💬 ${Number(p.comment_count || 0)}</button>
            <button class="btn-secondary ${p.my_reposted ? "active-react" : ""}" onclick="event.stopPropagation(); openRepostSheet('${escapeHtml(p.id)}')">🔁 ${Number(p.repost_count || 0)}</button>
            <button class="btn-secondary ${isSaved ? "active-react" : ""}" onclick="event.stopPropagation(); toggleBookmark('${escapeHtml(targetId)}')" title="Bookmark">📑 ${bookmarksCount}</button>
            <button class="btn-secondary ${myReacts.includes("dislike") ? "active-react" : ""}" onclick="reactPost('${escapeHtml(targetId)}', 'dislike')">👎 ${Number(p.dislikes || 0)}</button>
            <button class="btn-secondary ${myReacts.includes("flag") ? "active-react" : ""}" onclick="reactPost('${escapeHtml(targetId)}', 'flag')">🚩 ${Number(p.flags || 0)}</button>
            <span class="badge">👁 ${Number(p.views || 0)}</span>
            <button class="btn-secondary" onclick="openShareModal('${escapeHtml(targetId)}')">↗</button>
          </div>
          <div id="comments-${escapeHtml(p.id)}" class="comment-box"></div>
        </div>`;
    }

    async function loadPosts() {
      const list = document.getElementById("feed-list");
      try {
        const params = new URLSearchParams();
        if (feedMode === "following" && currentUser) params.set("feed", "following");
        if (currentUser) params.set("uid", currentUser.uid);
        const resp = await fetch("/api/posts" + (params.toString() ? `?${params}` : ""));
        const data = await resp.json();
        const posts = (data.posts || []).filter((p) => !mutedUids.has(p.author_uid));
        cachedPostsById = {}; followedUids = new Set(); bookmarkedPostIds = new Set();
        for (const p of posts) { cachedPostsById[p.id] = p; if (p.author_is_following) followedUids.add(p.author_uid); if (p.my_bookmarked) bookmarkedPostIds.add(p.repost_of || p.id); }
        list.innerHTML = posts.length ? posts.map((p) => renderPostCardHtml(p)).join("") : `<div class="card meta">No posts yet.</div>`;
        for (const postId of openCommentPosts) renderComments(postId, false);
      } catch { list.innerHTML = `<div class="card meta">Failed to load feed.</div>`; }
    }

    async function loadBookmarksTab() {
      const list = document.getElementById("bookmarks-list");
      if (!currentUser) { list.innerHTML = `<div class="meta">Sign in to view saved bookmarks.</div>`; return; }
      list.innerHTML = `<div class="meta">Loading bookmarks...</div>`;
      const resp = await fetch(`/api/bookmarks/${encodeURIComponent(currentUser.uid)}`);
      const data = await resp.json().catch(() => ({}));
      const posts = data.posts || [];
      bookmarkedPostIds = new Set(posts.map((p) => p.repost_of || p.id));
      for (const p of posts) cachedPostsById[p.id] = p;
      list.innerHTML = posts.length ? posts.map((p) => renderPostCardHtml(p)).join("") : `<div class="meta">No bookmarked posts yet. Tap 📑 on any post to bookmark it.</div>`;
    }

    async function toggleBookmark(postId) {
      if (!currentUser) return setStatus("Sign in to bookmark posts.");
      const resp = await fetch(`/api/posts/${encodeURIComponent(postId)}/bookmark`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: currentUser.uid }) });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.ok) return setStatus(data.error || "Bookmark failed.");
      currentUser.bookmarks_count = data.bookmarksCount; localStorage.setItem("talkexpress_user", JSON.stringify(currentUser));
      setStatus(data.bookmarked ? "Saved to bookmarks." : "Removed bookmark.");
      loadPosts(); renderProfile(); loadBookmarksTab();
      if (activeDetailPostId) openPostDetail(activeDetailPostId);
    }

    function getPostShareUrl(postId) { return `${window.location.origin}${window.location.pathname}?post=${encodeURIComponent(postId)}`; }
    async function copyPostLink(postId) { const url = getPostShareUrl(postId); try { await navigator.clipboard.writeText(url); setStatus("Post link copied."); } catch { setStatus("Link: " + url); } }
    async function openShareModal(postId) {
      const post = cachedPostsById[postId];
      const text = post?.repost_of ? (post.orig_body || "") : (post?.body || "Check out this post on Talkexpress");
      const author = post?.repost_of ? (post.orig_username || "") : (post?.username || "");
      const url = getPostShareUrl(postId);
      const shareText = author ? `@${author} on Talkexpress: ${text}` : text;
      document.getElementById("share-preview").innerHTML = `<strong>@${escapeHtml(author || "Talkexpress")}</strong><div class="post-body" style="margin-bottom:0;">${escapeHtml(text)}</div>`;
      const encText = encodeURIComponent(shareText), encUrl = encodeURIComponent(url);
      document.getElementById("share-sources").innerHTML = [
        { label: "📋 Copy Link", action: `copyPostLink('${escapeHtml(postId)}'); closeShareModal();` },
        { label: "💬 WhatsApp", href: `https://wa.me/?text=${encodeURIComponent(shareText + " " + url)}` },
        { label: "✈️ Telegram", href: `https://t.me/share/url?url=${encUrl}&text=${encText}` },
        { label: "𝕏 X / Twitter", href: `https://twitter.com/intent/tweet?text=${encText}&url=${encUrl}` }
      ].map((s) => s.href ? `<a class="btn-secondary" style="justify-content:center;padding:10px;" href="${s.href}" target="_blank" rel="noopener noreferrer">${s.label}</a>` : `<button class="btn-secondary" style="justify-content:center;padding:10px;" onclick="${s.action}">${s.label}</button>`).join("");
      document.getElementById("share-modal").classList.add("open");
    }
    function closeShareModal() { document.getElementById("share-modal").classList.remove("open"); }
    function openEditPostModal(postId) { const p = cachedPostsById[postId]; if (!p) return; editingPostId = postId; document.getElementById("edit-post-body").value = p.body || ""; document.getElementById("edit-post-link").value = p.link_url || ""; document.getElementById("edit-post-modal").classList.add("open"); }
    function closeEditPostModal() { editingPostId = null; document.getElementById("edit-post-modal").classList.remove("open"); }
    async function submitEditPost() {
      const resp = await fetch(`/api/posts/${encodeURIComponent(editingPostId)}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: currentUser.uid, body: document.getElementById("edit-post-body").value.trim(), linkUrl: document.getElementById("edit-post-link").value.trim() }) });
      const data = await resp.json().catch(() => ({})); if (!resp.ok || !data.ok) return setStatus(data.error || "Could not edit post.");
      closeEditPostModal(); loadPosts(); loadMyProfilePosts();
    }
    async function deletePost(postId) {
      if (!confirm("Delete this post?")) return;
      const resp = await fetch(`/api/posts/${encodeURIComponent(postId)}`, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: currentUser.uid }) });
      const data = await resp.json().catch(() => ({})); if (!resp.ok || !data.ok) return setStatus(data.error || "Could not delete post.");
      closePostDetailModal(); loadPosts(); loadBookmarksTab(); loadMyProfilePosts();
    }
    function muteUser(uid, username) { mutedUids.add(uid); setStatus(`Muted @${username}.`); loadPosts(); }
    async function repostPost(postId) {
      const r = await fetch(`/api/posts/${encodeURIComponent(postId)}/repost`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: currentUser.uid }) });
      const d = await r.json().catch(() => ({}));
      if (d.ok) { loadPosts(); loadBookmarksTab(); if (activeDetailPostId) openPostDetail(activeDetailPostId); }
    }
    function openQuoteModal(postId) { const t = cachedPostsById[postId]; pendingQuotePost = t?.repost_of ? { id: t.repost_of, body: t.orig_body, username: t.orig_username } : t; document.getElementById("quote-body").value = ""; document.getElementById("quote-preview").innerHTML = `<strong>@${escapeHtml(pendingQuotePost?.username || "")}</strong><div class="post-body">${escapeHtml(pendingQuotePost?.body || "")}</div>`; document.getElementById("quote-modal").classList.add("open"); }
    function closeQuoteModal() { pendingQuotePost = null; document.getElementById("quote-modal").classList.remove("open"); }
    async function submitQuotePost() { const r = await fetch("/api/posts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: currentUser.uid, body: document.getElementById("quote-body").value.trim(), quoteOf: pendingQuotePost.id }) }); const d = await r.json().catch(() => ({})); if (d.ok) { closeQuoteModal(); loadPosts(); } }

    async function loadMyProfilePosts() {
      const box = document.getElementById("my-posts-list");
      const heading = document.getElementById("my-posts-heading");
      if (!currentUser || !box) return;
      const resp = await fetch(`/api/users/${encodeURIComponent(currentUser.username)}?viewerUid=${encodeURIComponent(currentUser.uid)}`);
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.ok) return;
      const u = data.user;
      currentUser.posts_count = u.posts_count;
      currentUser.pinned_post_id = u.pinned_post_id;
      localStorage.setItem("talkexpress_user", JSON.stringify(currentUser));
      if (heading) heading.textContent = `Posts (${Number(u.posts_count || 0)})`;
      const posts = data.posts || [];
      for (const p of posts) cachedPostsById[p.id] = p;
      box.innerHTML = posts.length ? posts.map((p) => `
        <div class="comment-item" style="cursor:pointer;" onclick="openPostDetail('${escapeHtml(p.id)}')">
          <div class="row">
            <span class="meta">${p.is_pinned ? '<span class="badge pin-pill">📌 Pinned</span> · ' : ''}${timeAgo(p.created_at)} · 🔥 ${Number(p.fires || 0)} · 💬 ${Number(p.comment_count || 0)} · 🔁 ${Number(p.repost_count || 0)} · 📑 ${Number(p.bookmarks_count || 0)}</span>
            <button class="btn-secondary" onclick="event.stopPropagation(); togglePinPost('${escapeHtml(p.id)}')">${p.is_pinned ? "Unpin" : "Pin to Top"}</button>
          </div>
          <div style="margin-top:6px;">${escapeHtml(p.body || "[Repost]")}</div>
        </div>
      `).join("") : `<div class="meta">No posts yet.</div>`;
      renderProfile();
    }

    async function openUserProfile(username) {
      const clean = String(username || "").replace(/^@/, "").trim(); if (!clean) return;
      const modal = document.getElementById("user-modal"), body = document.getElementById("user-modal-body");
      body.innerHTML = `<div class="meta">Loading @${escapeHtml(clean)}...</div>`; modal.classList.add("open");
      const viewerParam = currentUser ? `?viewerUid=${encodeURIComponent(currentUser.uid)}` : "";
      const resp = await fetch(`/api/users/${encodeURIComponent(clean)}${viewerParam}`);
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.ok) { body.innerHTML = `<div class="meta">${escapeHtml(data.error || "Profile not found.")}</div>`; return; }
      const u = data.user, isMe = currentUser && currentUser.uid === u.uid;
      const isFollowingNow = followedUids.has(u.uid) || Boolean(u.is_following);
      const postsHtml = (data.posts || []).map((p) => `
        <div class="comment-item" style="cursor:pointer;" onclick="closeUserModal(); openPostDetail('${escapeHtml(p.id)}')">
          <div class="row">
            <span class="meta">${p.is_pinned ? '<span class="badge pin-pill">📌 Pinned</span> · ' : ''}${timeAgo(p.created_at)} · 🔥 ${Number(p.fires || 0)} · 💬 ${Number(p.comment_count || 0)} · 🔁 ${Number(p.repost_count || 0)} · 📑 ${Number(p.bookmarks_count || 0)}</span>
            ${isMe ? `<button class="btn-secondary" onclick="event.stopPropagation(); togglePinPost('${escapeHtml(p.id)}'); closeUserModal();">${p.is_pinned ? "Unpin" : "Pin"}</button>` : ""}
          </div>
          <div style="margin-top:4px;">${escapeHtml(p.body || "[Repost]")}</div>
        </div>
      `).join("") || `<div class="meta">No posts yet.</div>`;
      body.innerHTML = `
        <div class="row"><div class="user-head">${renderAvatarHtml(u, "lg")}<div><strong>${escapeHtml(u.display_name || u.username)}${countryFlag(u.country)}</strong><div class="meta">@${escapeHtml(u.username)}</div></div></div>
        <div class="row"><span class="badge ${trustClass(u.trust_score)}">Trust ${Number(u.trust_score ?? 50)}</span>${currentUser && !isMe ? `<button class="btn-secondary ${isFollowingNow ? "following" : ""}" onclick="toggleFollow('${escapeHtml(u.uid)}'); closeUserModal();">${isFollowingNow ? "Following" : "Follow"}</button>` : ""}</div></div>
        <div style="display:flex; gap:5px; flex-wrap:wrap; margin-top:10px;">${getUserBadges(u).map(renderBadgeChip).join(" ")}</div>
        <div class="stats-row"><span><strong>${Number(u.posts_count || 0)}</strong> Posts</span><span><strong>${Number(u.followers_count || 0)}</strong> Followers</span><span><strong>${Number(u.following_count || 0)}</strong> Following</span></div>
        <div class="post-body">${escapeHtml(u.bio || "No bio yet.")}</div>
        <div class="actions" style="margin-bottom:12px;">${u.wallet_address ? `<button class="btn-secondary" onclick="copyWallet('${escapeHtml(u.wallet_address)}')">📋 Copy Wallet</button>` : ""}<button class="btn-secondary" onclick="closeUserModal(); openDmWith('${escapeHtml(u.username)}')">DM</button></div>
        <div class="meta" style="margin-bottom:6px;">Posts (${Number(u.posts_count || 0)})</div>${postsHtml}
      `;
    }
    function closeUserModal() { document.getElementById("user-modal").classList.remove("open"); }
    function openDeleteModal() { if (currentUser) document.getElementById("delete-modal").classList.add("open"); }
    function closeDeleteModal() { document.getElementById("delete-modal").classList.remove("open"); }
    async function confirmDeleteAccount() {
      const r = await fetch(`/api/users/${encodeURIComponent(currentUser.uid)}`, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: currentUser.uid }) });
      const d = await r.json().catch(() => ({})); if (!r.ok || !d.ok) return setStatus(d.error || "Could not delete account.");
      currentUser = null; localStorage.removeItem("talkexpress_user"); closeDeleteModal(); updateAuthUI(); loadPosts(); loadDms();
    }
    async function reactPost(postId, kind) {
      if (!currentUser) return setStatus("Sign in to react.");
      const r = await fetch(`/api/posts/${encodeURIComponent(postId)}/react`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: currentUser.uid, kind }) });
      const d = await r.json().catch(() => ({}));
      if (d.ok) { loadPosts(); loadBookmarksTab(); loadMyProfilePosts(); if (activeDetailPostId) openPostDetail(activeDetailPostId); }
    }
    async function toggleComments(postId) { openPostDetail(postId); }
    async function renderComments(postId, showLoading) {
      const box = document.getElementById("comments-" + postId); if (!box) return; box.style.display = "block"; if (showLoading) box.innerHTML = `<div class="meta">Loading...</div>`;
      const r = await fetch(`/api/posts/${encodeURIComponent(postId)}/comments`); const d = await r.json().catch(() => ({})); const comments = d.comments || [];
      box.innerHTML = `${comments.map((c) => `<div class="comment-item"><strong>@${escapeHtml(c.username)}</strong>: ${escapeHtml(c.body)}</div>`).join("") || `<div class="meta">No comments yet.</div>`}<div class="row"><input id="cinput-${escapeHtml(postId)}" type="text" placeholder="Write a comment..." style="flex:1;margin:0;" /><button class="btn" onclick="sendComment('${escapeHtml(postId)}')">Reply</button></div>`;
    }
    async function sendComment(postId) { const input = document.getElementById("cinput-" + postId); const body = (input?.value || "").trim(); if (!body || !currentUser) return; const r = await fetch("/api/posts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: currentUser.uid, parentId: postId, body }) }); const d = await r.json().catch(() => ({})); if (d.ok) { input.value = ""; loadPosts(); } }
    async function toggleFollow(targetUid) {
      if (!currentUser) return setStatus("Sign in to follow users.");
      const prev = followedUids.has(targetUid), prevCnt = Number(currentUser.following_count || 0);
      if (prev) { followedUids.delete(targetUid); currentUser.following_count = Math.max(0, prevCnt - 1); } else { followedUids.add(targetUid); currentUser.following_count = prevCnt + 1; }
      localStorage.setItem("talkexpress_user", JSON.stringify(currentUser)); renderProfile();
      const r = await fetch(`/api/users/${encodeURIComponent(targetUid)}/follow`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ followerUid: currentUser.uid }) });
      const d = await r.json().catch(() => ({}));
      if (d.ok && typeof d.followingCount === "number") { currentUser.following_count = d.followingCount; localStorage.setItem("talkexpress_user", JSON.stringify(currentUser)); }
      renderProfile(); loadPosts();
    }
    async function createPost() {
      if (!currentUser) return setStatus("Please sign in first.");
      const body = document.getElementById("post-body").value.trim(), linkUrl = document.getElementById("post-link").value.trim();
      if (!body) return setStatus("Post cannot be empty.");
      const r = await fetch("/api/posts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: currentUser.uid, body, linkUrl }) });
      const d = await r.json().catch(() => ({})); if (!r.ok || !d.ok) return setStatus(d.error || "Could not post.");
      document.getElementById("post-body").value = ""; document.getElementById("post-link").value = "";
      setStatus("Post published."); loadPosts(); loadMyProfilePosts();
    }
    async function loadPredictions() {
      const list = document.getElementById("predictions-list");
      const uidParam = currentUser ? `?uid=${encodeURIComponent(currentUser.uid)}` : "";
      const r = await fetch("/api/predictions" + uidParam); const d = await r.json();
      const preds = d.predictions || [], counts = {}, myVotes = d.myVotes || {};
      for (const v of (d.votes || [])) { counts[v.prediction_id] = counts[v.prediction_id] || {}; counts[v.prediction_id][v.option_index] = v.cnt; }
      list.innerHTML = preds.length ? preds.map((pr) => {
        const opts = Array.isArray(pr.options) ? pr.options : [], pCounts = counts[pr.id] || {};
        const total = opts.reduce((a, _, i) => a + Number(pCounts[i] || 0), 0), myVote = myVotes[pr.id];
        const closed = pr.status !== "open" || Date.now() > Number(pr.closes_at), tLeft = closed ? "Ended" : formatTimeLeft(pr.closes_at);
        return `<div class="card"><div class="row"><strong>@${escapeHtml(pr.username)}</strong><div class="row"><span class="badge count-pill">${total} ${total === 1 ? "vote" : "votes"}</span><span class="badge">${escapeHtml(tLeft)}</span></div></div><div class="post-body"><strong>${escapeHtml(pr.question)}</strong></div>${opts.map((opt, idx) => { const v = Number(pCounts[idx] || 0), pct = total ? Math.round((v / total) * 100) : 0; return `<button class="opt-btn ${myVote === idx ? "voted" : ""}" ${closed || myVote !== undefined ? "disabled" : ""} onclick="votePrediction('${escapeHtml(pr.id)}', ${idx})"><span class="opt-bar" style="width:${pct}%"></span><span class="opt-label">${escapeHtml(opt)} ${myVote === idx ? "✓" : ""}</span><span class="opt-meta meta">${pct}% · ${v} votes</span></button>`; }).join("")}</div>`;
      }).join("") : `<div class="card meta">No predictions yet.</div>`;
    }
    async function createPrediction() {
      const question = document.getElementById("pred-question").value.trim().slice(0, 280);
      const options = [1,2,3,4].map((n) => document.getElementById(`pred-opt-${n}`).value.trim().slice(0, 25)).filter(Boolean);
      const r = await fetch("/api/predictions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: currentUser.uid, question, options, daysOpen: Number(document.getElementById("pred-days").value || 3) }) });
      const d = await r.json().catch(() => ({})); if (d.ok) { document.getElementById("pred-question").value = ""; loadPredictions(); }
    }
    async function votePrediction(predId, optionIndex) { const r = await fetch(`/api/predictions/${encodeURIComponent(predId)}/vote`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: currentUser.uid, optionIndex }) }); const d = await r.json().catch(() => ({})); if (d.ok) loadPredictions(); }
    function openDmWith(username) { document.getElementById("dm-to").value = username; switchTab("dms", document.querySelectorAll(".tab-btn")[2]); }
    function setDmFilter(mode) { dmFilter = mode; document.getElementById("dm-pill-threads").classList.toggle("active", mode === "threads"); document.getElementById("dm-pill-requests").classList.toggle("active", mode === "requests"); renderDmsList(); }
    function updateDmBadges() {
      if (!currentUser) return;
      const reqCount = cachedDms.filter((m) => m.recipient_uid === currentUser.uid && m.status === "request").length;
      for (const id of ["tab-dm-badge", "dm-req-count", "profile-dm-req-badge"]) { const el = document.getElementById(id); if (el) { el.textContent = String(reqCount); el.style.display = reqCount > 0 ? "inline-flex" : "none"; } }
    }
    function renderDmsList() {
      const list = document.getElementById("dms-list"); if (!currentUser) { list.innerHTML = `<div class="card meta">Sign in to view DMs.</div>`; return; }
      const reqs = cachedDms.filter((m) => m.recipient_uid === currentUser.uid && m.status === "request");
      if (dmFilter === "requests") { list.innerHTML = reqs.length ? reqs.map((m) => `<div class="card"><strong>From @${escapeHtml(m.sender_username)}</strong><div class="post-body">${escapeHtml(m.body)}</div><button class="btn" onclick="acceptDm('${escapeHtml(m.id)}')">Accept Request</button></div>`).join("") : `<div class="card meta">No pending DM requests.</div>`; return; }
      const threads = new Map();
      for (const m of cachedDms) { const peer = m.recipient_uid === currentUser.uid ? m.sender_username : m.recipient_username; const key = peer.toLowerCase(); if (!threads.has(key)) threads.set(key, { peer, messages: [] }); threads.get(key).messages.push(m); }
      list.innerHTML = threads.size ? Array.from(threads.values()).map((t) => `<div class="card"><strong>@${escapeHtml(t.peer)}</strong>${t.messages.slice(0, 4).reverse().map((m) => `<div class="comment-item" style="margin-top:6px;"><span class="meta">${m.sender_uid === currentUser.uid ? "You" : "@" + escapeHtml(t.peer)}</span><div>${escapeHtml(m.body)}</div></div>`).join("")}</div>`).join("") : `<div class="card meta">No direct messages yet.</div>`;
    }
    async function loadDms() { if (!currentUser) return renderDmsList(); const r = await fetch(`/api/dms/${encodeURIComponent(currentUser.uid)}`); const d = await r.json(); cachedDms = d.dms || []; updateDmBadges(); renderDmsList(); }
    async function sendDm() { const r = await fetch("/api/dms", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ senderUid: currentUser.uid, recipientUsername: document.getElementById("dm-to").value.trim(), body: document.getElementById("dm-body").value.trim() }) }); const d = await r.json().catch(() => ({})); if (d.ok) { document.getElementById("dm-body").value = ""; loadDms(); } }
    async function acceptDm(id) { await fetch(`/api/dms/${encodeURIComponent(id)}/accept`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: currentUser?.uid || "" }) }); loadDms(); }
    async function blockUser(targetUid, username) { const r = await fetch(`/api/users/${encodeURIComponent(targetUid)}/block`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ blockerUid: currentUser.uid, reason: "Blocked" }) }); const d = await r.json().catch(() => ({})); if (d.ok) { setStatus(`Blocked @${username}.`); loadPosts(); } }

    function renderProfile() {
      const box = document.getElementById("profile-summary");
      if (!currentUser) { box.innerHTML = `<div class="meta">Sign in to view your badges, Trust Score, followers, and donation wallet.</div>`; return; }
      const walletAddr = currentUser.wallet_address || "";
      const walletShort = walletAddr ? `${walletAddr.slice(0, 6)}...${walletAddr.slice(-4)}` : "Add Wallet";
      const reqCount = cachedDms.filter((m) => m.recipient_uid === currentUser.uid && m.status === "request").length;
      box.innerHTML = `
        <div class="row">
          <div class="user-head">${renderAvatarHtml(currentUser, "lg")}<div><strong>${escapeHtml(currentUser.display_name || currentUser.username)}${countryFlag(currentUser.country)}</strong><div class="meta">@${escapeHtml(currentUser.username)}</div></div></div>
          <div class="row">
            <span class="badge ${trustClass(currentUser.trust_score)}">Trust ${Number(currentUser.trust_score ?? 50)} / 100</span>
            <button class="btn-secondary" onclick="switchTab('dms', document.querySelectorAll('.tab-btn')[2])">✉️ DMs <span id="profile-dm-req-badge" class="badge count-pill" style="display:${reqCount > 0 ? "inline-flex" : "none"};">${reqCount}</span></button>
            <button class="btn-secondary" onclick="toggleProfileEdit(document.getElementById('profile-edit').style.display === 'none')">Edit Profile</button>
          </div>
        </div>
        <div style="display:flex; gap:5px; flex-wrap:wrap; margin-top:10px; align-items:center;">${getUserBadges(currentUser).map(renderBadgeChip).join(" ")} <button type="button" class="badge wallet-pill" onclick="${walletAddr ? `copyWallet('${escapeHtml(walletAddr)}')` : "toggleProfileEdit(true)"}">📋 ${escapeHtml(walletShort)}</button></div>
        <div class="stats-row">
          <span><strong>${Number(currentUser.posts_count || 0)}</strong> Posts</span>
          <span><strong>${Number(currentUser.followers_count || 0)}</strong> Followers</span>
          <span><strong>${Number(currentUser.following_count || 0)}</strong> Following</span>
          <span><strong>${Number(currentUser.bookmarks_count ?? bookmarkedPostIds.size)}</strong> Saved</span>
          <span>Tier: <strong>${escapeHtml(currentUser.plan_tier || "free")}</strong></span>
        </div>
        <div class="post-body">${escapeHtml(currentUser.bio || "No bio yet.")}</div>
      `;
      selectedAvatar = currentUser.avatar_id || "av_initials"; selectedBg = currentUser.avatar_bg || "bg_purple";
      document.getElementById("prof-display-name").value = currentUser.display_name || "";
      document.getElementById("prof-bio").value = currentUser.bio || "";
      document.getElementById("prof-wallet").value = currentUser.wallet_address || "";
      buildProfileSelectors();
    }

    async function saveProfile() {
      if (!currentUser || savingProfile) return; savingProfile = true;
      try {
        const r = await fetch("/api/profile", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: currentUser.uid, displayName: document.getElementById("prof-display-name").value.trim(), country: document.getElementById("prof-country").value, avatarId: selectedAvatar, avatarBg: selectedBg, bio: document.getElementById("prof-bio").value.trim(), walletAddress: document.getElementById("prof-wallet").value.trim() }) });
        const d = await r.json().catch(() => ({})); if (!r.ok || !d.ok) return setStatus(d.error || "Save failed.");
        currentUser = d.user; localStorage.setItem("talkexpress_user", JSON.stringify(currentUser));
        updateAuthUI(); toggleProfileEdit(false); loadPosts(); loadMyProfilePosts();
      } finally { savingProfile = false; }
    }
    async function setDemoTier(tier) {
      if (!currentUser) return setStatus("Sign in first to switch demo tier.");
      const r = await fetch("/api/demo/set-tier", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: currentUser.uid, tier }) });
      const d = await r.json().catch(() => ({}));
      if (d.ok) { currentUser = d.user; localStorage.setItem("talkexpress_user", JSON.stringify(currentUser)); updateTierReportUI(); renderProfile(); setStatus(`Tier switched to ${tier}.`); }
    }
    async function sendFeedback() { const msg = document.getElementById("fb-message").value.trim(); if (!msg) return; const r = await fetch("/api/feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: currentUser?.uid || null, message: msg }) }); const d = await r.json().catch(() => ({})); if (d.ok) { document.getElementById("fb-message").value = ""; setStatus("Feedback saved."); } }

    initApp();
  </script>
</body>
</html>
