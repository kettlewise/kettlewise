
/* Kettlewise for the web: state, storage, screens, workout player. The training logic lives in engine.js (a
   verified port of the Android engine); the demonstrations are drawn by figure.js from the same baked clips. */
(function () {
  'use strict';
  const KW = window.KW, Fig = window.KWFig;
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const DAY = 86400000;
  const todayEpoch = () => { const d = new Date(); return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / DAY); };
  const dateOf = (day, opts) => new Date(day * DAY).toLocaleDateString(undefined, Object.assign({ timeZone: 'UTC' }, opts || { weekday: 'short', day: 'numeric', month: 'short' }));
  const fmtTime = (s) => { s = Math.max(0, Math.round(s)); const m = Math.floor(s / 60); return m + ':' + String(s % 60).padStart(2, '0'); };
  const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');

  // ================================================================== icons
  const I = {
    bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8.5 8.2A3.5 3.5 0 0 1 12 4a3.5 3.5 0 0 1 3.5 4.2"/><path d="M6 9.5h12l-.4 1.2a7 7 0 1 1-11.2 0Z"/><path d="M8 20.5h8"/></svg>',
    today: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8.5 7.7A3.5 3.5 0 0 1 12 3.5a3.5 3.5 0 0 1 3.5 4.2"/><path d="M5.6 9h12.8l-.5 1.4a7.2 7.2 0 1 1-11.8 0Z"/></svg>',
    lib: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="4.5" r="2"/><path d="M12 7v6l-3 7M12 13l3 7M7 10l5-2 5 2"/></svg>',
    prog: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="4.5" width="17" height="16" rx="2.5"/><path d="M3.5 9.5h17M8 3v3M16 3v3M8 14h3M8 17h6"/></svg>',
    chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
    gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1Z"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.9l10.4-6.5a1 1 0 0 0 0-1.8L9.5 4.6A1 1 0 0 0 8 5.5Z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4.2" height="14" rx="1.2"/><rect x="13.8" y="5" width="4.2" height="14" rx="1.2"/></svg>',
    next: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M5 6.2v11.6a1 1 0 0 0 1.6.8l8-5.8a1 1 0 0 0 0-1.6l-8-5.8A1 1 0 0 0 5 6.2Z"/><rect x="16.5" y="5" width="2.6" height="14" rx="1.1"/></svg>',
    prev: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M19 6.2v11.6a1 1 0 0 1-1.6.8l-8-5.8a1 1 0 0 1 0-1.6l8-5.8A1 1 0 0 1 19 6.2Z"/><rect x="4.9" y="5" width="2.6" height="14" rx="1.1"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    chev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 6-6 6 6 6"/></svg>',
    swap: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/></svg>',
    down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7l7 7 4-4 7 7M21 11v6h-6"/></svg>',
    vol: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
    mute: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="m16 9 6 6M22 9l-6 6"/></svg>',
    shuffle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
  };

  // ================================================================== state
  const DEFAULT_SETTINGS = { voice: true, countdown: true, halfway: true, formCues: true, sounds: true, units: 'KG', quickRate: true, rhythm: 'FIRST_REPS', autoAdjust: true, theme: 'SYSTEM', guideSeen: false, reminderDays: [], todayFull: null, advancedTools: null, lastBackupDay: -1 };
  const blankState = () => ({
    version: 1, onboarded: false,
    profile: { name: '', age: 35, sex: 'UNSPECIFIED', heightCm: 175, weightKg: 75, experience: 'NEW', primaryGoal: 'STRENGTH', secondaryGoal: null, daysPerWeek: 3, preferredMinutes: 20, limitations: [], parqYes: [], medicalClearance: false, strength: 'NONE', otherDays: 0 },
    equipment: { bells: [], adjustable: false, adjustableCount: 1, adjustableSteps: [], extras: ['MAT'], space: 'NORMAL' },
    calibration: null, progress: {}, sessions: [], settings: Object.assign({}, DEFAULT_SETTINGS), learned: [], enrollment: null, plan: null,
    badges: {}, deloadUntilDay: -1, seen: [], active: null, customs: [], practiceTracks: [], testOut: [], passedTracks: [], ready: null, blocks: [], tests: [], sore: null, pain: [], verified: [], assessment: {}, updatedAt: 0,
  });
  let S = blankState();
  const ui = { lastPassed: [], soreNote: null, showAllPrograms: false, testTimer: null, tab: 'today', sheet: null, dialog: null, ob: 0, obDraft: null, player: null, summary: null, toast: null, libQuery: '', libPattern: 'ALL', libMine: true, loading: true, storage: 'local', storageNote: null };

  function normalize(st) {
    const b = blankState();
    const out = Object.assign(b, st || {});
    out.profile = Object.assign(b.profile, (st && st.profile) || {});
    out.equipment = Object.assign(blankState().equipment, (st && st.equipment) || {});
    out.settings = Object.assign({}, DEFAULT_SETTINGS, (st && st.settings) || {});
    out.sessions = (out.sessions || []).slice().sort((a, b2) => a.startedAt - b2.startedAt);
    return out;
  }


  // ================================================================== accounts: Supabase email-code sign-in + cloud copy
  const Cloud = {
    URL: 'https://sphinlkcklqfhlxhdbwi.supabase.co', KEY: 'sb_publishable_K1FW4ejWisxn7OaYXEHHLg_OJFdphHU', K: 'kettlewise.auth.v1', sess: null,
    read() { try { const j = localStorage.getItem(Cloud.K); Cloud.sess = j ? JSON.parse(j) : null; } catch (e) { Cloud.sess = null; } return Cloud.sess; },
    write(x) { Cloud.sess = x; try { if (x) localStorage.setItem(Cloud.K, JSON.stringify(x)); else localStorage.removeItem(Cloud.K); } catch (e) { /* blocked */ } },
    sessFrom(j) { return { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at || Math.floor(Date.now() / 1000) + (j.expires_in || 3600), user: { id: j.user.id, email: j.user.email } }; },
    async raw(path, o, token) {
      o = o || {};
      const h = Object.assign({ apikey: Cloud.KEY, Authorization: 'Bearer ' + (token || Cloud.KEY), 'Content-Type': 'application/json' }, o.headers || {});
      try { return await fetch(Cloud.URL + path, { method: o.method || 'GET', headers: h, body: o.body == null ? undefined : JSON.stringify(o.body) }); }
      catch (e) { throw { code: 'unavailable' }; }
    },
    // Sign-in is by a typed code only. A link carrying tokens could sign this browser into someone else's account and
    // upload this device's training to it, so tokens arriving in the address are ignored and wiped.
    dropLinkTokens() {
      if (/access_token=|refresh_token=/.test(location.hash || '')) { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* ignore */ } }
    },
    async refresh() {
      const s0 = Cloud.sess; if (!s0) throw { code: 'revoked' };
      const r = await Cloud.raw('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: s0.refresh_token } });
      if (r.ok) { Cloud.write(Cloud.sessFrom(await r.json())); return; }
      const body = await r.text().catch(() => '');
      // only a refused refresh token ends the sign-in; rate limits and server trouble are retried later
      if ([400, 401, 403].includes(r.status) && /refresh_token|invalid_grant|session_not_found|user_not_found|refresh token/i.test(body)) { Cloud.write(null); throw { code: 'revoked' }; }
      throw { code: 'unavailable' };
    },
    async token() { if (!Cloud.sess) throw { code: 'revoked' }; if (Cloud.sess.expires_at - 60 < Date.now() / 1000) await Cloud.refresh(); return Cloud.sess.access_token; },
    async rest(path, o) {
      let r = await Cloud.raw('/rest/v1' + path, o, await Cloud.token());
      if (r.status === 401) { await Cloud.refresh(); r = await Cloud.raw('/rest/v1' + path, o, Cloud.sess.access_token); }
      if (!r.ok) { let m = ''; try { m = (await r.json()).message || ''; } catch (e) { /* none */ } throw { code: r.status >= 500 ? 'unavailable' : 'error', status: r.status, message: m }; }
      const txt = await r.text(); if (!txt) return null;
      try { return JSON.parse(txt); } catch (e) { return null; }
    },
    async sendCode(email) {
      const back = /^https?:$/.test(location.protocol) ? '?redirect_to=' + encodeURIComponent(location.origin + location.pathname) : '';
      const r = await Cloud.raw('/auth/v1/otp' + back, { method: 'POST', body: { email, create_user: true } });
      if (r.ok) return;
      if (r.status === 429) throw new Error('Too many codes requested. Wait a few minutes and try again.');
      let m = ''; try { const j = await r.json(); m = j.msg || j.message || j.error_description || ''; } catch (e) { /* none */ }
      throw new Error(r.status >= 500 ? 'The sign-in service is not responding. Try again shortly.' : (m || 'Could not send the code.'));
    },
    async verify(email, token) {
      const r = await Cloud.raw('/auth/v1/verify', { method: 'POST', body: { type: 'email', email, token } });
      if (!r.ok) throw new Error(r.status >= 500 ? 'The sign-in service is not responding. Try again shortly.' : 'That code is wrong or has expired. Request a new one.');
      Cloud.write(Cloud.sessFrom(await r.json()));
    },
    async signOut() { try { if (Cloud.sess) await Cloud.raw('/auth/v1/logout', { method: 'POST' }, Cloud.sess.access_token); } catch (e) { /* offline: still sign out here */ } Cloud.write(null); },
    docRef(name) {
      const enc = encodeURIComponent(name);
      return {
        async get() { const rows = await Cloud.rest('/kw_docs?select=data&name=eq.' + enc + '&limit=1'); return { exists: rows.length > 0, data: () => rows[0].data }; },
        async set(obj) { await Cloud.rest('/kw_docs?on_conflict=user_id,name', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: [{ user_id: Cloud.sess.user.id, name, data: obj, updated_at: new Date().toISOString() }] }); },
        async delete() { await Cloud.rest('/kw_docs?name=eq.' + enc, { method: 'DELETE' }); },
        collection() {
          return {
            limit(n) { return { async get() { const rows = await Cloud.rest('/kw_docs?select=name,data&name=like.session:*&limit=' + n); return { docs: rows.map((r) => ({ id: r.name.slice(8), data: () => r.data })) }; } }; },
            doc(id) { return Cloud.docRef('session:' + id); },
          };
        },
      };
    },
    db() { return { doc: (path) => Cloud.docRef(path.split('/').pop()) }; },
  };
  // Session ids both sides had at the last sync: one the account no longer has was deleted in the other app.
  const SYNCED = 'kettlewise.synced.v1';
  function mergeStates(l, r) {
    if (!r) return l;
    let synced = null; try { synced = new Set(JSON.parse(localStorage.getItem(SYNCED) || 'null') || []); } catch (e) { synced = new Set(); }
    const remember = (st) => { try { localStorage.setItem(SYNCED, JSON.stringify((st.sessions || []).map((x) => x.id))); } catch (e) { /* storage blocked */ } return st; };
    if (!l || !l.onboarded) return remember(r);
    const remoteIds = new Set((r.sessions || []).map((x) => x.id));
    l = Object.assign({}, l, { sessions: (l.sessions || []).filter((x) => !(synced.has(x.id) && !remoteIds.has(x.id))) });
    const base = (r.updatedAt || 0) >= (l.updatedAt || 0) ? r : l, other = base === r ? l : r;
    const out = clone(base), seen = new Set((out.sessions || []).map((x) => x.id));
    out.sessions = (out.sessions || []).concat((other.sessions || []).filter((x) => !seen.has(x.id)));
    out.sessions.sort((a, b) => (a.startedAt || 0) - (b.startedAt || 0));
    // Earned in either app stays earned: badges (the earliest date wins) and skills.
    out.badges = Object.assign({}, other.badges || {}, base.badges || {});
    for (const [k, v] of Object.entries(other.badges || {})) if (out.badges[k] == null || v < out.badges[k]) out.badges[k] = v;
    for (const k of ['learned', 'passedTracks', 'seen']) out[k] = Array.from(new Set([].concat(base[k] || [], other[k] || [])));
    // What the coaching adapts to is combined, not replaced (mirrors CloudMerge.kt): pain reports and filmed sets in
    // full; bell tests, finished blocks, custom sessions and body logs by their identity; a deload from either app holds.
    for (const k of ['pain', 'verified']) { const m = new Map(); for (const x of [].concat(base[k] || [], other[k] || [])) m.set(JSON.stringify(x), x); out[k] = [...m.values()]; }
    for (const [k, key] of [['tests', ['testId', 'epochDay']], ['blocks', ['programId', 'startEpochDay']], ['customs', ['id']], ['body', ['epochDay']]]) {
      const m = new Map(); const id = (x) => key.map((f) => x[f]).join('|');
      for (const x of [].concat(base[k] || [], other[k] || [])) if (!m.has(id(x))) m.set(id(x), x);
      out[k] = [...m.values()].sort((a, b) => (a[key[key.length - 1]] || 0) - (b[key[key.length - 1]] || 0));
    }
    out.deloadUntilDay = Math.max(base.deloadUntilDay == null ? -1 : base.deloadUntilDay, other.deloadUntilDay == null ? -1 : other.deloadUntilDay);
    // Hard sessions split across the two apps trigger the deload one app alone would have.
    try { if (KW.Insights.fatigued(out) && !KW.Insights.fatigued(base) && !KW.Insights.fatigued(other) && out.deloadUntilDay < today()) out.deloadUntilDay = today() + 6; } catch (e) { /* partial state */ }
    return remember(reconcile(out));
  }

  // After the two apps' training is combined, count again over everything (mirrors Reconcile.kt): program position,
  // skill passes and badges. Ten sessions split across the phone and the web earn "Ten Down" as surely as ten in one.
  function reconcile(st) {
    st.practiceTracks = st.practiceTracks || []; st.testOut = st.testOut || []; st.passedTracks = st.passedTracks || []; st.learned = st.learned || []; st.badges = st.badges || {};
    const e = st.enrollment;
    if (e) {
      const done = (st.sessions || []).filter((x) => x.programId === e.programId && x.epochDay >= e.startEpochDay).length;
      if (done > (e.sessionsDone || 0)) st.enrollment = Object.assign({}, e, { sessionsDone: done });
    }
    const passed = KW.SkillTracks.newlyPassed(st), ids = passed.map((x) => x.id);
    if (ids.length) {
      st.passedTracks = st.passedTracks.concat(ids);
      for (const t of passed) if (t.skill && !st.learned.includes(t.skill)) st.learned.push(t.skill);
    }
    st.practiceTracks = st.practiceTracks.filter((x) => !st.passedTracks.includes(x)); st.testOut = st.testOut.filter((x) => !st.passedTracks.includes(x));
    const badges = KW.Insights.newBadges(st);
    for (const b of badges) st.badges[b.id] = Date.now();
    if (badges.length || ids.length) {
      st.updatedAt = Date.now();
      const names = badges.map((b) => b.title).concat(passed.map((t) => t.title));
      setTimeout(() => { try { toast('Earned with your training from both apps: ' + names.join(', ')); } catch (err) { /* page not ready */ } }, 800);
    }
    return st;
  }

  // ================================================================== storage: claude db (per person, private) + local cache
  const Store = {
    db: null, uid: null, base: null, timers: {}, busy: {}, again: {}, retries: {},
    LS: 'kettlewise.state.v1',
    readLocal() { try { const s = localStorage.getItem(Store.LS); return s ? JSON.parse(s) : null; } catch (e) { return null; } },
    writeLocal() { try { localStorage.setItem(Store.LS, JSON.stringify(S)); } catch (e) { /* storage full or blocked */ } },
    core() {
      const { progress, sessions, plan, active, ...rest } = S;
      return rest;
    },
    async connect() {
      if (!window.claude || !window.claude.use) {
        Cloud.dropLinkTokens();
        const cs = Cloud.read();
        if (cs && cs.user) { Store.db = Cloud.db(); Store.uid = cs.user.id; Store.base = 'data/users/' + cs.user.id; return 'cloud'; }
        return false;
      }
      try {
        const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
        if (!db || !user) return false;
        const uid = await user.id();
        if (!uid) return false;
        Store.db = db; Store.uid = uid; Store.base = 'data/users/' + uid;
        return true;
      } catch (e) { return false; }
    },
    ref(name) { return Store.db.doc(Store.base + '/' + name); },
    sessionsCol() { return Store.db.doc(Store.base + '/core').collection('sessions'); },
    async load() {
      const [core, prog, live, sess] = await Promise.all([
        Store.ref('core').get(), Store.ref('progress').get(), Store.ref('live').get(), Store.sessionsCol().limit(1000).get(),
      ]);
      if (!core.exists) return null;
      const st = clone(core.data());
      st.progress = prog.exists ? clone(prog.data()).map || {} : {};
      const lv = live.exists ? clone(live.data()) : {};
      st.plan = lv.plan || null; st.active = lv.active || null;
      st.sessions = sess.docs.map((d) => clone(d.data()));
      return st;
    },
    /** Debounced, one write at a time per document. */
    save(which, delay = 700) {
      Store.writeLocal();
      if (!Store.db) return;
      clearTimeout(Store.timers[which]);
      Store.timers[which] = setTimeout(() => Store.flush(which), delay);
    },
    async flush(which) {
      if (!Store.db) return;
      if (Store.busy[which]) { Store.again[which] = true; return; }
      Store.busy[which] = true;
      try {
        S.updatedAt = Date.now();
        if (which === 'core') await Store.ref('core').set(Store.core());
        else if (which === 'progress') await Store.ref('progress').set({ map: S.progress });
        else if (which === 'live') await Store.ref('live').set({ plan: S.plan, active: S.active });
        ui.storageNote = null; Store.retries[which] = 0;
      } catch (e) {
        if (e && e.code === 'quota_exceeded') ui.storageNote = 'Your training store is full. Export a backup in Settings.';
        else if (e && (e.code === 'revoked' || e.code === 'not_granted')) { Store.db = null; ui.storage = 'local'; if (e.code === 'revoked') ui.storageNote = 'You were signed out. Your training is still on this device; sign in again from Settings to keep syncing.'; }
        else if (e && e.code === 'unavailable') { const n = (Store.retries[which] = (Store.retries[which] || 0) + 1); setTimeout(() => Store.save(which, 0), Math.min(600000, 2000 * Math.pow(2, n - 1)) + Math.random() * 1000); } // waits longer after each failure, up to 10 minutes
        else if (e && e.code === 'error') ui.storageNote = 'Could not save to your account (' + (e.message || e.status) + '). Your training is safe on this device.';
      } finally {
        Store.busy[which] = false;
        if (Store.again[which]) { Store.again[which] = false; Store.flush(which); }
      }
    },
    async addSession(log) {
      Store.writeLocal();
      if (!Store.db) return;
      try { await Store.sessionsCol().doc(log.id).set(log); } catch (e) { if (e && e.code === 'unavailable') setTimeout(() => Store.addSession(log), 2000); }
    },
    async deleteSession(id) { if (Store.db) try { await Store.sessionsCol().doc(id).delete(); } catch (e) { /* ignore */ } },
    async replaceAll() {
      Store.writeLocal();
      if (!Store.db) return;
      await Store.flush('core'); await Store.flush('progress'); await Store.flush('live');
      try {
        const existing = await Store.sessionsCol().limit(1000).get();
        const keep = new Set(S.sessions.map((s) => s.id));
        for (const d of existing.docs) if (!keep.has(d.id)) await Store.sessionsCol().doc(d.id).delete();
        for (const s of S.sessions) await Store.sessionsCol().doc(s.id).set(s);
      } catch (e) { /* best effort */ }
    },
    saveAll() { Store.save('core', 0); Store.save('progress', 0); Store.save('live', 0); },
  };

  // ================================================================== domain helpers
  const today = () => todayEpoch();
  const units = () => S.settings.units;
  const W = (kg) => KW.UnitFmt.weight(kg, units());
  const exName = (id) => { const e = KW.find(id); return e ? e.name : id; };
  const MUSCLE = () => KW.D.muscleLabels;
  const doneToday = () => S.sessions.some((s) => s.epochDay === today());
  const planningState = () => KW.AppState.forDay(S, today());
  const doseText = (item, ex) => item.reps != null ? item.reps + ' reps' + (item.perSide ? ' each side' : '') : item.seconds != null ? item.seconds + ' s' : (item.note || '');
  const LENGTHS = [[15, 'Express', '20 min in total'], [20, '20 min work', 'about 25 min'], [25, '25 min work', 'about 30 min']];
  const lengthName = (m) => { const l = LENGTHS.find((x) => x[0] === KW.SessionLength.normalize(m)); return l[1] + (l[0] === 15 ? ' (20 min)' : ''); };
  const lengthSeg = (act, val) => '<div class="seg len" role="group">' + LENGTHS.map(([v, l, s]) => '<button data-act="' + act + '" data-v="' + v + '" aria-pressed="' + (KW.SessionLength.normalize(val) === v) + '"><b>' + l + '</b><span>' + s + '</span></button>').join('') + '</div>';
  const FOCUS = [['AUTO', 'Auto'], ['FULL', 'Full body'], ['LOWER', 'Lower'], ['UPPER_CORE', 'Upper & core'], ['CONDITIONING', 'Conditioning']];
  const GOALS = [['FAT_LOSS', 'Lose fat'], ['STRENGTH', 'Get stronger'], ['MUSCLE', 'Build muscle and shape'], ['CONDITIONING', 'Conditioning and endurance'], ['MOBILITY', 'Mobility and joint health'], ['SPORT', 'Support my sport']];
  const goalName = (g) => (GOALS.find((x) => x[0] === g) || [0, g])[1];
  const EXPERIENCE = [
    ['NEW', 'Never lifted a kettlebell', 'Start from scratch. Every movement is taught.'],
    ['MONTHS', 'Trained for a few months', 'You\'ve lifted before, but kettlebells are fairly new.'],
    ['COMFORTABLE', 'Comfortable with swings and goblet squats', 'You know the basics and want to build on them.'],
    ['ADVANCED', 'Years of experience', 'Snatches and get-ups are part of your routine.'],
  ];
  const STRENGTH = [
    ['NONE', 'I do not lift weights', 'New to strength training. Weights start light and build slowly.'],
    ['SOME', 'A little', 'Occasional workouts, or just starting out in the gym.'],
    ['REGULAR', 'Regular gym lifter', 'Machines or free weights a few times a week for a year or more.'],
    ['STRONG', 'Strong', 'Heavy squats, deadlifts and presses. Strength is ahead of kettlebell technique.'],
  ];
  const PATTERN_NAME = { HINGE: 'hinge', SQUAT: 'squat', LUNGE: 'lunge', PUSH: 'push', PULL: 'pull', CARRY: 'carry', ROTATION: 'rotation', CORE: 'core', FULL_BODY: 'full body', MOBILITY: 'mobility' };
  /** One sentence for each reason the coach gives for a programme. */
  function whyText(r) {
    const n = r.n;
    switch (r.why) {
      case 'GOAL_MATCH': return 'Matches your goal';
      case 'SECONDARY_GOAL': return 'Matches your second goal';
      case 'RELATED_GOAL': return 'Close to your goal';
      case 'OTHER_GOAL': return 'Trains a different goal';
      case 'START_HERE': return 'Start here: learn the six key movements first';
      case 'TOO_ADVANCED': return 'About ' + n + '% of the moves will be swapped for easier ones at your level';
      case 'MANY_LOCKED': return 'About ' + n + '% of the moves need skills you haven\'t unlocked yet';
      case 'DAYS_MATCH': return n + ' sessions a week, as you planned';
      case 'MORE_DAYS': return n + ' sessions a week, more than you planned';
      case 'FEWER_DAYS': return n + ' sessions a week, fewer than you planned';
      case 'MANY_EQUIPMENT_SWAPS': return 'About ' + n + '% of the moves don\'t suit your bells (a missing pair or too light)';
      case 'MANY_LIMITATION_SWAPS': return 'About ' + n + '% of the moves are swapped to protect your joints';
      case 'NEEDS_CLEARANCE': return 'Needs your doctor\'s clearance first';
      case 'LOW_RISK': return 'Safe while you wait for medical clearance';
      case 'JUST_FINISHED': return 'You finished this recently';
      case 'NEXT_STEP': return 'A good next step after Foundations';
      case 'COMPLEMENTS_GYM': return 'Balances your gym training with movements it usually leaves out.';
      case 'RECOVERY': return 'A lighter block to recover after a hard stretch.';
      case 'WEAK_AREA': return 'Builds your weakest area, ' + (PATTERN_NAME[KW.PATTERNS[n]] || '') + '.';
      case 'SKILL_NEXT': return 'Moves you toward your next kettlebell skill: ' + ((KW.D.trackInfo[n] || {}).title || '') + '.';
      case 'BUILDS_ON': return 'Continues from the block you just finished.';
      case 'BALANCES': return 'Trains your ' + (['chest, shoulders and triceps', 'back and biceps', 'legs and glutes', 'core'][n] || '') + ', which your last block left out.';
      default: return '';
    }
  }
  const emphasisFor = (p) => { const w = KW.Planner.weakest(KW.Planner.basis(S, today())); return w && KW.Planner.share(p, w) > 0 ? w : null; };
  const LIMITS = [['LOWER_BACK', 'Lower back'], ['KNEES', 'Knees'], ['SHOULDERS', 'Shoulders'], ['WRISTS', 'Wrists'], ['NECK', 'Neck'], ['PREGNANCY', 'Pregnant or postpartum'], ['HIGH_BP', 'High blood pressure'], ['RECENT_SURGERY', 'Recent surgery']];
  const PARQ = [
    'Has a doctor ever told you that you have a heart condition or high blood pressure?',
    'Do you feel pain in your chest at rest, during daily activities, or when you exercise?',
    'Do you lose balance from dizziness, or have you lost consciousness in the last 12 months?',
    'Have you been diagnosed with another chronic medical condition?',
    'Are you taking prescribed medication for a chronic medical condition?',
    'Do you have a bone, joint or soft-tissue problem that more activity could make worse?',
    'Has a doctor said you should only exercise under medical supervision?',
  ];
  const EXTRAS = [['MAT', 'Mat'], ['BENCH', 'Bench'], ['PULLUP_BAR', 'Pull-up bar'], ['BANDS', 'Bands']];
  const SPACE = [['TIGHT', 'Tight'], ['NORMAL', 'Normal'], ['OUTDOORS', 'Outdoors']];
  const PATTERNS = [['ALL', 'All'], ['HINGE', 'Hinge'], ['SQUAT', 'Squat'], ['LUNGE', 'Lunge'], ['PUSH', 'Push'], ['PULL', 'Pull'], ['CARRY', 'Carry'], ['CORE', 'Core'], ['ROTATION', 'Rotation'], ['FULL_BODY', 'Full body'], ['MOBILITY', 'Mobility']];
  const SKILLS = [['SWING', 'Swing', 'The hinge at speed. Unlocks every swing.'], ['CLEAN', 'Clean', 'The bell to the rack without banging the forearm.'], ['SNATCH', 'Snatch', 'Floor to overhead in one move. Needs a solid swing and press.'], ['GETUP', 'Turkish get-up', 'Floor to standing under a bell, step by step.']];

  function kindColor(seg, plan) {
    if (seg.kind === 'REST') return 'var(--rest)';
    if (seg.kind === 'TRANSITION') return 'var(--setup)';
    const b = plan.blocks.find((bl) => bl.segments.includes(seg));
    if (b && (b.format === 'WARMUP' || b.format === 'COOLDOWN')) return 'var(--warm)';
    return 'var(--work)';
  }
  const blockColor = (b) => b.format === 'WARMUP' || b.format === 'COOLDOWN' ? 'var(--warm)' : 'var(--work)';

  // ================================================================== plan actions
  function generate(opt) {
    opt = Object.assign({ minutes: S.profile.preferredMinutes }, opt || {});
    try {
      if (opt.presetId && opt.presetId.startsWith(KW.Recipes.PREFIX)) {
        const r = KW.Recipes.byId(opt.presetId.slice(KW.Recipes.PREFIX.length));
        const p = r ? KW.Recipes.build(planningState(), r, today()) : null;
        if (p) S.plan = p;
      } else S.plan = KW.Gen.generate(planningState(), opt, today());
    } catch (e) { console.warn('generate failed', e); }
    Store.save('live');
  }
  function ensurePlan() {
    if (!S.onboarded || S.active) return;
    if ((S.plan == null && !doneToday()) || (S.plan != null && S.plan.epochDay !== today())) generate({ minutes: S.profile.preferredMinutes });
  }
  function refreshPlan() {
    if (S.active || !S.plan) return;
    const p = S.plan;
    generate({ minutes: p.minutes, focus: p.focus, intensity: p.intensity, presetId: p.presetId });
  }
  const planOpt = { minutes: null, focus: 'AUTO', intensity: null };

  // ================================================================== cues (voice, beeps, vibration)
  const Cues = {
    ac: null, voice: null,
    unlock() {
      try { if (!Cues.ac) Cues.ac = new (window.AudioContext || window.webkitAudioContext)(); if (Cues.ac.state === 'suspended') Cues.ac.resume(); } catch (e) { /* no audio */ }
      try {
        if (window.speechSynthesis) {
          const vs = speechSynthesis.getVoices();
          Cues.voice = window.KW_LANG === 'es'
            ? (vs.find((v) => /es[-_]ES/i.test(v.lang)) || vs.find((v) => /^es/i.test(v.lang)) || null)
            : (vs.find((v) => /en[-_]GB/i.test(v.lang)) || vs.find((v) => /^en/i.test(v.lang)) || null);
          const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u);
        }
      } catch (e) { /* no speech */ }
    },
    speak(text, flush = true) {
      if (!S.settings.voice || !window.speechSynthesis || !text) return;
      try {
        if (flush) speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(window.KWT ? window.KWT(text) : text);
        if (Cues.voice) u.voice = Cues.voice;
        u.lang = Cues.voice ? Cues.voice.lang : (window.KW_LANG === 'es' ? 'es-ES' : 'en-GB'); u.rate = 1.05;
        speechSynthesis.speak(u);
      } catch (e) { /* ignore */ }
    },
    beep(long) {
      if (!S.settings.sounds || !Cues.ac) return;
      try {
        const ac = Cues.ac, o = ac.createOscillator(), g = ac.createGain();
        o.type = 'sine'; o.frequency.value = long ? 880 : 660;
        const t = ac.currentTime, d = long ? 0.35 : 0.12;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
        o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d + 0.02);
      } catch (e) { /* ignore */ }
    },
    buzz(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) { /* ignore */ } },
    weightWords(kg) {
      if (kg == null) return '';
      const u = units(); const v = KW.UnitFmt.fromKg(kg, u);
      const n = u === 'KG' && v % 1 !== 0 ? v.toFixed(1) : String(Math.round(v));
      return ', ' + n + ' ' + (u === 'KG' ? 'kilos' : (window.KW_LANG === 'es' ? 'libras' : 'pounds'));
    },
    segmentStart(plan, segs, index, first, quiet) {
      const seg = segs[index];
      if (seg.kind === 'WORK' || seg.kind === 'CIRCUIT') { Cues.beep(true); Cues.buzz([120, 80, 120]); }
      else if (seg.kind === 'REST') { Cues.beep(false); Cues.buzz([300]); }
      else Cues.buzz([60]);
      if (quiet) return;
      const it = seg.items[0]; const ex = it ? KW.find(it.exId) : null;
      let text = '';
      const es = window.KW_LANG === 'es', T = (x) => (window.KWT ? window.KWT(x) : x);
      if (seg.kind === 'WORK') {
        if (seg.items.length > 1) text = (es ? '¡Ya! ' : 'Go. ') + T(seg.label) + '. ' + seg.items.map((x) => (x.reps != null ? x.reps : '') + ' ' + exName(x.exId)).join(es ? ', después ' : ', then ');
        else if (ex) {
          text = ex.name + (it.reps != null ? ', ' + it.reps + (es ? ' repeticiones' : ' reps') : '') + (it.perSide && it.reps != null ? (es ? ' por lado' : ' each side') : '') + Cues.weightWords(Player.kgOf(it));
          if (S.settings.formCues && first) text += '. ' + T(ex.cues[0]);
        }
      } else if (seg.kind === 'CIRCUIT') text = T(seg.label) + (es ? '. ¡Ya!' : '. Go.');
      else if (seg.kind === 'REST') {
        const nx = segs.slice(index + 1).find((s) => s.kind === 'WORK' || s.kind === 'CIRCUIT');
        const nn = nx && nx.items[0] ? exName(nx.items[0].exId) : null;
        text = es ? 'Descanso de ' + seg.seconds + ' segundos' + (nn ? '. Después, ' + nn : '') : 'Rest ' + seg.seconds + ' seconds' + (nn ? '. Next, ' + nn : '');
      } else text = T(seg.cue || 'Get ready');
      Cues.speak(text);
    },
  };

  // ================================================================== session engine (port of SessionEngine.kt)
  const RHYTHM_START_MS = 4000, RHYTHM_LEAD_MS = 300;
  const Player = {
    u: null, timer: null, segEndAt: 0, lastTick: 0, halfway: false, lastCount: 99, spoken: new Set(), lastRhythm: -1, wake: null,
    now: () => performance.now(),
    segs() { return KW.segmentsOf(Player.u.plan); },
    seg() { return Player.segs()[Player.u.index]; },
    kgOf(item) { const u = Player.u; return u && u.kgOverride[item.exId] != null ? u.kgOverride[item.exId] : item.kg; },
    start(plan) {
      Player.spoken = new Set();
      const segs = KW.segmentsOf(plan);
      Player.u = { plan, index: 0, remainingMs: segs[0].seconds * 1000, running: false, finished: false, elapsedMs: 0, startedAt: Date.now(),
        segDone: segs.map(() => 0), rpe: {}, kgOverride: {}, tooHard: [], circuitRounds: {}, extraMs: 0, setRpe: {} };
      Player.begin(0, true);
      Player.resume();
    },
    restore(a) {
      Player.spoken = new Set();
      Player.u = Object.assign({ rpe: {}, kgOverride: {}, tooHard: [], circuitRounds: {}, setRpe: {}, extraMs: 0 }, {
        plan: a.plan, index: a.segIndex, remainingMs: a.segRemainingMs, running: false, finished: false, elapsedMs: a.elapsedMs, startedAt: a.startedAt,
        segDone: a.segDone && a.segDone.length ? a.segDone : KW.segmentsOf(a.plan).map(() => 0), rpe: a.rpe || {}, kgOverride: a.kgOverride || {},
        tooHard: a.tooHard || [], circuitRounds: a.circuitRounds || {}, setRpe: a.setRpe || {},
      });
      Player.segEndAt = Player.now() + a.segRemainingMs;
    },
    snapshot() {
      const u = Player.u; if (!u || u.finished) return null;
      return { plan: u.plan, segIndex: u.index, segRemainingMs: Math.round(u.remainingMs), elapsedMs: Math.round(u.elapsedMs), startedAt: u.startedAt, segDone: u.segDone,
        rpe: u.rpe, kgOverride: u.kgOverride, swaps: {}, tooHard: u.tooHard, circuitRounds: u.circuitRounds, setRpe: u.setRpe, counted: {} };
    },
    persist() { S.active = Player.snapshot(); Store.save('live', 400); },
    begin(i, fresh, carry) {
      const u = Player.u, segs = Player.segs(), seg = segs[i];
      Player.halfway = false; Player.lastCount = 99; Player.lastRhythm = -1;
      const ms = seg.seconds * 1000;
      // after the screen was locked, carry the overshoot into the next segment so the session clock stays true
      Player.segEndAt = (carry != null ? carry : Player.now()) + ms;
      u.index = i; u.remainingMs = Math.max(0, Player.segEndAt - Player.now());
      const exId = seg.items[0] ? seg.items[0].exId : null;
      let first = false;
      if (seg.kind === 'WORK' && exId && !Player.spoken.has(exId)) { Player.spoken.add(exId); first = true; }
      const late = carry != null && Player.now() - carry > 2500;
      if (fresh || u.running) Cues.segmentStart(u.plan, segs, i, first, late);
      Player.persist();
      Views.renderPlayer(true);
    },
    resume() {
      const u = Player.u; if (!u || u.finished || u.running) return;
      Player.segEndAt = Player.now() + u.remainingMs; Player.lastTick = Player.now();
      u.running = true;
      clearInterval(Player.timer); Player.timer = setInterval(Player.tick, 100);
      Player.wakeLock(true);
      Player.persist(); Views.renderPlayer(true);
    },
    pause() {
      const u = Player.u; if (!u || !u.running) return;
      Player.tick(); clearInterval(Player.timer);
      u.running = false; u.remainingMs = Math.max(0, Player.segEndAt - Player.now());
      Player.persist(); Views.renderPlayer(true);
    },
    toggle() { if (Player.u.running) Player.pause(); else { Cues.unlock(); Player.resume(); } },
    tick() {
      const u = Player.u; if (!u || !u.running) return;
      const now = Player.now();
      const rem = Math.max(0, Player.segEndAt - now);
      u.elapsedMs += now - Player.lastTick; Player.lastTick = now;
      u.remainingMs = rem;
      const seg = Player.seg();
      const secLeft = Math.floor((rem + 999) / 1000);
      const behind = Player.segEndAt < now - 1500;
      if (!Player.halfway && seg.seconds >= 30 && (seg.kind === 'WORK' || seg.kind === 'CIRCUIT') && rem <= seg.seconds * 500) {
        Player.halfway = true;
        if (S.settings.halfway && !behind) {
          const it = seg.items[0];
          Cues.speak(seg.items.length === 1 && it.perSide && it.reps == null ? 'Halfway. Switch sides.' : 'Halfway.'); Cues.buzz([80]);
        }
      }
      if (secLeft >= 1 && secLeft <= 3 && secLeft < Player.lastCount) {
        Player.lastCount = secLeft;
        if (S.settings.countdown && !behind) { Cues.beep(false); Cues.speak(String(secLeft)); }
      }
      if (!behind) Player.rhythmTick(seg, seg.seconds * 1000 - rem, rem);
      if (rem <= 0) Player.complete(1, Player.segEndAt);
      else Views.renderPlayer(false);
    },
    complete(fraction, carry) {
      const u = Player.u, segs = Player.segs();
      u.segDone[u.index] = Math.max(u.segDone[u.index], fraction);
      if (u.index + 1 >= segs.length) {
        clearInterval(Player.timer);
        u.finished = true; u.running = false; u.remainingMs = 0;
        Cues.beep(true); Cues.buzz([200, 100, 200, 100, 400]); Cues.speak('Session complete. Great work.');
        Player.wakeLock(false);
        Actions.toSummary();
      } else Player.begin(u.index + 1, false, carry);
    },
    skip() {
      const u = Player.u, seg = Player.seg();
      const frac = seg.kind === 'CIRCUIT' ? ((u.circuitRounds[u.index] || 0) > 0 ? 1 : 0) : Math.max(0, Math.min(1, 1 - u.remainingMs / (seg.seconds * 1000)));
      const wasRunning = u.running;
      Player.complete(frac);
      if (!wasRunning && Player.u && !Player.u.finished) { Player.u.running = false; Player.u.remainingMs = Player.seg().seconds * 1000; Views.renderPlayer(true); }
    },
    previous() {
      const u = Player.u; if (u.index === 0) return;
      const was = u.running;
      Player.begin(u.index - 1, true);
      if (!was) { u.running = false; u.remainingMs = Player.seg().seconds * 1000; Views.renderPlayer(true); }
    },
    extend(s = 15) { const u = Player.u; Player.segEndAt += s * 1000; u.remainingMs += s * 1000; u.extraMs += s * 1000; Views.renderPlayer(true); },
    addRound(d) { const u = Player.u; u.circuitRounds[u.index] = Math.max(0, (u.circuitRounds[u.index] || 0) + d); Player.persist(); Views.renderPlayer(true); },
    setIndices(plan, exId) { const out = []; KW.segmentsOf(plan).forEach((s, i) => { if (s.kind === 'WORK' && s.items.length === 1 && s.items[0].exId === exId) out.push(i); }); return out; },
    rhythmTick(seg, elapsedMs, remainingMs) {
      const mode = S.settings.rhythm;
      if (mode === 'OFF' || seg.kind !== 'WORK' || seg.items.length !== 1 || remainingMs < 4000) return;
      const clip = Views.clipFor(seg.items[0].exId); if (!clip || !clip.rhythm.length) return;
      const cycleMs = Math.max(500, Math.floor(clip.cycle * 1000));
      const t = elapsedMs - RHYTHM_START_MS + RHYTHM_LEAD_MS;
      if (t < 0) { Player.lastRhythm = t; return; }
      const from = Player.lastRhythm; Player.lastRhythm = t;
      if (from < 0 && t > 400) return;
      for (const ev of clip.rhythm) {
        const off = Math.floor(ev.phase * cycleMs);
        const k = Math.floor((t - off) / cycleMs);
        if (k < 0) continue;
        const at = off + k * cycleMs;
        if (at > from && at <= t) {
          if (mode === 'FIRST_REPS' && k >= 3) continue;
          if (window.speechSynthesis && speechSynthesis.speaking) continue;
          Cues.speak(window.KW_LANG === 'es' ? ev.es : ev.en);
        }
      }
    },
    rhythmPhase() {
      const u = Player.u; if (!u || S.settings.rhythm === 'OFF') return null;
      const seg = Player.seg(); if (seg.kind !== 'WORK' || seg.items.length !== 1) return null;
      const clip = Views.clipFor(seg.items[0].exId); if (!clip || !clip.rhythm.length) return null;
      const segElapsed = seg.seconds * 1000 - u.remainingMs;
      const t = (segElapsed - RHYTHM_START_MS) / (clip.cycle * 1000);
      return t - Math.floor(t);
    },
    finishNow() {
      clearInterval(Player.timer);
      const u = Player.u; const seg = Player.seg();
      if (seg.kind !== 'CIRCUIT') u.segDone[u.index] = Math.max(u.segDone[u.index], Math.max(0, Math.min(1, 1 - u.remainingMs / (seg.seconds * 1000))));
      else if ((u.circuitRounds[u.index] || 0) > 0) u.segDone[u.index] = 1;
      u.finished = true; u.running = false;
      Player.wakeLock(false);
    },
    async wakeLock(on) {
      try {
        if (on && 'wakeLock' in navigator) { if (!Player.wake) Player.wake = await navigator.wakeLock.request('screen'); }
        else if (!on && Player.wake) { await Player.wake.release(); Player.wake = null; }
      } catch (e) { Player.wake = null; }
    },
  };
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && Player.u && Player.u.running) { Player.wake = null; Player.wakeLock(true); Player.tick(); }
    if (document.visibilityState === 'hidden' && Player.u && !Player.u.finished) Player.persist();
    if (document.visibilityState === 'visible') pullAccount();
  });
  setInterval(() => { if (document.visibilityState === 'visible') pullAccount(); }, 5 * 60 * 1000);

  // Signed in, pick up what was done in the other app (the phone) and plan today's session again from everything.
  let pulling = false, lastPull = 0;
  async function pullAccount() {
    if (pulling || ui.storage !== 'cloud' || !S || !S.onboarded || (Player.u && !Player.u.finished) || Date.now() - lastPull < 60000) return;
    pulling = true; lastPull = Date.now();
    try {
      const remote = await Store.load();
      if (remote) {
        const before = JSON.stringify([S.sessions.length, S.updatedAt, S.badges, S.enrollment, S.deloadUntilDay]);
        S = normalize(mergeStates(normalize(S), normalize(remote)));
        if (JSON.stringify([S.sessions.length, S.updatedAt, S.badges, S.enrollment, S.deloadUntilDay]) !== before) { refreshPlan(); await Store.replaceAll(); render(); }
      }
    } catch (e) { /* offline: try again next time */ } finally { pulling = false; }
  }

  // ================================================================== actions
  const Actions = {
    startSession() {
      if (!S.plan) return;
      Cues.unlock();
      ui.sheet = null;
      Player.start(clone(S.plan));
      ui.player = true;
      render();
    },
    resumeSession() {
      Cues.unlock();
      Player.restore(S.active); ui.player = true; render();
    },
    toSummary() {
      const u = Player.u;
      const sum = KW.Insights.summarize(u.plan, u.segDone, u.rpe, u.kgOverride, u.tooHard, u.circuitRounds, S.profile.weightKg, u.setRpe, {});
      const prs = KW.Insights.prs(S, sum.results, units());
      const fb = {};
      for (const r of sum.results) {
        const comp = r.skipped ? 0 : r.completion >= KW.f32(0.95) ? 1 : r.completion >= KW.f32(0.7) ? 0.85 : 0.5;
        fb[r.exId] = { rpe: u.rpe[r.exId] != null ? u.rpe[r.exId] : r.tooHard ? 9 : 7, completion: comp };
      }
      const workSec = KW.segmentsOf(u.plan).reduce((a, sg, i) => a + sg.seconds * (u.segDone[i] || 0), 0);
      ui.summary = { workSec, plan: u.plan, sum, prs, elapsedSec: Math.round(u.elapsedMs / 1000), startedAt: u.startedAt, completed: KW.segmentsOf(u.plan).every((s, i) => u.segDone[i] >= 0.999 || u.plan.blocks.some((b) => b.format === 'COOLDOWN' && b.segments.includes(s))), fb, sessionRpe: 7 };
      ui.player = null;
      S.active = null; Store.save('live', 0);
      render(); window.scrollTo(0, 0);
    },
    endEarly() { Player.finishNow(); Actions.toSummary(); },
    saveSession() {
      const data = ui.summary; if (!data) return;
      const st = S; const t = today();
      const results = data.sum.results.map((r) => {
        const f = data.fb[r.exId]; if (!f) return r;
        return Object.assign({}, r, { rpe: f.rpe, completion: KW.f32(f.completion), skipped: f.completion <= 0, doneReps: Math.trunc(r.prescribedReps * f.completion) });
      });
      const progress = Object.assign({}, st.progress);
      for (const r of results) {
        const ex = KW.find(r.exId); if (!ex) continue;
        const np = KW.WE.applyFeedback(progress[r.exId], ex, r, KW.Equip.loads(st.equipment, KW.needsBells(ex)), t, units());
        np.history = np.history.slice(-24);
        progress[r.exId] = np;
      }
      const volume = results.reduce((a, r) => a + (r.kg || 0) * r.doneReps * (KW.isDouble(KW.get(r.exId)) ? 2 : 1), 0);
      const log = {
        id: 's-' + Date.now(), startedAt: data.startedAt, epochDay: t, title: data.plan.title, plannedSeconds: KW.planTotal(data.plan), elapsedSeconds: data.elapsedSec,
        completed: data.completed || results.every((r) => r.completion >= KW.f32(0.75)), calories: summaryEnergy(data).kcal, volumeKg: volume, results, sessionRpe: data.sessionRpe,
        avgHr: null, maxHr: null, formats: data.plan.blocks.map((b) => b.format), deload: data.plan.deload, prs: data.prs, programId: data.plan.programId, focus: data.plan.focus,
        programDay: data.plan.programDay, customId: data.plan.customId,
      };
      S.progress = progress;
      S.sessions = S.sessions.concat([log]);
      S.active = null; S.plan = null;
      if (S.enrollment && S.enrollment.programId === data.plan.programId) S.enrollment = Object.assign({}, S.enrollment, { sessionsDone: S.enrollment.sessionsDone + 1 });
      S.seen = Array.from(new Set(S.seen.concat(KW.allIds(data.plan))));
      if (KW.Insights.fatigued(S)) S.deloadUntilDay = t + 6;
      const passed = KW.SkillTracks.newlyPassed(S);
      const failedTests = KW.SkillTracks.failedTestOuts(S, log);
      if (passed.length) {
        const ids = passed.map((x) => x.id);
        S.passedTracks = S.passedTracks.concat(ids); S.practiceTracks = S.practiceTracks.filter((x) => !ids.includes(x)); S.testOut = S.testOut.filter((x) => !ids.includes(x));
        S.learned = S.learned.concat(passed.map((x) => x.skill).filter(Boolean));
      }
      if (failedTests.length) {
        const ids = failedTests.map((x) => x.id);
        S.testOut = S.testOut.filter((x) => !ids.includes(x)); S.practiceTracks = S.practiceTracks.concat(ids.filter((x) => !S.practiceTracks.includes(x)));
      }
      ui.lastPassed = passed.map((x) => x.id);
      const badges = KW.Insights.newBadges(S);
      for (const b of badges) S.badges[b.id] = Date.now();
      ui.summary = null;
      Store.addSession(log); Store.saveAll();
      ui.tab = 'today'; render(); window.scrollTo(0, 0);
      const msg = passed.length ? 'Saved. Skill passed: ' + passed.map((x) => x.title).join(', ') + '.' : failedTests.length ? 'Saved. The test-out fell short, so it is now practice towards the full bar.' : badges.length ? 'Saved. New badge: ' + badges.map((b) => b.title).join(', ') + '.' : data.prs.length ? 'Saved. ' + data.prs[0] + '.' : 'Saved. Your next session adapts to how this one went.';
      toast(msg);
    },
    discardSession() { ui.summary = null; S.active = null; Store.save('live', 0); ui.tab = 'today'; render(); },
    practiseTrack(id) {
      const t = KW.SkillTracks.byId(id); if (!t) return;
      if (!S.practiceTracks.includes(id)) S.practiceTracks = S.practiceTracks.concat([id]);
      const lesson = KW.SkillTracks.lessonSteps(id);
      generate({ minutes: S.profile.preferredMinutes, preferred: Array.from(new Set(lesson.concat([t.testExercise]))) });
      Store.saveAll();
    },
    testTrack(id) {
      const t = KW.SkillTracks.byId(id); if (!t) return;
      generate({ minutes: S.profile.preferredMinutes, preferred: [t.testExercise] });
      if (S.plan) {
        S.plan = Object.assign({}, S.plan, { blocks: S.plan.blocks.map((b) => Object.assign({}, b, { segments: b.segments.map((sg) => Object.assign({}, sg, { items: sg.items.map((it) => (it.exId === t.testExercise && it.reps != null && it.reps < t.criteria.reps ? Object.assign({}, it, { reps: t.criteria.reps }) : it)) })) })) });
        Store.save('live');
      }
      Store.saveAll();
    },
    stopPractising(id) { S.practiceTracks = S.practiceTracks.filter((x) => x !== id); Store.saveAll(); },
    saveAssessment(levels) {
      const confident = Object.keys(levels).filter((k) => levels[k] >= 2), learning = Object.keys(levels).filter((k) => levels[k] === 1);
      const ok = (id) => { const t = KW.SkillTracks.byId(id); return !!t && (t.requires || []).every((r) => confident.includes(r) || S.passedTracks.includes(r)); };
      S.assessment = Object.assign({}, levels);
      S.testOut = Array.from(new Set(S.testOut.concat(confident.filter(ok))));
      S.practiceTracks = Array.from(new Set(S.practiceTracks.concat(learning.filter(ok))));
    },
    setSore(areas) {
      const t = today();
      S.sore = areas.length ? { epochDay: t, areas } : null;
      const plan = S.plan; Store.saveAll();
      if (!plan || S.active || !areas.length) return [];
      const r = KW.Soreness.adapt(S, plan, t);
      if (r.rebuilt || !r.plan) { generate({ minutes: plan.minutes, focus: plan.focus, intensity: plan.intensity, presetId: plan.presetId }); return ['*']; }
      S.plan = r.plan; Store.save('live');
      return r.swaps.map(([a, b]) => a + ' → ' + b);
    },
    clearRecentPain() { const t = today(); S.pain = S.pain.map((e) => (t - e.epochDay >= 1 && t - e.epochDay <= 3 ? Object.assign({}, e, { area: null }) : e)); Store.saveAll(); },
    reportPain(area) {
      const u = Player.u, t = today(), seg = Player.seg();
      const hurt = Array.from(new Set(seg.items.map((i) => i.exId)));
      if (!hurt.length) return { swaps: [], dropped: [] };
      const r = KW.Pain.adapt(S, u.plan, u.index, area, hurt, t);
      u.plan = r.plan;
      S.pain = S.pain.concat(hurt.map((id) => ({ epochDay: t, area, exId: id }))).slice(-100);
      if (area) { const cur = S.sore && S.sore.epochDay === t ? S.sore.areas : []; S.sore = { epochDay: t, areas: Array.from(new Set(cur.concat([area]))) }; }
      Player.persist(); Store.save('core');
      if (seg.kind === 'WORK' || seg.kind === 'CIRCUIT') Player.skip();
      return r;
    },
    saveTest(tst, kg, reps, seconds, formHeld) {
      const t = today();
      const passed = KW.BellTests.passed(tst, reps, seconds, formHeld);
      const result = { testId: tst.id, epochDay: t, kg, reps, seconds, passed, formHeld };
      let msg = '';
      if (passed) { const o = KW.BellTests.apply(tst, kg, S, t); msg = o.message; S.tests = S.tests.concat([result]); S.progress = o.progress; }
      else S.tests = S.tests.concat([result]);
      if (!S.active) refreshPlan();
      Store.saveAll();
      return { passed, msg };
    },
    reviewAnswer(accept) {
      const t = today(), rv = KW.Coach.review(S, t); if (!rv) return;
      const x = KW.Coach.answer(S, rv, accept, t);
      S.enrollment = x.enrollment; S.deloadUntilDay = x.deloadUntilDay;
      if (accept && !S.active) refreshPlan();
      Store.saveAll();
      return rv;
    },
    easier(exId) {
      const u = Player.u, plan = u.plan, ex = KW.get(exId);
      const loads = KW.Equip.loads(S.equipment, KW.needsBells(ex));
      const segItem = KW.segmentsOf(plan).flatMap((s) => s.items).find((i) => i.exId === exId);
      const cur = u.kgOverride[exId] != null ? u.kgOverride[exId] : segItem ? segItem.kg : null;
      const down = cur != null ? KW.WE.stepDown(cur, loads) : null;
      if (down != null) {
        u.kgOverride[exId] = down; if (!u.tooHard.includes(exId)) u.tooHard.push(exId);
        u.plan = Object.assign({}, plan, { blocks: plan.blocks.map((b) => Object.assign({}, b, { segments: b.segments.map((s) => Object.assign({}, s, { items: s.items.map((i) => (i.exId === exId ? Object.assign({}, i, { kg: down }) : i)) })) })) });
        Player.persist(); return 'Made easier: ' + W(down);
      }
      const reg = ex.regression ? KW.find(ex.regression) : null;
      if (!u.tooHard.includes(exId)) u.tooHard.push(exId);
      if (reg && !KW.allIds(plan).includes(reg.id) && KW.Gen.eligible(reg, S)) {
        u.plan = KW.Gen.swap(S, plan, exId, reg.id); Player.persist(); return 'Made easier: ' + reg.name;
      }
      return 'Noted as too hard. Slow down and shorten the range today.';
    },
    rateSet(segIndex, exId, rpe) {
      const u = Player.u, plan = u.plan;
      u.setRpe[segIndex] = rpe;
      const sets = Player.setIndices(plan, exId);
      const efforts = sets.map((i) => u.setRpe[i]).filter((x) => x != null);
      u.rpe[exId] = KW.Effort.combine(efforts) || rpe;
      const done = sets.filter((i) => i <= segIndex);
      const left = sets.filter((i) => i > segIndex && i > u.index - 1).length;
      const eff = done.map((i) => u.setRpe[i]).filter((x) => x != null);
      const ex = KW.find(exId); if (!ex) return null;
      const loads = KW.Equip.loads(S.equipment, KW.needsBells(ex));
      const nextIdx = sets.find((i) => i > segIndex);
      const nextSeg = nextIdx != null ? KW.segmentsOf(plan)[nextIdx] : null;
      const cur = nextSeg && nextSeg.items[0] ? nextSeg.items[0].kg : null;
      Player.persist();
      if (cur == null) return null;
      const adj = KW.Effort.adjust(eff, left);
      if (adj === 'DOWN') {
        if (!S.settings.autoAdjust) return null;
        const down = KW.WE.stepDown(cur, loads); if (down == null) return null;
        u.plan = withKg(plan, exId, segIndex, down); Player.persist();
        return { kind: 'lowered', kg: down };
      }
      if (adj === 'SUGGEST_UP') {
        const up = KW.WE.stepUp(cur, loads);
        if (up != null && up / cur <= 1.34 && !plan.deload) return { kind: 'up', kg: up };
      }
      return null;
    },
  };
  /** Weight control in the player: − and + step through the bells you own for this exercise; the change holds from this set on. */
  function kgStepper(exId, kg) {
    const ex = KW.get(exId), loads = KW.Equip.loads(S.equipment, KW.needsBells(ex));
    const dn = KW.WE.stepDown(kg, loads), up = KW.WE.stepUp(kg, loads);
    const b = (to, sign, label) => '<button data-act="p-kg" data-ex="' + exId + '" data-v="' + (to == null ? '' : to) + '" aria-label="' + label + '"' + (to == null ? ' disabled' : '') + '>' + sign + '</button>';
    return '<div class="row" style="margin-top:6px;gap:10px;align-items:center"><span class="small muted" style="font-weight:700">Weight</span><div class="stepper kg-step" role="group" aria-label="Weight for ' + esc(ex.name) + '">' +
      b(dn, '−', 'Lighter bell') + '<span class="kg" style="min-width:76px">' + W(kg) + '</span>' + b(up, '+', 'Heavier bell') + '</div></div>';
  }
  function withKg(plan, exId, after, kg) {
    let i = 0;
    return Object.assign({}, plan, { blocks: plan.blocks.map((b) => Object.assign({}, b, { segments: b.segments.map((s) => { const idx = i++; return idx <= after ? s : Object.assign({}, s, { items: s.items.map((it) => (it.exId === exId ? Object.assign({}, it, { kg }) : it)) }); }) })) });
  }

  // ================================================================== toasts & dialogs
  let toastTimer = null;
  function toast(text) {
    ui.toast = text; renderToast();
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { ui.toast = null; renderToast(); }, 3200);
  }
  function renderToast() {
    let el = $('#toast');
    if (!ui.toast) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'toast'; el.className = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.classList.toggle('high', !!ui.player);
    el.textContent = ui.toast;
  }
  function confirmDialog(title, body, okLabel, onOk, danger) {
    ui.dialog = { title, body, okLabel, onOk, danger }; renderDialog();
  }
  function renderDialog() {
    let el = $('#dialog');
    if (!ui.dialog) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'dialog'; el.className = 'dialog'; document.body.appendChild(el); }
    const d = ui.dialog;
    el.innerHTML = '<div class="scrim" data-act="dlg-cancel"></div><div class="box" role="dialog" aria-modal="true" aria-labelledby="dlg-t"><h3 id="dlg-t">' + esc(d.title) + '</h3><p class="muted">' + esc(d.body) + '</p>' +
      '<div class="row" style="justify-content:flex-end"><button class="btn ghost" data-act="dlg-cancel">Cancel</button><button class="btn ' + (d.danger ? 'danger' : 'primary') + '" data-act="dlg-ok">' + esc(d.okLabel) + '</button></div></div>';
    const ok = $('[data-act="dlg-ok"]', el); if (ok) ok.focus();
  }

  // ================================================================== figures
  const Views = {
    lib: null, libLoading: null, figs: [],
    clipFor(id) { return Views.lib ? Views.lib.clip(id) : null; },
    dark() { const t = document.documentElement.getAttribute('data-theme'); return t ? t === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches; },
    exHl(ex) { return { prim: ex.primary.map((m) => ({ muscle: m, side: null })), sec: ex.secondary.map((m) => ({ muscle: m, side: null })) }; },
    // the 3D mannequin when WebGL2 is there, the flat figure otherwise
    has3d() { return !!(window.KW3D && window.KW3D.isReady()); },
    mount(canvas, exId, o) {
      const clip = Views.clipFor(exId); const ex = KW.find(exId);
      if (!clip || !ex) return null;
      const opts = Object.assign({ clip, dark: Views.dark(), view: clip.view }, Views.exHl(ex), o || {});
      const f = Views.has3d() ? new window.KW3D.Figure(canvas, Object.assign({ background: 'stage' }, opts)) : new Fig.Figure(canvas, opts);
      Views.figs.push(f); return f;
    },
    still(canvas, exId, phase) {
      const clip = Views.clipFor(exId); const ex = KW.find(exId); if (!clip || !ex) return;
      const ph = phase == null ? clip.keyPhase(Math.min(1, clip.keys.length - 1)) : phase;
      if (Views.has3d() && window.KW3D.still(canvas, clip, ph, { view: clip.view, dark: Views.dark(), background: 'stage' })) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr); if (!w || !h) return;
      canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext('2d'); ctx.clearRect(0, 0, w, h);
      const hl = Views.exHl(ex);
      Fig.paint(ctx, w, h, clip.landmarks(phase == null ? clip.keyPhase(Math.min(1, clip.keys.length - 1)) : phase), clip,
        { view: clip.view, dark: Views.dark(), prim: clip.primary.length ? clip.primary : hl.prim, sec: clip.secondary.length ? clip.secondary : hl.sec, trace: false });
    },
    killFigs() { for (const f of Views.figs) f.destroy(); Views.figs = []; },
    thumbs(root) {
      if (!Views.lib) return;
      const cvs = (root || document).querySelectorAll('canvas[data-thumb]');
      const io = Views.io || (Views.io = new IntersectionObserver((ents) => {
        for (const e of ents) if (e.isIntersecting) { Views.io.unobserve(e.target); Views.still(e.target, e.target.dataset.thumb, null); }
      }, { rootMargin: '200px' }));
      cvs.forEach((c) => io.observe(c));
    },
    renderPlayer(full) { if (ui.player) renderPlayerView(full); },
  };
  async function loadClips() {
    if (Views.lib || Views.libLoading) return Views.libLoading;
    Views.libLoading = (async () => {
      try {
        // the baked clips: raw-deflated JSON, shipped base64-encoded as text
        let b64 = window.KW_ANIM || null;
        if (!b64) {
          const res = await fetch('anim.txt');
          if (!res.ok) throw new Error('HTTP ' + res.status);
          b64 = (await res.text()).trim();
        }
        const bin = atob(b64); const buf = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
        let text;
        if (typeof DecompressionStream !== 'undefined') {
          try { text = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text(); } catch (e) { text = null; }
        }
        if (!text && window.pako) text = window.pako.inflateRaw(buf, { to: 'string' });
        if (!text) throw new Error('no inflater');
        Views.lib = new Fig.ClipLibrary(JSON.parse(text));
        render();
        load3d();
      } catch (e) { console.warn('demonstrations unavailable', e); Views.libFailed = true; if (!window.DecompressionStream) toast('Demonstrations need iOS 16.4 or later. Everything else works.'); }
    })();
    return Views.libLoading;
  }

  // the 3D mannequin: a raw-deflated mesh, base64 text like the clips; the flat figure stays as the fallback
  async function load3d() {
    try {
      if (!window.KW3D || !window.KW3D.available()) return;
      let b64 = window.KW_MODEL || null;
      if (!b64) { const res = await fetch('model.txt'); if (!res.ok) return; b64 = (await res.text()).trim(); }
      if (await window.KW3D.init(b64)) { render(); if (ui.sheet) renderSheetKeep(); }
    } catch (e) { console.warn('3D figure unavailable', e); }
  }

  // ================================================================== rendering
  const app = () => $('#app');
  function render() {
    Views.killFigs();
    applyTheme();
    if (ui.loading) { app().innerHTML = '<div class="loading"><div class="spinner"></div><div>Loading your training</div></div>'; return; }
    if (!S.onboarded) { app().innerHTML = viewOnboarding(); afterOnboarding(); renderSheet(); return; }
    if (ui.player) { renderPlayerView(true); renderSheet(); return; }
    if (ui.summary) { app().innerHTML = viewSummary(); renderSheet(); return; }
    const body = { today: viewToday, library: viewLibrary, programs: viewPrograms, progress: viewProgress, settings: viewSettings }[ui.tab]();
    app().innerHTML = body + tabsHtml();
    Views.thumbs(app());
    afterTab();
    renderSheet();
  }
  function applyTheme() {
    const t = S.settings.theme;
    if (t === 'DARK') document.documentElement.setAttribute('data-theme', 'dark');
    else if (t === 'LIGHT') document.documentElement.setAttribute('data-theme', 'light');
  }
  function tabsHtml() {
    const tabs = [['today', 'Today', I.today], ['library', 'Exercises', I.lib], ['programs', 'Programs', I.prog], ['progress', 'Progress', I.chart], ['settings', 'Settings', I.gear]];
    return '<nav class="tabs" aria-label="Sections"><div class="tabs-in">' + tabs.map(([id, l, ic]) =>
      '<button class="tab" data-act="tab" data-v="' + id + '"' + (ui.tab === id ? ' aria-current="page"' : '') + '>' + ic + '<span>' + l + '</span></button>').join('') + '</div></nav>';
  }
  const seg = (name, val, opts) => '<div class="seg" role="group">' + opts.map(([v, l]) => '<button data-act="' + name + '" data-v="' + esc(v) + '" aria-pressed="' + (String(val) === String(v)) + '">' + esc(l) + '</button>').join('') + '</div>';
  const chip = (act, v, label, on) => '<button class="chip" data-act="' + act + '" data-v="' + esc(v) + '" aria-pressed="' + !!on + '">' + esc(label) + '</button>';
  const sw = (act, label, on, hint) => '<button class="switch" role="switch" aria-checked="' + !!on + '" data-act="' + act + '"><span class="grow"><b style="font-weight:650">' + esc(label) + '</b>' + (hint ? '<br><span class="small muted">' + esc(hint) + '</span>' : '') + '</span><span class="knob"></span></button>';

  // ------------------------------------------------------------------ Today
  function streakChip() {
    const s = KW.Insights.streak(S, today());
    if (!s.current) return '';
    return '<span class="tag work num">' + plural(s.current, 'session') + ' streak</span>';
  }
  function viewToday() {
    const t = today();
    const greet = S.profile.name ? 'Hi ' + esc(S.profile.name) : dateOf(t, { weekday: 'long', day: 'numeric', month: 'long' });
    let html = '<main class="page"><header class="topbar"><div class="stack-s"><span class="brand">' + I.bell + 'KETTLEWISE</span><h1>' + greet + '</h1></div>' + streakChip() + '</header>';
    if (ui.storageNote) html += '<div class="card tint-warm small">' + esc(ui.storageNote) + '</div>';
    if (S.active) {
      html += '<section class="card tint-work stack"><div><span class="eyebrow">Paused session</span><h2 style="font-size:21px;margin-top:4px">' + esc(S.active.plan.title) + '</h2></div>' +
        '<div class="row"><button class="btn primary grow" data-act="resume">' + I.play + 'Carry on</button><button class="btn outline" data-act="drop-active">End it</button></div></section>';
    }
    const done = S.sessions.filter((s) => s.epochDay === t);
    if (done.length && !S.plan) {
      const last = done[done.length - 1];
      html += '<section class="card stack"><div class="row"><span class="tag rest">Done today</span><span class="small muted">' + esc(last.title) + '</span></div>' +
        '<p>' + fmtTime(last.elapsedSeconds) + ' trained' + (last.volumeKg > 0 ? ', ' + W(last.volumeKg).replace(' kg', ' kg moved').replace(' lb', ' lb moved') : '') + '. Recovery is where the strength is built.</p>' +
        '<button class="btn outline" data-act="another">Build another session</button></section>';
    }
    const simple = KW.Guide.simpleToday(S);
    if (ui.lastPassed.length) html += passCard();
    if (!S.active) html += coachCard();
    if (KW.Planner.blockDone(S, t)) html += blockCard();
    if (S.plan && !S.active) html += readyCard();
    if (S.plan && !S.active) html += soreCard();
    if (S.plan) html += planCard(S.plan);
    if (S.onboarded) html += weekStrip();
    if (S.plan && !simple) html += optionsCard();
    if (!simple) html += readyMade();
    if (!simple) {
      const wr = KW.Insights.weeklyReview(S, t);
      if (S.sessions.length) html += '<section class="stack-s"><div class="section-title"><h2>Your week</h2></div><p class="muted">' + esc(wr) + '</p></section>';
      const nb = KW.Insights.nextBell(S);
      if (nb) html += '<section class="card flat stack-s"><span class="eyebrow">Next bell</span><p><b>' + W(nb.kg) + (nb.pair ? ' (a second one)' : '') + '</b></p><p class="small muted">' + esc(nb.why) + '</p></section>';
    }
    if (simple) html += '<button class="btn outline" data-act="today-more">Show more</button>';
    else if (S.settings.todayFull === true && KW.Guide.isNovice(S)) html += '<button class="btn ghost" data-act="today-less">Show less</button>';
    html += '</main>';
    return html;
  }
  // ------------------------------------------------------------------ coach: one message at a time
  const TRACK_TITLE = (id) => (KW.D.trackInfo.find((x) => x.id === id) || {}).title || id;
  function passCard() {
    return '<section class="card tint-work stack-s"><span class="eyebrow">Skill track passed</span><b>' + esc(ui.lastPassed.map(TRACK_TITLE).join(', ')) + '</b><span class="small">Lifts that build on it can now appear in your sessions.</span><button class="btn outline small" data-act="pass-ok" style="align-self:flex-start">Got it</button></section>';
  }
  function reviewText(rv) {
    const ev = { FEW_SESSIONS: 'You did ' + rv.done + ' of ' + rv.planned + ' sessions this week.', TOO_HARD: 'This week felt very hard.', MISSED_REPS: 'You finished about ' + rv.completionPct + '% of the planned reps.', EASY: 'Every session done, and it felt easy.', ON_TRACK: 'Right on track.', LAST_WEEK: 'This is the last week of the plan.' }[rv.evidence];
    const call = { CONTINUE: 'Carry on with next week as planned.', MOVE_AHEAD: 'Suggestion: move ahead one week to keep progressing.', REPEAT: 'Suggestion: repeat this week before moving on.', DELOAD: 'Suggestion: take a lighter week to recover.' }[rv.call];
    return [ev, call];
  }
  function coachCard() {
    const t = today(); const m = KW.Guide.coachMessage(S, t);
    if (!m || m === 'BLOCK_DONE' || m === 'BUILD_OWN') return '';
    if (m === 'FIRST_DAY') return '<section class="card tint-work stack"><div class="stack-s"><span class="eyebrow">Your first day</span><p>New to kettlebells? A ten-minute guide before your first session: holding the bell safely, the hinge, how to rate effort and which bells to use.</p></div><div class="row"><button class="btn primary grow" data-act="guide-open">Open the guide</button><button class="btn ghost" data-act="guide-skip">Skip</button></div></section>';
    if (m === 'REVIEW') {
      const rv = KW.Coach.review(S, t); const [ev, call] = reviewText(rv);
      return '<section class="card tint-work stack"><div class="stack-s"><span class="eyebrow">Weekly check-in</span><b>' + esc(ev) + '</b><span class="small">' + esc(call) + '</span></div>' +
        (rv.call === 'CONTINUE' ? '<button class="btn primary" data-act="review-no">Carry on</button>' : '<div class="row"><button class="btn primary grow" data-act="review-yes">Do it</button><button class="btn outline" data-act="review-no">Keep the plan</button></div>') + '</section>';
    }
    if (m === 'HARD_STREAK' || m === 'REST_DAY') {
      const hard = m === 'HARD_STREAK';
      return '<section class="card tint-rest stack"><div class="stack-s"><span class="eyebrow">' + (hard ? 'Three hard days in a row' : 'Rest day') + '</span><p>' + (hard ? 'Your body gets stronger while it recovers, not while it trains. Today is a good day for rest, a walk, or easy mobility.' : 'Today isn\'t one of your training days. Rest is part of the plan. If you want to move, try the easy mobility session.') + '</p></div><button class="btn outline" data-act="rest-session">Easy mobility session</button></section>';
    }
    if (m === 'RETEST') {
      const rt = KW.Coach.retestDue(S, t);
      return '<section class="card flat stack"><div class="stack-s"><span class="eyebrow">Time for a check-up</span><p>Retest with &ldquo;' + esc(rt.name) + '&rdquo; to see your progress and fine-tune your bells.</p></div><button class="btn primary" data-act="test-open" data-v="' + rt.id + '">Start the test</button></section>';
    }
    if (m === 'PICK_PROGRAM') {
      const top = KW.Coach.top(S, t); if (!top) return '';
      const q = top.program;
      return '<section class="card flat stack"><div class="stack-s"><span class="eyebrow">Your coach suggests</span><b style="font-size:17px">' + esc(q.name) + '</b><span class="small muted num">' + q.weeks + ' weeks · ' + q.daysPerWeek + ' days a week</span>' +
        top.reasons.slice(0, 2).map((x) => '<span class="small">' + esc(whyText(x)) + '</span>').join('') + '</div><div class="row"><button class="btn primary grow" data-act="prog" data-v="' + q.id + '">See the plan</button><button class="btn ghost" data-act="tab" data-v="programs">See all plans</button></div></section>';
    }
    if (m === 'BACKUP') {
      const d = KW.Backup.daysSince(S, t);
      return '<section class="card flat stack"><div class="stack-s"><span class="eyebrow">Backup</span><p class="small">' + (ui.storage === 'db' ? 'Your training is saved to your Claude account. A backup file is a second copy you control.' : ui.storage === 'cloud' ? 'Your training is saved to your account. A backup file is a second copy you control.' : 'Your training history lives only on this device. A backup file means a lost or reset phone won\'t cost you months of progress.') + '</p><span class="small muted">' + (d == null ? 'No backup saved yet.' : 'Last backup: ' + d + ' days ago') + '</span></div><button class="btn outline" data-act="export">Back up now</button></section>';
    }
    return '';
  }
  // ------------------------------------------------------------------ week strip, soreness
  const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  function weekStrip() {
    const wk = KW.Guide.week(S, today());
    return '<section class="stack-s"><div class="section-title"><h2>This week</h2></div><div class="wk" role="list">' + wk.map((d) => {
      const sym = d.kind === 'DONE' ? I.check : d.kind === 'REST' ? '–' : d.kind === 'MISSED' ? '·' : '';
      return '<div class="wk-d ' + d.kind.toLowerCase() + (d.today ? ' today' : '') + '" role="listitem" aria-label="' + DOW[d.dayOfWeek - 1] + ': ' + ({ DONE: 'done', REST: 'rest day', MISSED: 'missed', TRAIN: 'training day' }[d.kind]) + (d.today ? ', today' : '') + '"><span class="wk-n">' + (window.KW_LANG === 'es' ? 'LMXJVSD'.charAt(d.dayOfWeek - 1) : DOW[d.dayOfWeek - 1].charAt(0)) + '</span><span class="wk-s">' + sym + '</span></div>';
    }).join('') + '</div><span class="tiny faint">✓ done &nbsp; – rest day &nbsp; · missed</span></section>';
  }
  const SORE_NAME = { LOWER_BACK: 'Lower back', KNEES: 'Knees', SHOULDERS: 'Shoulders', WRISTS: 'Wrists', NECK: 'Neck' };
  function soreCard() {
    const t = today();
    const sore = S.sore && S.sore.epochDay === t ? S.sore.areas : [];
    const recent = KW.AppState.recentPain(S, t).filter((a) => !sore.includes(a));
    let h = '<section class="card flat stack-s"><span class="eyebrow">Anything sore today?</span><span class="small muted">Today\'s exercises that load it get swapped. Just for today.</span>';
    if (recent.length) h += '<p class="small" style="color:var(--bad)">Your ' + esc(recent.map((a) => SORE_NAME[a].toLowerCase()).join(', ')) + ' hurt in a recent session. Still sore?</p><div class="row"><button class="btn primary small" data-act="sore-still">Still sore</button><button class="btn ghost small" data-act="sore-fine">Fine now</button></div>';
    h += '<div class="chips">' + KW.Soreness.areas.map((a) => chip('sore-toggle', a, SORE_NAME[a], sore.includes(a))).join('') + '</div>';
    if (ui.soreNote) h += '<span class="small" style="color:var(--work);font-weight:650">' + esc(ui.soreNote) + '</span>';
    return h + '</section>';
  }
  function soreNoteFor(swaps, on) {
    if (!on) return null;
    if (swaps.length === 1 && swaps[0] === '*') return 'Rebuilt today\'s session around it';
    return swaps.length ? 'Swapped: ' + swaps.join(', ') : 'Nothing needed changing';
  }
  // ------------------------------------------------------------------ coach: readiness and finished blocks
  function readyCard() {
    const t = today();
    const sc = KW.Planner.readiness(S, t);
    if (sc.score != null) {
      const msg = sc.score <= 1 ? 'Easier today: the session is toned down.' : sc.score === 2 ? 'Steady today: nothing too hard.' : 'Good to go: the plan as written.';
      return '<section class="card flat row" style="justify-content:space-between;gap:12px"><span class="small"><b>' + esc(msg) + '</b></span><button class="btn ghost small" data-act="ready-redo">Change</button></section>';
    }
    const d = ui.readyDraft && ui.readyDraft.day === t ? ui.readyDraft : {};
    const row = (k, label) => '<div class="stack-s"><span class="label">' + label + '</span><div class="seg" role="group">' + [[0, 'Poor'], [1, 'OK'], [2, 'Good']].map(([n, l]) => '<button data-act="ready-set" data-v="' + k + ':' + n + '" aria-pressed="' + (d[k] === n) + '">' + l + '</button>').join('') + '</div></div>';
    return '<section class="card flat stack"><div class="stack-s"><span class="eyebrow">How are you today?</span><span class="small muted">Ten seconds. Today\'s session adjusts to match.</span></div>' + row('sleep', 'Sleep') + row('energy', 'Energy') + '</section>';
  }
  function blockCard() {
    const t = today(); const r = KW.Planner.report(S, t); if (!r) return '';
    const p = KW.Programs.find(r.programId);
    const gains = Object.entries(r.gains).sort((a, b) => b[1] - a[1]);
    const lines = [];
    for (const [k, v] of gains) lines.push(cap1(PATTERN_NAME[k] || k) + ' ' + (v > 0 ? '+' : '') + Math.round(v) + '%');
    if (r.bellsUp) lines.push('You moved up a bell size on ' + r.bellsUp + (r.bellsUp === 1 ? ' lift' : ' lifts'));
    if (r.tracksPassed.length) lines.push('Skills passed: ' + r.tracksPassed.map((id) => (KW.D.trackInfo.find((x) => x.id === id) || {}).title || id).join(', '));
    if (r.testsPassed.length) lines.push(r.testsPassed.length + ' retests passed');
    let h = '<section class="card tint-work stack"><div class="stack-s"><span class="eyebrow">Block finished</span><h2 style="font-size:22px">' + esc(p ? p.name : 'Your block') + '</h2>' +
      '<p class="small">' + r.sessions + ' of ' + r.planned + ' planned sessions done' + (r.avgRpe != null ? ' · average effort ' + r.avgRpe + '/10' : '') + '</p></div>';
    if (lines.length) h += '<div class="stack-s"><span class="label">What changed</span>' + lines.map((l) => '<span class="small">' + esc(l) + '</span>').join('') + '</div>';
    if (r.stalled.length) h += '<p class="small muted">Held back: ' + esc(r.stalled.map(exName).join(', ')) + '. The next block varies these lifts.</p>';
    const picks = KW.Planner.next(S, t);
    if (picks.length) {
      h += '<div class="stack-s"><span class="label">Choose your next block</span></div>' + picks.map((pk) => {
        const q = pk.fit.program;
        return '<div class="card flat stack-s"><b>' + esc(q.name) + '</b><span class="small muted num">' + q.weeks + ' weeks · ' + q.daysPerWeek + ' days a week</span>' +
          pk.fit.reasons.slice(0, 2).map((x) => '<span class="small">' + esc(whyText(x)) + '</span>').join('') +
          (pk.emphasis ? '<span class="small"><b>Emphasis: ' + esc(PATTERN_NAME[pk.emphasis] || pk.emphasis) + '</b></span>' : '') +
          '<button class="btn primary" data-act="prog-join" data-v="' + q.id + '"' + (pk.emphasis ? ' data-e="' + pk.emphasis + '"' : '') + '>Start this block</button></div>';
      }).join('');
    }
    return h + '<button class="btn outline" data-act="block-free">Train without a programme</button></section>';
  }
  const cap1 = (x) => x.charAt(0).toUpperCase() + x.slice(1);
  function feelTag() {
    if (S.enrollment) return '';
    const f = KW.Planner.freeWeek(S, today());
    return f.deload ? '<span class="tag rest">Easy week</span>' : f.intensity === 'HARD' ? '<span class="tag">Push week</span>' : f.repShift ? '<span class="tag">Build week</span>' : '';
  }
  function planCard(plan) {
    const total = KW.planTotal(plan);
    const prog = plan.programId ? KW.Programs.find(plan.programId) : null;
    const tagLine = [];
    if (prog) tagLine.push('<span class="tag">' + esc(prog.name) + (plan.programWeek ? ' · week ' + plan.programWeek : '') + (plan.programDay ? ' · day ' + plan.programDay : '') + '</span>');
    if (plan.deload) tagLine.push('<span class="tag rest">Deload</span>');
    if (!prog && !plan.presetId && !plan.customId) { const ft = feelTag(); if (ft) tagLine.push(ft); }
    if (plan.intensity !== 'NORMAL') tagLine.push('<span class="tag">' + (plan.intensity === 'EASY' ? 'Easy day' : 'Hard day') + '</span>');
    const subtitle = plan.subtitle.split(' - ').slice(1).join(' · ');
    let h = '<section class="card stack" aria-labelledby="plan-t"><div class="plan-head stack-s">' + (tagLine.length ? '<div class="row wrap">' + tagLine.join('') + '</div>' : '') +
      '<h2 id="plan-t">' + esc(plan.title) + '</h2><div class="meta"><span><b class="num">' + Math.round(total / 60) + '</b> min</span>' + (plan.presetId && plan.presetId.startsWith('recipe:') ? '' : '<span>' + esc(lengthName(plan.minutes)) + '</span>') + '<span>' + esc(subtitle) + '</span></div></div>';
    h += '<div class="timeline" aria-hidden="true">' + plan.blocks.map((b) => '<i style="flex:' + KW.blockSeconds(b) + ';background:' + blockColor(b) + ';opacity:' + (b.format === 'WARMUP' || b.format === 'COOLDOWN' ? .55 : 1) + '"></i>').join('') + '</div>';
    for (const b of plan.blocks) {
      const ids = KW.blockExIds(b);
      const name = KW.Gen.formatName(b.format);
      h += '<div class="block"><div class="rail" style="background:' + blockColor(b) + ';opacity:' + (b.format === 'WARMUP' || b.format === 'COOLDOWN' ? .45 : 1) + '"></div><div><div class="block-h"><b>' + esc(b.format === 'WARMUP' || b.format === 'COOLDOWN' ? name : b.title.indexOf('Finisher:') === 0 ? b.title : b.title.indexOf('Top-up') === 0 ? 'Top-up' : (b.title.indexOf(':') > 0 ? name : b.title)) + '</b><span class="small muted num">' + fmtTime(KW.blockSeconds(b)) + '</span></div>' +
        (b.format !== 'WARMUP' && b.format !== 'COOLDOWN' && b.description ? '<p class="small muted" style="margin:2px 0 4px">' + esc(b.description) + '</p>' : '');
      for (const id of ids) {
        const ex = KW.find(id); if (!ex) continue;
        const items = b.segments.flatMap((s) => s.items).filter((i) => i.exId === id && (i.reps != null || i.seconds != null || b.segments.some((s) => s.kind === 'CIRCUIT')));
        const it = items.find((i) => i.reps != null) || items[0] || b.segments.flatMap((s) => s.items).find((i) => i.exId === id);
        const sets = b.segments.filter((s) => s.kind === 'WORK' && s.items.length === 1 && s.items[0].exId === id).length;
        let dose = it ? doseText(it, ex) : '';
        if (sets > 1 && b.format === 'STRENGTH') dose = sets + ' × ' + dose;
        else if (sets > 1) dose = sets + ' rounds · ' + dose;
        if (b.segments.some((s) => s.kind === 'CIRCUIT') && it && it.reps == null && it.seconds == null) dose = it.note || 'Ladder 2-4-6-8-10';
        const kg = it ? it.kg : null;
        h += '<button class="ex-row" data-act="ex" data-v="' + id + '" data-plan="1"><canvas class="thumb" data-thumb="' + id + '" aria-hidden="true"></canvas><span class="stack-s" style="gap:1px"><span class="ex-name">' + esc(ex.name) + '</span><span class="ex-dose">' + esc(dose) + '</span></span>' +
          (kg != null ? '<span class="kg">' + W(kg) + '</span>' : '<span class="small faint">' + (ex.loadClass === 'BODYWEIGHT' ? 'Body' : '') + '</span>') + '</button>';
      }
      h += '</div></div>';
    }
    // First time with a technical lift (snatch, clean, get-up) that hasn't been learned: say so plainly and offer a way out.
    const tech = KW.mainIds(plan).map((id) => KW.find(id)).filter((ex) => ex && ex.skill && KW.Safety.TECHNICAL.includes(ex.skill) && !S.learned.includes(ex.skill) && !S.seen.includes(ex.id));
    for (const ex of tech) h += '<div class="card tint-warm stack-s"><p class="small"><b>' + esc(ex.name) + '</b> is a technical lift. If you have not learned it yet, learn it with a light bell first: read the steps (tap the move), or have a coach watch. Until then, swap it.</p><div class="row wrap"><button class="btn small outline" data-act="tech-known" data-v="' + ex.skill + '">I have learned it</button><button class="btn small outline" data-act="swap-open" data-v="' + ex.id + '">Swap it for now</button></div></div>';
    h += '<button class="btn big primary" data-act="start">' + I.play + 'Start session</button></section>';
    return h;
  }
  function optionsCard() {
    const p = S.plan;
    const mins = planOpt.minutes || p.minutes;
    const focus = planOpt.focus;
    const inten = planOpt.intensity || 'AUTO';
    return '<section class="stack"><div class="section-title"><h2>Change today</h2></div>' +
      '<div class="stack-s"><span class="label">Length</span>' + lengthSeg('opt-min', mins) + '<span class="tiny faint">Warm-up (3 min) and cool-down (2 min) come on top of the work time. Express is for busy days.</span></div>' +
      '<div class="stack-s"><span class="label">Focus</span><div class="chips">' + FOCUS.map(([v, l]) => chip('opt-focus', v, l, focus === v)).join('') + '</div></div>' +
      '<div class="stack-s"><span class="label">Intensity</span>' + seg('opt-int', inten, [['AUTO', 'Auto'], ['EASY', 'Easy'], ['NORMAL', 'Normal'], ['HARD', 'Hard']]) + '</div>' +
      '<div class="row"><button class="btn primary grow" data-act="rebuild">Build this session</button><button class="btn outline" data-act="shuffle" aria-label="Different moves">' + I.shuffle + 'Shuffle</button></div></section>';
  }
  function readyMade() {
    const recipes = KW.D.recipes.map((r) => ({ id: 'recipe:' + r.id, name: r.name, desc: r.description, level: r.level }));
    const presets = KW.D.presets.map((p) => ({ id: 'preset:' + p.id, name: p.name, desc: p.description, level: 0 }));
    const lv = ['', 'Beginner', 'Intermediate', 'Advanced'];
    return '<section class="stack"><div class="section-title"><h2>Ready-made sessions</h2><span class="small muted">' + (recipes.length + presets.length) + '</span></div><div class="hscroll">' +
      recipes.concat(presets).map((r) => '<button class="ready-card" data-act="ready" data-v="' + esc(r.id) + '"><span class="eyebrow">' + (r.level ? lv[r.level] : 'Generated') + '</span><b>' + esc(r.name) + '</b><span class="small muted">' + esc(r.desc) + '</span></button>').join('') + '</div></section>';
  }

  // ------------------------------------------------------------------ Library
  function viewLibrary() {
    const q = ui.libQuery.trim().toLowerCase();
    const learned = KW.Gen.learnedAll(S);
    let list = KW.LIB.filter((e) => ui.libPattern === 'ALL' || e.pattern === ui.libPattern);
    if (q) list = list.filter((e) => (e.name + ' ' + e.aliases.join(' ')).toLowerCase().includes(q));
    if (ui.libMine) list = list.filter((e) => KW.Safety.allowed(e, S.profile, learned) && KW.Safety.equipmentOk(e, S.equipment));
    let h = '<main class="page"><header class="topbar"><h1>Exercises</h1><span class="small muted num">' + list.length + ' of ' + KW.LIB.length + '</span></header>' +
      '<input class="search" id="lib-q" type="search" placeholder="Search swings, presses, get-ups…" value="' + esc(ui.libQuery) + '" autocomplete="off" aria-label="Search exercises">' +
      '<div class="hscroll" style="margin-top:-6px">' + PATTERNS.map(([v, l]) => chip('lib-pat', v, l, ui.libPattern === v)).join('') + '</div>' +
      sw('lib-mine', 'Only what suits me', ui.libMine, 'Hides moves your bells or limitations rule out');
    if (!list.length) h += '<div class="empty"><b>Nothing matches</b><span>Try another word or switch off the filter.</span></div>';
    h += '<div class="card"><div class="list">' + list.map((e) => '<button class="ex-row" data-act="ex" data-v="' + e.id + '"><canvas class="thumb" data-thumb="' + e.id + '" aria-hidden="true"></canvas><span class="stack-s" style="gap:1px"><span class="ex-name">' + esc(e.name) + '</span><span class="ex-dose">' + esc(e.pattern.replace('_', ' ').toLowerCase()) + ' · ' + esc(e.primary.map((m) => MUSCLE()[m]).slice(0, 2).join(', ')) + '</span></span><span class="tag num">L' + e.difficulty + '</span></button>').join('') + '</div></div></main>';
    return h;
  }

  // ------------------------------------------------------------------ Programs
  function viewPrograms() {
    const e = S.enrollment; const t = today();
    let h = '<main class="page"><header class="topbar"><h1>Programs</h1></header>';
    if (e) {
      const p = KW.Programs.find(e.programId);
      if (p) {
        const wk = KW.Programs.weekNumber(e, t); const wp = p.weekPlans[Math.min(p.weekPlans.length - 1, wk - 1)];
        const total = p.weeks * p.daysPerWeek; const pct = Math.min(100, Math.round(e.sessionsDone / total * 100));
        h += '<section class="card tint-work stack"><div class="stack-s"><span class="eyebrow">Your program</span><h2 style="font-size:23px">' + esc(p.name) + '</h2><p class="small">Week <b class="num">' + wk + '</b> of ' + p.weeks + ' · <b class="num">' + e.sessionsDone + '</b> of ' + total + ' sessions</p></div>' +
          '<div class="bar"><i style="width:' + pct + '%;background:var(--work)"></i></div><p class="small">' + esc(wp.note) + '</p>' +
          '<div class="stack-s"><b style="font-weight:650">Add-on finisher</b><span class="small muted">About five minutes on the end of every session, on top of the program. Not added on Express days.</span>' +
          '<div class="hscroll">' + [['', 'None'], ['MOBILITY', 'Move Better'], ['CORE', 'Core & Abs']].filter(([f]) => !f || KW.Finishers.offered(f, p.id)).map(([f, l]) => chip('prog-fin', f, l, (e.finisher || '') === f)).join('') + '</div></div>' +
          '<div class="row"><button class="btn outline small" data-act="prog" data-v="' + p.id + '">Details</button><button class="btn ghost small" data-act="prog-leave">Leave program</button></div></section>';
      }
    } else h += '<p class="muted">A program sets the days, the moves and how they progress week by week. Without one, every session is built fresh from your goals.</p>';
    if (KW.Planner.blockDone(S, t)) h += blockCard();
    const FIT = { BEST: 'Best for you', GOOD: 'Good fit', STRETCH: 'A stretch', NOT_SUITED: 'Not yet' };
    const ranked = KW.Coach.rank(S, t);
    const shown = ui.showAllPrograms ? ranked.length : Math.min(ranked.length, KW.Guide.programsShown(S));
    h += '<div class="stack">' + ranked.slice(0, shown).map((f) => { const p = f.program; return '<button class="card li" style="padding:16px" data-act="prog" data-v="' + p.id + '"><span class="grow stack-s"><span class="row wrap" style="gap:6px"><span class="tag' + (f.fit === 'BEST' ? ' work' : f.fit === 'GOOD' ? '' : ' rest') + '">' + FIT[f.fit] + '</span><span class="small muted num">' + p.weeks + ' weeks · ' + p.daysPerWeek + ' days a week</span></span><b style="font-size:17px">' + esc(p.name) + '</b><span class="small muted">' + esc(p.summary) + '</span>' + f.reasons.slice(0, 2).map((x) => '<span class="small">' + esc(whyText(x)) + '</span>').join('') + '</span><span class="chev">' + I.chev + '</span></button>'; }).join('') + '</div>' +
      (shown < ranked.length ? '<button class="btn outline" data-act="prog-all">See all ' + ranked.length + ' plans</button><p class="small muted">Sorted for you: your goal, experience, schedule, bells and any limitations. Every plan stays open; the choice is yours.</p>' : '') + '</main>';
    return h;
  }

  // ------------------------------------------------------------------ Progress
  function viewProgress() {
    const t = today(), ss = S.sessions;
    const st = KW.Insights.streak(S, t);
    const vol = ss.reduce((a, s) => a + s.volumeKg, 0), mins = ss.reduce((a, s) => a + s.elapsedSeconds, 0) / 60;
    let h = '<main class="page"><header class="topbar"><h1>Progress</h1></header>';
    h += '<div class="stats"><div class="stat"><div class="v">' + ss.length + '</div><div class="l">Sessions</div></div><div class="stat"><div class="v">' + st.current + '</div><div class="l">Streak (best ' + st.best + ')</div></div><div class="stat"><div class="v">' + Math.round(mins) + '</div><div class="l">Minutes</div></div></div>';
    if (!ss.length) { h += '<div class="card empty"><b>No sessions yet</b><span>Finish your first workout and your history, weights and records show up here.</span><button class="btn primary" data-act="tab" data-v="today">Go to today</button></div>' + skillsSection() + testsSection() + '</main>'; return h; }
    h += '<section class="stack-s"><div class="section-title"><h2>This week</h2></div><p class="muted">' + esc(KW.Insights.weeklyReview(S, t)) + '</p></section>';
    // weekly volume chart, last 8 weeks
    const weeks = []; for (let i = 7; i >= 0; i--) { const end = t - i * 7; weeks.push({ end, v: ss.filter((s) => s.epochDay > end - 7 && s.epochDay <= end).reduce((a, s) => a + s.volumeKg, 0), n: ss.filter((s) => s.epochDay > end - 7 && s.epochDay <= end).length }); }
    const max = Math.max(1, ...weeks.map((w) => w.v));
    h += '<section class="card stack-s"><div class="row" style="justify-content:space-between"><span class="eyebrow">Weight moved per week</span><span class="small muted num">' + W(vol) + ' total</span></div><svg class="chart" viewBox="0 0 320 120" role="img" aria-label="Weekly volume, last 8 weeks">' +
      weeks.map((w, i) => { const hgt = Math.round(w.v / max * 84); const x = 10 + i * 38; return '<rect x="' + x + '" y="' + (96 - hgt) + '" width="26" height="' + Math.max(1, hgt) + '" rx="4" fill="var(--work)" opacity="' + (i === 7 ? 1 : .55) + '"></rect><text x="' + (x + 13) + '" y="113" text-anchor="middle" font-size="10" fill="var(--fg-3)">' + (i === 7 ? 'now' : '-' + (7 - i) + 'w') + '</text>' + (w.n ? '<text x="' + (x + 13) + '" y="' + (92 - hgt) + '" text-anchor="middle" font-size="10" font-weight="700" fill="var(--fg-2)">' + w.n + '</text>' : ''); }).join('') + '<line x1="4" x2="316" y1="96.5" y2="96.5" stroke="var(--line)"/></svg><span class="tiny faint">Numbers above the bars are sessions.</span></section>';
    h += skillsSection() + testsSection();
    // finished blocks
    if (S.blocks && S.blocks.length) h += '<section class="stack"><div class="section-title"><h2>Finished blocks</h2><span class="small muted num">' + S.blocks.length + '</span></div><div class="card"><div class="list">' + S.blocks.slice().reverse().slice(0, 8).map((b) => { const pr = KW.Programs.find(b.programId); const g = Object.entries(b.gains).sort((x, y) => y[1] - x[1])[0]; return '<div class="li" style="align-items:flex-start"><span class="grow stack-s" style="gap:1px"><b style="font-weight:700">' + esc(pr ? pr.name : b.programId) + '</b><span class="small muted">' + dateOf(b.startEpochDay) + ' to ' + dateOf(b.endEpochDay) + ' · ' + b.sessions + ' of ' + b.planned + ' sessions' + (b.avgRpe != null ? ' · effort ' + b.avgRpe : '') + (g ? ' · best ' + (PATTERN_NAME[g[0]] || g[0]) + ' ' + (g[1] > 0 ? '+' : '') + Math.round(g[1]) + '%' : '') + '</span></span></div>'; }).join('') + '</div></div></section>';
    // working weights
    const working = Object.values(S.progress).filter((p) => p.workingKg != null && KW.find(p.exId)).sort((a, b) => b.lastEpochDay - a.lastEpochDay).slice(0, 14);
    if (working.length) h += '<section class="stack"><div class="section-title"><h2>Working weights</h2></div><div class="card"><div class="list">' + working.map((p) => '<button class="li" data-act="ex" data-v="' + p.exId + '"><span class="grow stack-s" style="gap:1px"><b style="font-weight:700">' + esc(exName(p.exId)) + '</b><span class="small muted">' + esc(p.lastChange || '') + '</span></span><span class="kg">' + W(p.workingKg) + '</span></button>').join('') + '</div></div></section>';
    // history
    h += '<section class="stack"><div class="section-title"><h2>History</h2><span class="small muted">' + ss.length + '</span></div><div class="card"><div class="list">' +
      ss.slice().reverse().slice(0, 60).map((s) => '<button class="li" data-act="sess" data-v="' + esc(s.id) + '"><span class="grow stack-s" style="gap:1px"><b style="font-weight:700">' + esc(s.title) + '</b><span class="small muted">' + dateOf(s.epochDay) + ' · ' + fmtTime(s.elapsedSeconds) + (s.sessionRpe ? ' · effort ' + s.sessionRpe + '/10' : '') + '</span></span>' + (s.prs && s.prs.length ? '<span class="tag warm">PR</span>' : '') + '<span class="chev">' + I.chev + '</span></button>').join('') + '</div></div></section>';
    // badges
    h += '<section class="stack"><div class="section-title"><h2>Badges</h2><span class="small muted num">' + Object.keys(S.badges).length + ' of ' + KW.Insights.badges.length + '</span></div><div class="badge-grid">' +
      KW.Insights.badges.map((b) => '<div class="badge' + (S.badges[b.id] ? ' got' : '') + '"><b>' + esc(b.title) + '</b><span class="small muted">' + esc(b.description) + '</span></div>').join('') + '</div></section></main>';
    return h;
  }

  // ------------------------------------------------------------------ skill tracks, bell tests
  function skillsSection() {
    const prog = KW.SkillTracks.progress(S);
    const nxt = KW.SkillTracks.next(S);
    let h = '<section class="stack"><div class="section-title"><h2>Skill School</h2><button class="btn ghost small" data-act="assess-open">' + (Object.keys(S.assessment || {}).length ? 'Redo the check' : 'Check where you are') + '</button></div>' +
      '<p class="small muted">Unlock swings, cleans and get-ups one step at a time. A track is passed from your own logged sessions: the bar below, at the right effort.</p>';
    if (nxt) h += '<div class="card flat stack-s"><span class="eyebrow">Your next skill</span><b>' + esc(nxt.track.title) + '</b></div>';
    h += '<div class="stack">' + prog.map((tp) => {
      const t = tp.track; const practising = S.practiceTracks.includes(t.id);
      const need = (t.requires || []).filter((r) => !S.passedTracks.includes(r) && !KW.SkillTracks.passedIds(S).includes(r)).map(TRACK_TITLE);
      let tag, extra = '';
      if (tp.passed) tag = '<span class="tag work">Passed</span>';
      else if (!tp.unlocked) tag = '<span class="tag rest">Unlocks after ' + esc(need.join(' and ')) + '</span>';
      else if (tp.testingOut) tag = '<span class="tag warm">Testing out · one session to prove it</span>';
      else if (practising) tag = '<span class="tag">Practising · ' + tp.qualifying + ' of ' + tp.needed + ' sessions</span>';
      else tag = '<span class="tag">' + tp.qualifying + ' of ' + tp.needed + ' qualifying sessions</span>';
      const pct = tp.passed ? 100 : Math.round(tp.qualifying / Math.max(1, tp.needed) * 100);
      let b = '<section class="card stack-s"><div class="row wrap" style="justify-content:space-between"><b style="font-size:16.5px">' + esc(t.title) + '</b>' + tag + '</div>';
      if (!tp.passed) {
        b += '<div class="bar"><i style="width:' + pct + '%;background:var(--work)"></i></div><span class="small"><b>To pass:</b> ' + esc(t.bar) + '</span>';
        if (tp.minKg != null) b += '<span class="small muted">Counts from ' + W(tp.minKg) + '.</span>';
        if (tp.testingOut) b += '<span class="small muted">You rated yourself confident: meet the bar in one session and this track is passed. If it falls short, it becomes practice.</span>';
        b += '<details><summary class="small" style="cursor:pointer;font-weight:650">The lesson</summary><p class="small muted" style="margin:6px 0">' + esc(t.intro) + '</p><div class="stack-s">' + t.practice.map((x) => '<span class="small"><b>' + esc(exName(x[0])) + ':</b> ' + esc(x[1]) + '</span>').join('') + '</div></details>';
        if (tp.unlocked && !S.active) {
          b += '<div class="row wrap">' + (tp.testingOut ? '<button class="btn primary small" data-act="track-test" data-v="' + t.id + '">Build my test session</button>' : '<button class="btn primary small" data-act="track-practise" data-v="' + t.id + '">' + (practising ? 'Build another practice session' : 'Practise now') + '</button>') +
            (practising ? '<button class="btn ghost small" data-act="track-stop" data-v="' + t.id + '">Stop practising this</button>' : '') + '</div>';
        }
      }
      return b + '</section>';
    }).join('') + '</div></section>';
    return h;
  }
  function testsSection() {
    const av = KW.BellTests.available(S); if (!av.length) return '';
    const last = KW.BellTests.latest(S);
    return '<section class="stack"><div class="section-title"><h2>Bell tests</h2></div><p class="small muted">Short challenges that show when a bell has become light enough to move up. Pass one and the weights for that family of lifts move up a bell.</p><div class="card"><div class="list">' +
      av.map((t) => { const l = last[t.id]; return '<button class="li" data-act="test-open" data-v="' + t.id + '"><span class="grow stack-s" style="gap:1px"><b style="font-weight:700">' + esc(t.name) + '</b><span class="small muted">' + (l ? 'Last: ' + (l.passed ? 'passed' : 'not yet') + ', ' + l.reps + ' reps in ' + fmtTime(l.seconds) + ' with ' + W(l.kg) : 'Not taken yet') + '</span></span><span class="chev">' + I.chev + '</span></button>'; }).join('') + '</div></div></section>';
  }
  // ------------------------------------------------------------------ Settings
  function viewSettings() {
    const p = S.profile, s = S.settings, eq = S.equipment;
    const bells = KW.Equip.loads(eq, 1);
    const learned = KW.Gen.learnedAll(S);
    const auto = KW.Safety.autoLearned(p.experience);
    let h = '<main class="page"><header class="topbar"><h1>Settings</h1></header>';
    h += '<section class="card stack"><div class="row" style="justify-content:space-between"><div class="stack-s"><span class="eyebrow">You</span><b style="font-size:17px">' + esc(p.name || 'Your profile') + '</b><span class="small muted">' + esc(EXPERIENCE.find((x) => x[0] === p.experience)[1]) + ' · ' + esc(goalName(p.primaryGoal)) + ' · ' + p.daysPerWeek + ' days, ' + esc(lengthName(p.preferredMinutes)) + '</span></div><button class="btn outline small" data-act="edit-profile">Edit</button></div>' +
      '<div class="divider"></div><div class="row" style="justify-content:space-between"><div class="stack-s"><span class="eyebrow">Bells</span><span class="small">' + (bells.length ? esc(bells.map((k) => W(k) + (KW.Equip.count(eq, k) > 1 ? ' ×' + KW.Equip.count(eq, k) : '')).join(', ')) : 'No bells yet') + '</span></div><button class="btn outline small" data-act="edit-bells">Edit</button></div></section>';
    h += '<section class="stack"><div class="section-title"><h2>Coaching</h2></div><div class="card" style="padding-block:4px">' +
      sw('set-voice', 'Voice coach', s.voice, 'Announces each exercise, rest and countdown') +
      sw('set-countdown', 'Countdown', s.countdown, 'Beeps and counts the last three seconds') +
      sw('set-halfway', 'Halfway call', s.halfway, 'Says halfway, and when to switch sides') +
      sw('set-formCues', 'Form cue on first set', s.formCues) +
      sw('set-sounds', 'Beeps', s.sounds) +
      sw('set-quickRate', 'Rate sets during rest', s.quickRate, 'Five quick levels; this is how weights adapt') +
      sw('set-autoAdjust', 'Lighten the bell after an all-out set', s.autoAdjust) +
      '</div><div class="stack-s"><span class="label">Rhythm words (spoken in time with the demonstration)</span>' + seg('set-rhythm', s.rhythm, [['OFF', 'Off'], ['FIRST_REPS', 'First reps'], ['EVERY_REP', 'Every rep']]) + '</div>' +
      '<div class="stack-s"><span class="label">Units</span>' + seg('set-units', s.units, [['KG', 'Kilograms'], ['LB', 'Pounds']]) + '</div>' +
      '<div class="stack-s"><span class="label">Appearance</span>' + seg('set-theme', s.theme, [['SYSTEM', 'System'], ['LIGHT', 'Light'], ['DARK', 'Dark']]) + '</div></section>';
    h += '<section class="stack"><div class="section-title"><h2>Your week</h2></div><div class="stack-s"><span class="label">Today screen</span>' + seg('set-today', s.todayFull == null ? 'AUTO' : s.todayFull ? 'FULL' : 'SIMPLE', [['AUTO', 'Auto'], ['SIMPLE', 'Simple'], ['FULL', 'Full']]) + '<span class="tiny faint">Auto keeps it simple for beginners and your first nine sessions.</span></div>' +
      '<div class="stack-s"><span class="label">Training days</span><div class="chips">' + DOW.map((n, i) => chip('set-day', i + 1, n, KW.Guide.trainingDays(S).includes(i + 1))).join('') + '</div><span class="tiny faint">Pick ' + p.daysPerWeek + ' days to match your plan; otherwise an even spread is used. Rest days and missed days on the week strip follow this.</span></div>' +
      '<button class="btn outline small" data-act="guide-open" style="align-self:flex-start">Open the first-day guide</button></section>';
    h += '<section class="stack"><div class="section-title"><h2>Skills you\'ve learned</h2></div><p class="small muted">Switch on the lifts you have learned. A lift that is off can still come up, but the first time it does, Kettlewise flags it before you start and offers a swap. Switch one on when you can do 10 clean reps without thinking about it.</p><div class="card" style="padding-block:4px">' +
      SKILLS.map(([k, l, d]) => { const isAuto = auto.includes(k); return '<button class="switch" role="switch" aria-checked="' + learned.includes(k) + '" data-act="skill" data-v="' + k + '"' + (isAuto ? ' disabled' : '') + '><span class="grow"><b style="font-weight:650">' + esc(l) + '</b><br><span class="small muted">' + esc(isAuto ? 'Unlocked by your experience. ' + d : d) + '</span></span><span class="knob"></span></button>'; }).join('') + '</div></section>';
    if (ui.storage !== 'db') h += '<section class="stack"><div class="section-title"><h2>Account</h2></div>' + (ui.storage === 'cloud' && Cloud.sess ? '<p class="small muted">Signed in as <b>' + esc(Cloud.sess.user.email) + '</b>. Your sessions and progress sync across your devices.</p>' : '<p class="small muted">Optional. Sign in with your email to keep your sessions and progress in your own account and open them on any phone. No password: we email you a code.</p>') + '<button class="btn outline small" data-act="acct-open" style="align-self:flex-start">' + (ui.storage === 'cloud' ? 'Manage account' : 'Sign in or create account') + '</button></section>';
    h += '<section class="stack"><div class="section-title"><h2>Your data</h2></div><p class="small muted">' + (s.lastBackupDay >= 0 ? 'Last backup: ' + (today() - s.lastBackupDay) + ' days ago. ' : 'No backup saved yet. ') + (ui.storage === 'db' ? 'Saved to your Claude account, private to you, and available on any device where you open this app signed in.' : ui.storage === 'cloud' ? 'Saved on this device and to your Kettlewise account.' : 'Saved on this device only. Export a backup now and then to keep it safe or move it to another phone.') + '</p>' +
      '<div class="row wrap"><button class="btn outline small" data-act="export">Export backup</button><button class="btn outline small" data-act="export-csv">Export CSV</button><label class="btn outline small" for="import-file">Import backup</label><input id="import-file" type="file" accept="application/json,.json" hidden></div>' +
      '<button class="btn danger small" data-act="reset" style="align-self:flex-start">Delete everything</button></section>';
    h += '<section class="stack-s small muted"><p>Kettlewise gives general fitness guidance, not medical advice. Check with a doctor before starting a new exercise programme, especially if you have a health condition. Stop any exercise that causes pain.</p></section></main>';
    return h;
  }

  // ------------------------------------------------------------------ Energy (mirrors Energy.kt; the web has no heart rate)
  const Energy = {
    resting(p) { // Harris-Benedict, kcal/day
      const m = 66.4730 + 13.7516 * p.weightKg + 5.0033 * p.heightCm - 6.7550 * p.age;
      const f = 655.0955 + 9.5634 * p.weightKg + 1.8496 * p.heightCm - 4.6756 * p.age;
      return p.sex === 'MALE' ? m : p.sex === 'FEMALE' ? f : (m + f) / 2;
    },
    estimate(p, modelKcal, workSec, elapsedSec, sessionRpe) {
      const effort = sessionRpe != null ? Math.min(1.12, Math.max(0.88, 1 + 0.04 * (sessionRpe - 7))) : 1;
      const kcal = modelKcal * effort + 1.5 * p.weightKg * Math.max(0, elapsedSec - workSec) / 3600;
      const r10 = (x) => Math.max(0, Math.round(x / 10) * 10);
      return { kcal: Math.round(kcal), low: r10(kcal * 0.75), high: r10(kcal * 1.25), active: Math.max(0, Math.round(kcal - this.resting(p) / 1440 * elapsedSec / 60)) };
    },
  };
  const summaryEnergy = (d) => Energy.estimate(S.profile, d.sum.calories, d.workSec || 0, d.elapsedSec, d.sessionRpe);

  // ------------------------------------------------------------------ Summary
  function viewSummary() {
    const d = ui.summary;
    const lvls = KW.Effort.levels;
    let h = '<main class="page bare"><header class="stack-s" style="padding-top:10px"><span class="brand">' + I.bell + 'KETTLEWISE</span><h1 style="font-size:32px;font-weight:900;letter-spacing:-0.03em">Session complete</h1><p class="muted">' + esc(d.plan.title) + '</p></header>' +
      '<div class="stats"><div class="stat"><div class="v num">' + fmtTime(d.elapsedSec) + '</div><div class="l">Time</div></div><div class="stat"><div class="v num">' + d.sum.results.reduce((a, r) => a + r.doneReps, 0) + '</div><div class="l">Reps</div></div><div class="stat"><div class="v num">' + W(d.sum.volumeKg) + '</div><div class="l">Volume</div></div></div>' +
      (() => { const e = summaryEnergy(d); return '<section class="card stack-s"><span class="label">Calories burned</span><div style="font-size:30px;font-weight:900" class="num">≈ ' + Math.round(e.kcal / 10) * 10 + ' kcal</div>' +
        '<span class="small">Most likely between ' + e.low + ' and ' + e.high + ' kcal</span><span class="tiny faint">From the work you actually did, any pauses, your age, sex, height and weight, and the effort you rate below.</span></section>'; })();
    if (d.prs.length) h += '<section class="card tint-warm stack-s"><span class="eyebrow">Personal records</span>' + d.prs.map((p) => '<b>' + esc(p) + '</b>').join('') + '</section>';
    h += '<section class="stack-s"><div class="section-title"><h2>Rate each exercise</h2></div><p class="small muted">This is how your weights adapt. Be honest.</p></section>';
    for (const r of d.sum.results) {
      const ex = KW.get(r.exId); const f = d.fb[r.exId];
      h += '<section class="card result"><div class="row"><b class="grow" style="font-size:16.5px">' + esc(ex.name) + '</b><span class="kg">' + W(r.kg) + '</span></div>' +
        '<span class="small muted">' + r.doneReps + ' of ' + r.prescribedReps + ' reps' + (r.setEfforts.length ? ' · sets: ' + r.setEfforts.map((e) => (lvls.reduce((a, l) => Math.abs(l.rpe - e) < Math.abs(a.rpe - e) ? l : a)).label).join(', ') : '') + '</span>' +
        '<div class="stack-s"><span class="label">Reps completed</span>' + seg('sum-comp:' + r.exId, f.completion, [[1, 'All'], [0.85, 'Most'], [0.5, 'Some'], [0, 'Skipped']]) + '</div>' +
        (f.completion > 0 ? '<div class="stack-s"><span class="label">How hard</span><div class="rpe">' + lvls.map((l) => '<button data-act="sum-rpe:' + r.exId + '" data-v="' + l.rpe + '" aria-pressed="' + (nearestLevel(f.rpe) === l.rpe) + '">' + l.label + '</button>').join('') + '</div></div>' : '') + '</section>';
    }
    h += '<section class="stack-s"><span class="label">Whole-session effort</span><div class="rpe">' + lvls.map((l) => '<button data-act="sum-srpe" data-v="' + l.rpe + '" aria-pressed="' + (nearestLevel(d.sessionRpe) === l.rpe) + '">' + l.label + '</button>').join('') + '</div></section>' +
      '<button class="btn big primary" data-act="sum-save">Save and finish</button><button class="btn ghost full" data-act="sum-discard">Discard session</button></main>';
    return h;
  }
  const nearestLevel = (rpe) => KW.Effort.levels.reduce((a, l) => (Math.abs(l.rpe - rpe) < Math.abs(a.rpe - rpe) ? l : a)).rpe;

  // ------------------------------------------------------------------ Player
  let lastPlayerKey = '';
  function renderPlayerView(full) {
    const u = Player.u; if (!u) return;
    const segs = Player.segs(); const sg = segs[u.index]; const plan = u.plan;
    const color = kindColor(sg, plan);
    const focusItem = sg.kind === 'WORK' || sg.kind === 'CIRCUIT' ? sg.items[0] : (segs.slice(u.index + 1).find((s) => s.kind === 'WORK' || s.kind === 'CIRCUIT') || { items: [] }).items[0];
    const multi = Moves.of(segs, u.index);
    const focusId = multi ? Moves.shown(multi, sg, u) : focusItem ? focusItem.exId : null;
    const key = u.index + '|' + u.running + '|' + focusId + '|' + (ui.pin || '') + '|' + JSON.stringify(u.setRpe) + '|' + (u.circuitRounds[u.index] || 0) + '|' + JSON.stringify(u.kgOverride) + '|' + S.settings.voice;
    const secs = Math.floor((u.remainingMs + 999) / 1000);
    const left = u.remainingMs + segs.slice(u.index + 1).reduce((a, s) => a + s.seconds * 1000, 0);
    const pct = Math.max(0, Math.min(100, (1 - u.remainingMs / Math.max(1, sg.seconds * 1000)) * 100));
    if (!full && key === lastPlayerKey && $('#p-timer')) {
      $('#p-timer').textContent = fmtTime(secs); $('#p-left').textContent = fmtTime(left / 1000) + ' left';
      $('#p-bar').style.width = pct + '%';
      const f = Views.figs[0]; if (f && sg.kind === 'WORK' && u.running && !Moves.of(segs, u.index)) { const ph = Player.rhythmPhase(); f.set({ phase: ph }); }
      return;
    }
    lastPlayerKey = key;
    Views.killFigs();
    const block = plan.blocks.find((b) => b.segments.includes(sg));
    const label = sg.kind === 'REST' ? 'Rest' : sg.kind === 'TRANSITION' ? 'Set up' : sg.label;
    let info = '<span class="kind" style="color:' + color + ';background:color-mix(in srgb,' + color + ' 15%, transparent)">' + esc(label) + '</span>' +
      '<div class="timer" id="p-timer" role="timer" aria-live="off">' + fmtTime(secs) + '</div><div class="bar"><i id="p-bar" style="width:' + pct + '%;background:' + color + '"></i></div>';
    if (sg.kind === 'WORK') {
      if (sg.items.length === 1) {
        const it = sg.items[0], ex = KW.get(it.exId), kg = Player.kgOf(it);
        info += '<div class="p-ex">' + esc(ex.name) + '</div><div class="p-dose">' + esc(doseText(it, ex)) + '</div>' + (kg != null ? kgStepper(it.exId, kg) : '');
        const note = it.note || sg.cue; if (note) info += '<p class="p-note">' + esc(note) + '</p>';
      } else info += itemList(sg.items, focusId);
    } else if (sg.kind === 'CIRCUIT') {
      info += itemList(sg.items, focusId) + (sg.cue ? '<p class="p-note small">' + esc(sg.cue) + '</p>' : '') +
        '<div class="row" style="margin-top:4px"><button class="btn outline small" data-act="p-round" data-v="-1">−1</button><b class="num" style="font-size:20px;min-width:96px">Rounds: ' + (u.circuitRounds[u.index] || 0) + '</b><button class="btn primary small" data-act="p-round" data-v="1">+1 round</button></div>';
    } else {
      const next = segs.slice(u.index + 1).find((s) => s.kind === 'WORK' || s.kind === 'CIRCUIT');
      if (next) {
        info += '<span class="eyebrow" style="margin-top:2px">Up next</span>';
        if (next.items.length === 1) { const n = next.items[0], nex = KW.get(n.exId); info += '<div class="p-ex" style="font-size:21px">' + esc(nex.name) + '</div><div class="small" style="font-weight:700;color:var(--work)">' + esc(doseText(n, nex)) + '</div>' + (n.kg != null ? kgStepper(n.exId, Player.kgOf(n)) : '') + '<p class="p-note small">' + esc(nex.cues[0]) + '</p>'; }
        else info += itemList(next.items, multi && multi.preview ? focusId : null);
      }
      // rate the set just finished
      let prevIdx = -1; for (let i = u.index - 1; i >= 0; i--) { const s = segs[i]; if (s.kind === 'WORK' && s.items.length === 1) { prevIdx = i; break; } }
      const prev = prevIdx >= 0 ? segs[prevIdx].items[0] : null;
      if (sg.kind === 'REST' && prev && S.settings.quickRate && KW.mainIds(plan).includes(prev.exId)) {
        const cur = u.setRpe[prevIdx];
        info += '<div class="stack-s" style="margin-top:6px;align-items:center"><span class="small" style="font-weight:700">How was that set of ' + esc(exName(prev.exId)) + '?</span><div class="rate">' +
          KW.Effort.levels.map((l) => '<button class="chip" data-act="p-rate" data-v="' + l.rpe + '" data-i="' + prevIdx + '" data-ex="' + prev.exId + '" aria-pressed="' + (cur === l.rpe) + '">' + l.label + '</button>').join('') + '</div>' +
          (ui.advice && ui.advice.idx === prevIdx ? (ui.advice.kind === 'lowered' ? '<b style="color:var(--rest)">Next sets: ' + W(ui.advice.kg) + '</b>' : '<button class="btn outline small" data-act="p-up" data-ex="' + prev.exId + '" data-v="' + ui.advice.kg + '">Go up to ' + W(ui.advice.kg) + ' for the next sets</button>') : '') + '</div>';
      }
    }
    const isMain = focusId && KW.mainIds(plan).includes(focusId);
    const extras = [];
    if (sg.kind === 'REST' || sg.kind === 'TRANSITION') extras.push('<button class="btn ghost small" data-act="p-extend">+15 s</button>');
    if (block && block.format === 'COOLDOWN') extras.push('<button class="btn outline small" data-act="p-skipcool">Skip cool-down</button>');
    if (sg.kind === 'WORK' || sg.kind === 'CIRCUIT') extras.push('<button class="btn ghost small" data-act="p-hurt" style="color:var(--bad)">This hurts</button>');
    if (isMain) { extras.push('<button class="btn ghost small" data-act="p-swap" data-v="' + focusId + '">' + I.swap + 'Swap</button>'); extras.push('<button class="btn ghost small" data-act="p-easier" data-v="' + focusId + '">' + I.down + 'Too hard</button>'); }
    const html = '<div class="player" role="region" aria-label="Workout"><div class="player-in">' +
      '<div class="p-head"><button class="icon-btn" data-act="p-end" aria-label="End session">' + I.close + '</button><div class="grow"><b style="color:' + color + '">' + esc(block ? KW.Gen.formatName(block.format) : '') + '</b><span class="small muted num" id="p-left">' + fmtTime(left / 1000) + ' left</span></div>' +
      '<button class="icon-btn" data-act="p-voice" aria-label="' + (S.settings.voice ? 'Mute voice' : 'Turn voice on') + '">' + (S.settings.voice ? I.vol : I.mute) + '</button></div>' +
      '<div class="timeline" style="margin-bottom:8px" aria-hidden="true">' + segs.map((s, i) => '<i style="flex:' + s.seconds + ';background:' + kindColor(s, plan) + ';opacity:' + (i < u.index ? .25 : i === u.index ? 1 : .55) + '"></i>').join('') + '</div>' +
      '<div class="p-body' + (sg.kind === 'REST' && S.settings.quickRate ? ' resting' : '') + '"><div class="p-fig">' + (focusId ? '<canvas id="p-canvas" aria-label="' + esc(exName(focusId)) + ' demonstration"></canvas>' : '') + (!Views.lib ? '<div class="loading" style="min-height:100%;position:absolute;inset:0"><div class="spinner"></div></div>' : '') + '</div>' +
      '<div class="p-info">' + info + '</div></div>' +
      '<div class="p-ctrl"><button class="side" data-act="p-prev" aria-label="Previous">' + I.prev + '</button><button class="main" data-act="p-toggle" style="background:' + color + '" aria-label="' + (u.running ? 'Pause' : 'Resume') + '">' + (u.running ? I.pause : I.play) + '</button><button class="side" data-act="p-skip" aria-label="Skip">' + I.next + '</button></div>' +
      '<div class="p-extra">' + extras.join('') + '</div></div></div>';
    app().innerHTML = html;
    const cv = $('#p-canvas');
    if (cv && focusId) {
      const synced = u.running && sg.kind === 'WORK' && !multi ? Player.rhythmPhase() : null;
      Views.mount(cv, focusId, { playing: u.running || sg.kind !== 'WORK', phase: synced, trace: true });
    }
  }
  /** Blocks with several moves (complex, AMRAP, ladder, chipper): the animation rotates through them, timed by each move's reps,
   *  and previews them all during the set-up and rest before. Tapping a move holds its animation; tapping it again resumes. */
  const Moves = {
    PREVIEW_MS: 6000,
    of(segs, i) {
      const sg = segs[i];
      if ((sg.kind === 'WORK' || sg.kind === 'CIRCUIT') && sg.items.length > 1) return { items: sg.items, preview: false };
      if (sg.kind === 'REST' || sg.kind === 'TRANSITION') {
        const nx = segs.slice(i + 1).find((s) => s.kind === 'WORK' || s.kind === 'CIRCUIT');
        if (nx && nx.items.length > 1) return { items: nx.items, preview: true };
      }
      return null;
    },
    ms(it) {
      const ex = KW.get(it.exId);
      const t = it.reps != null ? it.reps * (it.perSide ? 2 : 1) * ex.repSeconds : (it.seconds || 20);
      return Math.max(6000, t * 1000);
    },
    shown(m, sg, u) {
      const ids = m.items.map((it) => it.exId);
      if (ui.pin && ids.includes(ui.pin)) return ui.pin;
      const durs = m.items.map((it) => (m.preview ? Moves.PREVIEW_MS : Moves.ms(it)));
      const total = durs.reduce((a, b) => a + b, 0);
      let t = Math.max(0, sg.seconds * 1000 - u.remainingMs) % total;
      for (let k = 0; k < ids.length; k++) { if (t < durs[k]) return ids[k]; t -= durs[k]; }
      return ids[0];
    },
  };
  function itemList(items, shownId) {
    const tap = shownId != null && items.length > 1;
    const hint = tap ? '<p class="small muted" style="margin:2px 0 0">' + (ui.pin === shownId ? 'Holding this move. Tap it again to show them all in turn.' : 'Showing each move in turn. Tap a move to hold it.') + '</p>' : '';
    return '<div class="p-items">' + items.map((it) => { const ex = KW.get(it.exId); const kg = Player.u ? Player.kgOf(it) : it.kg; const on = tap && it.exId === shownId;
      return (tap ? '<button class="row p-move' + (on ? ' on' : '') + '" data-act="p-pin" data-v="' + it.exId + '" aria-pressed="' + (ui.pin === it.exId) + '" aria-current="' + (on ? 'true' : 'false') + '">' : '<div class="row">') + '<span class="grow" style="font-weight:700">' + esc(ex.name) + '</span><span class="small muted">' + esc(doseText(it, ex) || (it.note || '')) + '</span>' + (kg != null ? '<span class="kg small">' + KW.UnitFmt.short(kg, units()) + '</span>' : '') + (tap ? '</button>' : '</div>'); }).join('') + '</div>' + hint;
  }

  // ------------------------------------------------------------------ sheets
  function renderSheet() {
    let el = $('#sheet');
    if (!ui.sheet) { clearInterval(ui.testTimer); if (el) el.remove(); document.body.style.overflow = ''; return; }
    if (!el) { el = document.createElement('div'); el.id = 'sheet'; el.className = 'sheet-wrap'; document.body.appendChild(el); }
    document.body.style.overflow = 'hidden';
    const s = ui.sheet;
    let inner = '';
    if (s.type === 'ex') inner = sheetExercise(s);
    else if (s.type === 'swap') inner = sheetSwap(s);
    else if (s.type === 'prog') inner = sheetProgram(s);
    else if (s.type === 'sess') inner = sheetSession(s);
    else if (s.type === 'profile') inner = sheetProfile(s);
    else if (s.type === 'bells') inner = sheetBells(s);
    else if (s.type === 'guide') inner = sheetGuide(s);
    else if (s.type === 'test') inner = sheetTest(s);
    else if (s.type === 'assess') inner = sheetAssess(s);
    else if (s.type === 'pain') inner = sheetPain(s);
    else if (s.type === 'account') inner = sheetAccount();
    el.innerHTML = '<div class="scrim" data-act="sheet-close"></div><div class="sheet" role="dialog" aria-modal="true"><div class="grabber"></div><div class="sheet-in">' + inner + '</div></div>';
    afterSheet();
  }
  const sheetTop = (title, sub) => '<div class="sheet-top"><div class="stack-s" style="gap:2px">' + (sub ? '<span class="eyebrow">' + esc(sub) + '</span>' : '') + '<h2>' + esc(title) + '</h2></div><button class="icon-btn" data-act="sheet-close" aria-label="Close">' + I.close + '</button></div>';

  function sheetExercise(s) {
    const ex = KW.get(s.id);
    const clip = Views.clipFor(s.id);
    const view = s.view || (clip ? clip.view : 'SIDE');
    let h = sheetTop(ex.name, ex.pattern.replace('_', ' ').toLowerCase() + ' · level ' + ex.difficulty);
    if (clip) {
      h += '<div class="fig-box"><canvas id="ex-canvas" aria-label="' + esc(ex.name) + ' demonstration"></canvas><div class="fig-tools"><div class="mini-seg">' +
        [['SIDE', 'Side'], ['FRONT', 'Front'], ['THREEQ', 'Angle']].map(([v, l]) => '<button data-act="ex-view" data-v="' + v + '" aria-pressed="' + (view === v) + '">' + l + '</button>').join('') + '</div><div class="mini-seg">' +
        [[0.5, '½×'], [1, '1×']].map(([v, l]) => '<button data-act="ex-speed" data-v="' + v + '" aria-pressed="' + ((s.speed || 1) === v) + '">' + l + '</button>').join('') +
        '<button data-act="ex-angles" aria-pressed="' + !!s.angles + '">Angles</button></div></div></div>';
      h += '<div class="keys" role="group" aria-label="Key positions">' + clip.keys.map((k, i) => '<button class="key" data-act="ex-key" data-v="' + i + '" aria-pressed="' + (s.key === i) + '"><i>' + (i + 1) + '</i><span>' + esc(k.caption) + '</span></button>').join('') + '</div>';
      if (s.key != null) h += '<button class="btn outline small" style="align-self:flex-start" data-act="ex-key" data-v="-1">' + I.play + 'Play again</button>';
    } else if (!Views.libFailed) h += '<div class="fig-box" style="aspect-ratio:1;display:flex;align-items:center;justify-content:center"><div class="spinner"></div></div>';
    if (s.plan && S.plan) {
      const reason = S.plan.reasons[s.id];
      const item = KW.segmentsOf(S.plan).flatMap((x) => x.items).find((i) => i.exId === s.id && i.kg != null);
      if (item || reason) h += '<div class="card tint-work stack-s"><span class="eyebrow">Today</span>' + (item ? '<b class="kg" style="font-size:20px">' + W(item.kg) + '</b>' : '') + (reason ? '<p class="small">' + esc(reason) + '</p>' : '') + '</div>';
      if (KW.mainIds(S.plan).includes(s.id)) h += '<button class="btn outline" data-act="swap-open" data-v="' + s.id + '">' + I.swap + 'Swap for something else</button>';
    }
    const mus = (arr) => arr.map((m) => '<span class="tag">' + esc(MUSCLE()[m]) + '</span>').join('');
    h += '<div class="row wrap" style="gap:6px">' + mus(ex.primary) + ex.secondary.map((m) => '<span class="tag" style="opacity:.7">' + esc(MUSCLE()[m]) + '</span>').join('') + '</div>';
    h += '<section class="stack-s"><h3 style="font-size:17px">How to do it</h3><ol class="steps">' + ex.steps.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ol></section>';
    h += '<section class="stack-s"><h3 style="font-size:17px">Cues</h3>' + ex.cues.map((c) => '<div class="cue">' + esc(c) + '</div>').join('') + '</section>';
    if (ex.mistakes.length) {
      h += '<section class="stack"><h3 style="font-size:17px">Common mistakes</h3>';
      ex.mistakes.forEach((m, i) => {
        const fault = clip && m.faultKey >= 0 && clip.hasFault(i);
        h += '<div class="mistake"><b>' + esc(m.text) + '</b><span class="small muted">' + esc(m.fix) + '</span>' +
          (fault ? '<div class="dodont"><div class="stack-s"><canvas data-good="' + i + '"></canvas><span class="ok">Do this</span></div><div class="stack-s"><canvas data-bad="' + i + '"></canvas><span class="no">Not this</span></div></div>' : '') + '</div>';
      });
      h += '</section>';
    }
    h += '<section class="stack-s"><h3 style="font-size:17px">Breathing</h3><p class="muted">' + esc(ex.breathing) + '</p></section>';
    const links = [];
    if (ex.regression && KW.find(ex.regression)) links.push(['Easier', ex.regression]);
    if (ex.progression && KW.find(ex.progression)) links.push(['Harder', ex.progression]);
    if (links.length) h += '<section class="stack-s">' + links.map(([l, id]) => '<button class="li" data-act="ex" data-v="' + id + '"><span class="eyebrow" style="width:60px">' + l + '</span><b class="grow" style="font-weight:700">' + esc(exName(id)) + '</b><span class="chev">' + I.chev + '</span></button>').join('') + '</section>';
    if (ex.contraindications.length) h += '<p class="small muted">Left out of your plans if you set: ' + esc(ex.contraindications.map((c) => (LIMITS.find((x) => x[0] === c) || [0, c])[1].toLowerCase()).join(', ')) + '.</p>';
    return h;
  }
  function sheetSwap(s) {
    const plan = s.inSession ? Player.u.plan : S.plan;
    const cands = KW.Gen.swapCandidates(S, plan, s.id);
    let h = sheetTop('Swap ' + exName(s.id), 'Same job, safe for you');
    if (!cands.length) h += '<div class="empty">Nothing else fits your bells and level for this slot today.</div>';
    h += '<div class="card"><div class="list">' + cands.map((e) => { const rec = KW.WE.recommend(e, S); return '<button class="ex-row" data-act="swap-to" data-v="' + e.id + '"><canvas class="thumb" data-thumb="' + e.id + '" aria-hidden="true"></canvas><span class="stack-s" style="gap:1px"><span class="ex-name">' + esc(e.name) + '</span><span class="ex-dose">' + esc(e.primary.map((m) => MUSCLE()[m]).join(', ')) + '</span></span>' + (rec.kg != null ? '<span class="kg">' + W(rec.kg) + '</span>' : '<span></span>') + '</button>'; }).join('') + '</div></div>';
    return h;
  }
  function sheetProgram(s) {
    const p = KW.Programs.find(s.id); const enrolled = S.enrollment && S.enrollment.programId === p.id;
    let h = sheetTop(p.name, goalName(p.goal) + ' · ' + p.weeks + ' weeks · ' + p.daysPerWeek + ' days a week');
    h += '<p>' + esc(p.summary) + '</p><p class="small muted">' + esc(p.logic) + '</p>';
    const fit = KW.Coach.rank(S, today()).find((f) => f.program.id === p.id);
    if (fit && !enrolled) { const em = emphasisFor(p); h += '<div class="card flat stack-s"><span class="eyebrow">Why this fits you</span>' + fit.reasons.map((x) => '<span class="small">' + esc(whyText(x)) + '</span>').join('') + (em ? '<span class="small"><b>Emphasis: ' + esc(PATTERN_NAME[em] || em) + '</b></span>' : '') + '</div>'; }
    h += enrolled ? '<button class="btn outline" data-act="prog-leave">Leave this program</button>' : '<button class="btn primary big" data-act="prog-join" data-v="' + p.id + '">Start this program</button>';
    if (p.daysPerWeek > S.profile.daysPerWeek) h += '<p class="small muted">It asks for ' + p.daysPerWeek + ' days a week; you set ' + S.profile.daysPerWeek + '. Missed days roll forward, nothing is lost.</p>';
    const first = p.weekPlans[0];
    if (first.days && first.days.length) {
      h += '<section class="stack"><h3 style="font-size:17px">The sessions</h3>' + first.days.map((d, i) => '<div class="card flat stack-s"><span class="eyebrow">Day ' + (i + 1) + '</span><b>' + esc(d.name) + '</b><span class="small muted">' + esc(d.note) + '</span><span class="small">' + esc(d.blocks.map((b) => KW.Gen.formatName(b.format) + ': ' + b.moves.map((m) => exName(m[0])).join(', ')).join(' · ')) + '</span></div>').join('') + '</section>';
    }
    h += '<section class="stack-s"><h3 style="font-size:17px">Week by week</h3><div class="list">' + p.weekPlans.map((w, i) => '<div class="li" style="align-items:flex-start"><span class="tag num' + (w.deload ? ' rest' : '') + '">W' + (i + 1) + '</span><span class="small grow">' + esc(w.note) + '</span></div>').join('') + '</div></section>';
    return h;
  }
  function sheetSession(s) {
    const log = S.sessions.find((x) => x.id === s.id); if (!log) return sheetTop('Session');
    let h = sheetTop(log.title, dateOf(log.epochDay, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }));
    h += '<div class="stats"><div class="stat"><div class="v num">' + fmtTime(log.elapsedSeconds) + '</div><div class="l">Time</div></div><div class="stat"><div class="v num">' + W(log.volumeKg) + '</div><div class="l">Volume</div></div><div class="stat"><div class="v num">' + (log.sessionRpe || '–') + '</div><div class="l">Effort</div></div></div>';
    if (log.prs && log.prs.length) h += '<div class="card tint-warm stack-s">' + log.prs.map((p) => '<b>' + esc(p) + '</b>').join('') + '</div>';
    h += '<div class="card"><div class="list">' + log.results.map((r) => '<div class="li"><span class="grow stack-s" style="gap:1px"><b style="font-weight:700">' + esc(exName(r.exId)) + '</b><span class="small muted">' + (r.skipped ? 'Skipped' : r.doneReps + ' of ' + r.prescribedReps + ' reps' + (r.rpe ? ' · effort ' + r.rpe : '')) + '</span></span><span class="kg">' + (r.kg != null ? W(r.kg) : '') + '</span></div>').join('') + '</div></div>';
    h += '<button class="btn danger small" style="align-self:flex-start" data-act="sess-del" data-v="' + esc(log.id) + '">Delete this session</button>';
    return h;
  }
  const ASSESS_LEVELS = [[0, 'New'], [1, 'Learning'], [2, 'Confident']];
  function assessList(levels, act) {
    return '<div class="stack">' + KW.D.trackInfo.map((t) => '<div class="card flat stack-s"><b>' + esc(t.title) + '</b>' + seg(act + ':' + t.id, levels[t.id] == null ? 0 : levels[t.id], ASSESS_LEVELS) + '</div>').join('') + '</div>';
  }
  function sheetAssess(s) {
    return sheetTop('Where are you with these lifts?', 'Skill School') + '<p class="muted">Be honest: this decides where your skill tracks start. Confident means 10 clean reps without having to think about it. Confident is a test-out, not a pass: one session that meets the bar passes the track.</p>' + assessList(s.levels, 'assess-set') +
      '<button class="btn primary big" data-act="assess-save">Save</button>';
  }
  function sheetAccount() {
    const a = ui.acct || (ui.acct = { stage: 'email', email: '', err: null, busy: false });
    if (ui.storage === 'cloud' && Cloud.sess) {
      return sheetTop('Your account', 'Account') + '<p>Signed in as <b>' + esc(Cloud.sess.user.email) + '</b>.</p><p class="small muted">Your sessions, progress and settings are saved to your account and to this device, and appear on any phone where you sign in with this email.</p>' +
        (a.err ? '<div class="card tint-warm small">' + esc(a.err) + '</div>' : '') +
        '<button class="btn primary big" data-act="acct-sync"' + (a.busy ? ' disabled' : '') + '>' + (a.busy ? 'Syncing…' : 'Sync now') + '</button><button class="btn outline full" data-act="acct-out">Sign out</button>' +
        '<div class="divider"></div><p class="small muted">Deleting your account removes your email and everything stored in the cloud. The copy on this device stays.</p><button class="btn danger small" data-act="acct-delete" style="align-self:flex-start">Delete account and cloud data</button>';
    }
    let h = sheetTop(a.stage === 'code' ? 'Enter your code' : 'Sign in', 'Account');
    if (a.err) h += '<div class="card tint-warm small">' + esc(a.err) + '</div>';
    if (a.stage === 'code') {
      h += '<p class="muted">We emailed a sign-in code to <b>' + esc(a.email) + '</b>. Type it below. It works once and expires in an hour. Not there? Check your spam folder.</p><div class="field"><label for="acct-code">Code</label><input class="input num" id="acct-code" inputmode="numeric" autocomplete="one-time-code" maxlength="10" placeholder="Code from the email"></div>' +
        '<button class="btn primary big" data-act="acct-verify"' + (a.busy ? ' disabled' : '') + '>' + (a.busy ? 'Checking…' : 'Sign in') + '</button><button class="btn ghost full" data-act="acct-back">Use a different email</button>';
    } else {
      h += '<p class="muted">Enter your email. We send a one-time code, so there is no password to remember. New here? The same step creates your account.</p><div class="field"><label for="acct-email">Email</label><input class="input" id="acct-email" type="email" inputmode="email" autocomplete="email" autocapitalize="none" value="' + esc(a.email) + '" placeholder="you@example.com"></div>' +
        '<label class="row small" style="gap:10px;align-items:flex-start;margin:4px 0 8px"><input type="checkbox" id="acct-consent"' + (a.consent ? ' checked' : '') + ' style="margin-top:3px;width:20px;height:20px;flex:none"><span>I agree that my training and the health details I have given (health questionnaire answers, limitations, pain notes and body weight) are stored in my account so they also show on my other devices. I can withdraw this at any time by deleting the account. <a href="../privacy/" target="_blank" rel="noopener">Privacy policy</a></span></label>' +
        '<button class="btn primary big" data-act="acct-send"' + (a.busy ? ' disabled' : '') + '>' + (a.busy ? 'Sending…' : 'Email me a code') + '</button>' +
        '<p class="tiny faint">Stored with Supabase (in the EU), readable only by you. Codes are emailed through Gmail.</p>';
    }
    return h;
  }
  function sheetPain(s) {
    return sheetTop('Where does it hurt?', 'This hurts') + '<p class="muted">This exercise stops now. Anything left today that loads the same area is swapped for an alternative that avoids it.</p><div class="stack-s">' +
      KW.Soreness.areas.map((a) => '<button class="btn outline" data-act="pain-pick" data-v="' + a + '">' + SORE_NAME[a] + '</button>').join('') + '<button class="btn outline" data-act="pain-pick" data-v="none">Somewhere else</button></div>' +
      '<p class="small" style="color:var(--bad)">Sharp, sudden or worsening pain, numbness or chest pain: stop the workout and get it checked.</p>';
  }
  function sheetGuide(s) {
    const bg = KW.Guide.bellGuide(S.profile);
    const step = (n, t, b) => '<div class="card flat stack-s"><span class="eyebrow">Step ' + n + '</span><b>' + t + '</b>' + b + '</div>';
    return sheetTop('Your first day', 'Guide') + '<p class="muted">Five short steps. Read them once, then start an easy first session. You can come back here any time from Settings.</p><div class="stack">' +
      step(1, 'Pick the bell up safely', '<p class="small">Stand over the bell, feet hip-width. Push your hips back, keep your back long and grip the handle. Stand up by pushing the floor away with your legs, not by pulling with your back. Put it down the same way.</p>') +
      step(2, 'Learn the hinge', '<p class="small">Most kettlebell moves start with the hip hinge: hips go back, chest goes forward, back stays flat, knees bend a little. Practise it without a bell first, side-on to a mirror.</p>') +
      step(3, 'Rate your effort', '<p class="small">After each set you tap how it felt. The app uses this to choose your next bell and reps, so be honest:</p><div class="stack-s">' + ['could do many more reps', 'comfortable, 4 or more reps left', 'working hard, 2 or 3 reps left', '1 rep left at most', 'nothing left, or form slipped'].map((x, i) => '<span class="small"><b>' + (i + 1) + '</b> ' + x + '</span>').join('') + '</div>') +
      step(4, 'Choose your bells', '<p class="small">If you don\'t own any yet, these sizes suit your body and experience. Add your bells under Settings.</p>' + bg.map((x) => '<span class="small"><b>' + W(x.kg) + '</b> for ' + (x.forWhat === 'upper' ? 'presses, rows and upper-body work' : 'swings, squats and deadlifts') + '</span>').join('') + '<span class="small muted">One bell is enough to begin; the heavier one is the better first buy if you can only get one for the legs and hips.</span>') +
      step(5, 'Your first session', '<p class="small">It will feel easy on purpose. Move slowly, stop any set that hurts with the &ldquo;This hurts&rdquo; button, and finish with a little left in the tank.</p>') +
      '</div><button class="btn primary big" data-act="guide-done">' + (S.plan && !S.active && !S.sessions.length ? 'Start my first session' : 'Got it') + '</button>';
  }
  function sheetTest(s) {
    const t = KW.BellTests.get(s.id); const goal = t.reps + ' reps in ' + fmtTime(t.limitSec);
    let h = sheetTop(t.name, 'Bell test');
    if (s.phase === 'setup') {
      const loads = Array.from(new Set(KW.Equip.loads(S.equipment, 1).concat(s.kg != null ? [s.kg] : []))).sort((a, b) => a - b);
      h += '<p>' + esc(t.howTo) + '</p><div class="card flat"><b>' + esc(goal) + '</b></div>';
      if (!loads.length) return h + '<div class="card tint-warm small">Add a kettlebell in Settings first, then come back.</div>';
      h += '<div class="stack-s"><span class="label">Test with</span><div class="chips">' + loads.map((k) => chip('test-kg', k, W(k), Math.abs(k - s.kg) < 0.01)).join('') + '</div></div>' +
        '<button class="btn primary big" data-act="test-start">Start test</button><button class="btn ghost full" data-act="test-manual">I already did it: enter my result</button>';
    } else if (s.phase === 'run') {
      h += '<div class="stack" style="align-items:center;text-align:center"><span class="small muted">' + esc(goal) + ' · ' + W(s.kg) + '</span><div class="timer num" id="t-clock">0:00 / ' + fmtTime(t.limitSec) + '</div>' +
        '<div class="num" style="font-size:64px;font-weight:900;line-height:1" id="t-reps">' + s.reps + '</div><span class="small muted">reps</span></div>' +
        '<div class="row"><button class="btn outline" data-act="test-rep" data-v="-1">−1</button><button class="btn primary big grow" data-act="test-rep" data-v="1">+1 rep</button></div><button class="btn outline full" data-act="test-finish">Finish</button>';
    } else if (s.phase === 'result') {
      h += '<p class="muted">Check the numbers, then save. ' + esc(goal) + ' with ' + W(s.kg) + '.</p><div class="grid2"><div class="field"><label for="t-reps-in">Reps</label><input class="input num" id="t-reps-in" data-tf="reps" type="number" inputmode="numeric" min="0" value="' + s.reps + '"></div>' +
        '<div class="field"><label>Time (min : sec)</label><div class="row"><input class="input num" data-tf="min" type="number" inputmode="numeric" min="0" value="' + Math.floor(s.secs / 60) + '" aria-label="Minutes"><input class="input num" data-tf="sec" type="number" inputmode="numeric" min="0" max="59" value="' + (s.secs % 60) + '" aria-label="Seconds"></div></div></div>' +
        sw('test-form', 'My form held on every rep', s.form) + '<button class="btn primary big" data-act="test-save">Save result</button>';
    } else {
      h += s.passed ? '<div class="card tint-work stack-s"><span class="eyebrow">Passed</span><b>' + esc(s.msg) + '</b></div>' : '<div class="card tint-warm stack-s"><span class="eyebrow">Not yet</span><b>Keep training at this bell and try again in two to four weeks.</b></div>';
      h += '<button class="btn primary big" data-act="sheet-close">Done</button>';
    }
    return h;
  }
  function sheetProfile(s) {
    const d = s.draft;
    let h = sheetTop('Your profile');
    h += profileFields(d, true);
    h += '<button class="btn primary big" data-act="profile-save">Save</button>';
    return h;
  }
  function sheetBells(s) {
    let h = sheetTop('Your bells');
    h += bellFields(s.draft);
    h += '<button class="btn primary big" data-act="bells-save">Save</button>';
    return h;
  }

  // ------------------------------------------------------------------ shared form pieces (onboarding + settings)
  function profileFields(d, all) {
    const u = d.units || S.settings.units;
    const w = u === 'KG' ? Math.round(d.profile.weightKg) : Math.round(d.profile.weightKg * KW.LB_PER_KG);
    let h = '<div class="field"><label for="f-name">First name (optional)</label><input class="input" id="f-name" data-f="name" value="' + esc(d.profile.name) + '" autocomplete="given-name"></div>' +
      '<div class="grid2"><div class="field"><label for="f-age">Age</label><input class="input num" id="f-age" data-f="age" type="number" inputmode="numeric" min="14" max="99" value="' + d.profile.age + '"></div>' +
      '<div class="field"><label for="f-weight">Bodyweight (' + (u === 'KG' ? 'kg' : 'lb') + ')</label><input class="input num" id="f-weight" data-f="weight" type="number" inputmode="decimal" min="30" max="400" value="' + w + '"></div></div>' +
      '<div class="grid2"><div class="field"><label for="f-height">Height (cm)</label><input class="input num" id="f-height" data-f="height" type="number" inputmode="numeric" min="120" max="230" value="' + Math.round(d.profile.heightCm) + '"></div>' +
      '<div class="field"><span class="label">Units</span>' + seg('f-units', u, [['KG', 'kg'], ['LB', 'lb']]) + '</div></div>' +
      '<div class="field"><span class="label">Sex (sets starting weights)</span>' + seg('f-sex', d.profile.sex, [['FEMALE', 'Female'], ['MALE', 'Male'], ['UNSPECIFIED', 'Prefer not to say']]) + '</div>';
    if (all) {
      h += '<div class="field"><span class="label">Your kettlebell experience</span><div class="stack-s">' + EXPERIENCE.map(([v, t]) => '<button class="opt" data-act="f-exp" data-v="' + v + '" aria-pressed="' + (d.profile.experience === v) + '"><span class="radio"></span><span><b>' + esc(t) + '</b></span></button>').join('') + '</div></div>' + strengthFields(d) +
        '<div class="field"><span class="label">Main goal</span><div class="chips">' + GOALS.map(([v, l]) => chip('f-goal', v, l, d.profile.primaryGoal === v)).join('') + '</div></div>' +
        '<div class="field"><span class="label">Also want (optional)</span><div class="chips">' + GOALS.filter((g) => g[0] !== d.profile.primaryGoal).map(([v, l]) => chip('f-goal2', v, l, d.profile.secondaryGoal === v)).join('') + '</div></div>' +
        scheduleFields(d) + limitFields(d);
    }
    return h;
  }
  function strengthFields(d) {
    return '<div class="field"><span class="label">Strength outside kettlebells</span><p class="small muted">Gym lifts do not make you a kettlebell lifter, so the app keeps this apart from your kettlebell skill.</p><div class="stack-s">' +
      STRENGTH.map(([v, t, s]) => '<button class="opt" data-act="f-str" data-v="' + v + '" aria-pressed="' + ((d.profile.strength || 'NONE') === v) + '"><span class="radio"></span><span><b>' + esc(t) + '</b><span class="small muted">' + esc(s) + '</span></span></button>').join('') + '</div></div>' +
      '<div class="field"><span class="label">Gym or sport days per week</span>' + seg('f-other', d.profile.otherDays || 0, [[0, '0'], [1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5']]) + '<p class="small muted">The coach plans around them so kettlebell days do not pile on top of hard gym days.</p></div>';
  }
  function scheduleFields(d) {
    return '<div class="field"><span class="label">Training days per week</span>' + seg('f-days', d.profile.daysPerWeek, [[2, '2'], [3, '3'], [4, '4'], [5, '5'], [6, '6']]) + '</div>' +
      '<div class="field"><span class="label">Session length</span>' + lengthSeg('f-mins', d.profile.preferredMinutes) +
      '<p class="small muted">The time is main work; a 3-minute warm-up and a 2-minute cool-down come on top. More work each week means faster progress, especially for muscle and conditioning. Express keeps the whole session to 20 minutes for busy days.</p></div>';
  }
  function limitFields(d) {
    const p = d.profile;
    let h = '<div class="field"><span class="label">Anything to work around?</span><p class="small muted">Movements that could aggravate these are left out automatically.</p><div class="chips">' + LIMITS.map(([v, l]) => chip('f-lim', v, l, p.limitations.includes(v))).join('') + '</div></div>';
    h += '<div class="field"><span class="label">Quick readiness check</span><p class="small muted">Answer honestly. It only changes how cautious your plan is.</p><div class="stack-s">' +
      PARQ.map((q, i) => '<div class="card flat" style="padding:12px"><p class="small" style="margin-bottom:8px">' + esc(q) + '</p>' + seg('f-parq:' + i, p.parqYes.includes(i) ? 'yes' : 'no', [['no', 'No'], ['yes', 'Yes']]) + '</div>').join('') + '</div></div>';
    if (p.parqYes.length || p.limitations.includes('RECENT_SURGERY')) {
      h += '<div class="card tint-warm stack-s"><b>Let\'s be careful</b><p class="small">Based on your answers, please talk to a doctor before starting harder training. Until you confirm, only low-risk, controlled movements are used.</p>' +
        sw('f-clear', 'My doctor has cleared me for exercise', p.medicalClearance) + '</div>';
    }
    return h;
  }
  function bellFields(d) {
    const u = d.units || S.settings.units;
    const eq = d.equipment;
    const sizes = u === 'KG' ? KW.STANDARD_KG : KW.STANDARD_LB.map((lb) => Math.round(lb / KW.LB_PER_KG * 100) / 100);
    const label = (kg, i) => (u === 'KG' ? kg + ' kg' : KW.STANDARD_LB[i] + ' lb');
    const cnt = (kg) => eq.bells.filter((b) => Math.abs(b - kg) < 0.01).length;
    let h = '<p class="small muted">Tap each bell you own. Use + for a matching pair; pairs unlock double-bell work.</p><div class="bell-grid">' + sizes.map((kg, i) => {
      const n = cnt(kg);
      return '<div class="bell' + (n ? ' on' : '') + '"><b>' + label(kg, i) + '</b>' + (n ? '<div class="stepper"><button data-act="bell-dec" data-v="' + kg + '" aria-label="Remove one">−</button><span>' + n + '</span><button data-act="bell-inc" data-v="' + kg + '" aria-label="Add one">+</button></div>' : '<button class="btn small outline" data-act="bell-inc" data-v="' + kg + '">Add</button>') + '</div>';
    }).join('') + '</div>';
    h += '<div class="field"><span class="label">Also have</span><div class="chips">' + EXTRAS.map(([v, l]) => chip('f-extra', v, l, eq.extras.includes(v))).join('') + '</div></div>' +
      '<div class="field"><span class="label">Space to train</span>' + seg('f-space', eq.space, SPACE) + '</div>';
    return h;
  }

  // ------------------------------------------------------------------ onboarding
  const OB_STEPS = ['welcome', 'about', 'experience', 'goals', 'week', 'safety', 'bells', 'assess', 'ready'];
  function viewOnboarding() {
    if (!ui.obDraft) ui.obDraft = { profile: clone(S.profile), equipment: clone(S.equipment), units: S.settings.units, accepted: false, assess: {} };
    const d = ui.obDraft, step = OB_STEPS[ui.ob];
    const dots = '<div class="progress-dots" aria-hidden="true">' + OB_STEPS.slice(1).map((_, i) => '<i class="' + (i < ui.ob ? 'on' : '') + '"></i>').join('') + '</div>';
    let body = '', next = 'Continue', canNext = true, back = ui.ob > 0;
    if (step === 'welcome') {
      body = '<div class="hero"><span class="brand">' + I.bell + 'KETTLEWISE</span><h1>Your strongest twenty minutes.</h1><canvas class="hero-fig" id="ob-fig" aria-label="A kettlebell swing"></canvas><p class="muted">A complete kettlebell session every day, built from the bells you own, at the right weight for your body, coached out loud while you train.</p>' +
        '<div class="card flat small muted">Kettlewise gives general fitness guidance, not medical advice. Check with a doctor before starting a new exercise programme, especially if you have a health condition. Stop any exercise that causes pain.</div>' +
        '<label class="row small" style="gap:12px;align-items:flex-start"><input type="checkbox" id="ob-accept" ' + (d.accepted ? 'checked' : '') + ' style="width:22px;height:22px;accent-color:var(--work);flex:none"><span>I understand this is fitness guidance, not medical advice.</span></label></div>';
      next = 'Get started'; canNext = d.accepted; back = false;
    } else if (step === 'about') body = '<h2 style="font-size:26px">About you</h2><p class="muted">Bodyweight, age and sex set your first bells; every session after that adapts to how you lift.</p>' + profileFields(d, false);
    else if (step === 'experience') body = '<h2 style="font-size:26px">Your kettlebell experience</h2><div class="stack-s">' + EXPERIENCE.map(([v, t, s]) => '<button class="opt" data-act="f-exp" data-v="' + v + '" aria-pressed="' + (d.profile.experience === v) + '"><span class="radio"></span><span><b>' + esc(t) + '</b><span class="small muted">' + esc(s) + '</span></span></button>').join('') + '</div>' + strengthFields(d);
    else if (step === 'goals') body = '<h2 style="font-size:26px">Your goals</h2><div class="field"><span class="label">Main goal</span><div class="stack-s">' + GOALS.map(([v, l]) => '<button class="opt" data-act="f-goal" data-v="' + v + '" aria-pressed="' + (d.profile.primaryGoal === v) + '"><span class="radio"></span><b>' + esc(l) + '</b></button>').join('') + '</div></div>' +
      '<div class="field"><span class="label">Also want (optional)</span><div class="chips">' + GOALS.filter((g) => g[0] !== d.profile.primaryGoal).map(([v, l]) => chip('f-goal2', v, l, d.profile.secondaryGoal === v)).join('') + '</div></div>';
    else if (step === 'week') body = '<h2 style="font-size:26px">Your week</h2><p class="muted">Pick how long you want to train. A 3-minute warm-up and a 2-minute cool-down are added on top, and every session fits its time exactly.</p>' + scheduleFields(d);
    else if (step === 'safety') body = '<h2 style="font-size:26px">Keep it safe</h2>' + limitFields(d);
    else if (step === 'bells') {
      body = '<h2 style="font-size:26px">Your bells</h2>' + bellFields(d);
      if (!d.equipment.bells.length) {
        const bg = KW.Guide.bellGuide(d.profile);
        body += '<p class="small muted">No bells yet? Continue anyway: you get bodyweight sessions and advice on which bell to buy first.</p><div class="card flat stack-s"><span class="eyebrow">Bells to start with</span>' +
          bg.map((x) => '<span class="small"><b>' + KW.UnitFmt.weight(x.kg, d.units) + '</b> for ' + (x.forWhat === 'upper' ? 'presses, rows and upper-body work' : 'swings, squats and deadlifts') + '</span>').join('') +
          '<span class="small muted">One bell is enough to begin; the heavier one is the better first buy if you can only get one for the legs and hips.</span></div>';
      }
    } else if (step === 'assess') {
      body = '<h2 style="font-size:26px">Where are you with these lifts?</h2><p class="muted">Be honest: this decides where your skill tracks start. Confident means 10 clean reps without having to think about it.</p>' + assessList(d.assess, 'ob-assess');
      next = 'Continue';
    } else if (step === 'ready') {
      const st = Object.assign(clone(S), { profile: d.profile, equipment: d.equipment, settings: Object.assign({}, S.settings, { units: d.units }) });
      const nb = KW.Insights.nextBell(st);
      body = '<div class="hero"><h1 style="font-size:36px">You\'re all set.</h1><p class="muted">Your first session is ready. Weights adapt every time you train: rate each set honestly and the next session follows.</p>' +
        (nb && !d.equipment.bells.length ? '<div class="card tint-warm stack-s"><span class="eyebrow">Your first bell</span><b>' + KW.UnitFmt.weight(nb.kg, d.units) + '</b><span class="small">' + esc(nb.why.replace(/\d+(\.\d+)? kg/g, KW.UnitFmt.weight(nb.kg, d.units))) + '</span></div>' : '') + '</div>';
      next = 'Build my first workout';
    }
    return '<div class="ob"><main class="page">' + (ui.ob > 0 ? dots : '') + body + '</main><div class="ob-foot"><div>' + (back ? '<button class="btn outline" data-act="ob-back" aria-label="Back">' + I.back + '</button>' : '') +
      '<button class="btn primary big grow" data-act="ob-next"' + (canNext ? '' : ' disabled') + '>' + esc(next) + '</button></div></div></div>';
  }
  function afterOnboarding() {
    const cv = $('#ob-fig');
    if (cv) { if (Views.lib) Views.mount(cv, 'two_hand_swing', { trace: true }); }
    const acc = $('#ob-accept'); if (acc) acc.addEventListener('change', () => { ui.obDraft.accepted = acc.checked; render(); });
    bindDraftInputs(ui.obDraft);
  }
  function bindDraftInputs(d) {
    document.querySelectorAll('[data-f]').forEach((inp) => {
      inp.addEventListener('change', () => {
        const v = inp.value, f = inp.dataset.f, n = parseFloat(v);
        if (f === 'name') d.profile.name = v.trim().slice(0, 40);
        if (f === 'age' && n > 0) d.profile.age = Math.max(14, Math.min(99, Math.round(n)));
        if (f === 'height' && n > 0) d.profile.heightCm = Math.max(120, Math.min(230, n));
        if (f === 'weight' && n > 0) d.profile.weightKg = Math.max(30, Math.min(250, KW.UnitFmt.toKg(n, d.units || S.settings.units)));
      });
    });
  }
  function finishOnboarding() {
    const d = ui.obDraft;
    S.profile = d.profile; S.equipment = d.equipment; S.settings.units = d.units; S.onboarded = true;
    if (d.assess && Object.keys(d.assess).length) Actions.saveAssessment(d.assess);
    ui.obDraft = null; ui.ob = 0; ui.tab = 'today';
    generate({ minutes: S.profile.preferredMinutes });
    Store.saveAll(); render(); window.scrollTo(0, 0);
  }

  // ------------------------------------------------------------------ after-render hooks
  function afterTab() {
    const q = $('#lib-q');
    if (q) {
      q.addEventListener('input', () => { ui.libQuery = q.value; const pos = q.selectionStart; render(); const n = $('#lib-q'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) { /* ignore */ } } });
    }
    const imp = $('#import-file');
    if (imp) imp.addEventListener('change', () => importBackup(imp.files && imp.files[0]));
  }
  function afterSheet() {
    const s = ui.sheet; if (!s) return;
    Views.thumbs($('#sheet'));
    if (s.type === 'ex') {
      const cv = $('#ex-canvas');
      const clip = Views.clipFor(s.id);
      if (cv && clip) {
        const f = Views.mount(cv, s.id, { view: s.view || clip.view, speed: s.speed || 1, angles: !!s.angles, phase: s.key != null ? clip.keyPhase(s.key) : null, guide: getComputedStyle(document.documentElement).getPropertyValue('--rest').trim() });
        s.fig = f;
      }
      if (clip) {
        const ex = KW.get(s.id);
        document.querySelectorAll('#sheet canvas[data-good]').forEach((c) => { const i = +c.dataset.good; requestAnimationFrame(() => paintStill(c, clip, ex, clip.landmarks(clip.keyPhase(clip.faultKey(i))), [21, 128, 61], s.view)); });
        document.querySelectorAll('#sheet canvas[data-bad]').forEach((c) => { const i = +c.dataset.bad; requestAnimationFrame(() => paintStill(c, clip, ex, clip.faultLandmarks(i), [185, 28, 28], s.view)); });
      }
    }
    if (s.type === 'profile') bindDraftInputs(s.draft);
    if (s.type === 'test') {
      clearInterval(ui.testTimer);
      if (s.phase === 'run') {
        const t = KW.BellTests.get(s.id);
        ui.testTimer = setInterval(() => { const c = $('#t-clock'); if (!c || !ui.sheet || ui.sheet.phase !== 'run') { clearInterval(ui.testTimer); return; } c.textContent = fmtTime((Date.now() - s.startedAt) / 1000) + ' / ' + fmtTime(t.limitSec); }, 500);
      }
      document.querySelectorAll('#sheet [data-tf]').forEach((inp) => inp.addEventListener('change', () => {
        const n = Math.max(0, Math.round(parseFloat(inp.value) || 0)), f = inp.dataset.tf;
        if (f === 'reps') s.reps = n;
        else { const m = f === 'min' ? n : Math.floor(s.secs / 60), sc = f === 'sec' ? Math.min(59, n) : s.secs % 60; s.secs = m * 60 + sc; }
      }));
    }
  }
  function paintStill(c, clip, ex, L, tint, view) {
    if (L && Views.has3d() && c.clientWidth) {
      Views.figs.push(new window.KW3D.Figure(c, { clip, view: view || clip.view, dark: Views.dark(), still: L, tint, trace: false, playing: false, background: 'stage' }));
      return;
    }
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(c.clientWidth * dpr), h = Math.round(c.clientHeight * dpr); if (!w || !h || !L) return;
    c.width = w; c.height = h;
    Fig.paint(c.getContext('2d'), w, h, L, clip, { view: view || clip.view, dark: Views.dark(), prim: [], sec: [], tint, trace: false });
  }

  // ================================================================== data export / import
  async function download(filename, text, type) {
    try {
      const dl = window.claude && window.claude.use ? await window.claude.use('downloads') : null;
      if (!dl) {
        // a stand-alone copy (not inside Claude): an ordinary download link
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = filename;
        document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); return;
      }
      await dl.save({ filename, data: new Blob([text], { type }) });
    } catch (e) { if (!e || e.code !== 'cancelled') toast('The file wasn\'t saved.'); }
  }
  function exportBackup() {
    S.settings.lastBackupDay = today(); Store.save('core');
    const data = Object.assign({}, S, { exportedAt: new Date().toISOString(), app: 'kettlewise-web' });
    download('kettlewise-backup-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify(data), 'application/json');
  }
  function exportCsv() {
    const rows = ['date,session,exercise,kg,prescribed_reps,done_reps,rpe,completion,skipped,session_minutes,calories_estimate,volume_kg,set_efforts'];
    for (const s of S.sessions) for (const r of s.results) {
      rows.push([new Date(s.epochDay * DAY).toISOString().slice(0, 10), s.title.replace(/,/g, ' '), exName(r.exId).replace(/,/g, ' '), r.kg != null ? r.kg : '', r.prescribedReps, r.doneReps, r.rpe != null ? r.rpe : '', r.completion.toFixed(2), r.skipped, Math.floor(s.elapsedSeconds / 60), s.calories, s.volumeKg.toFixed(1), (r.setEfforts || []).join(' ')].join(','));
    }
    download('kettlewise-history.csv', rows.join('\n') + '\n', 'text/csv');
  }
  function importBackup(file) {
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) { toast('That file is too large to be a Kettlewise backup.'); return; }
    const rd = new FileReader();
    rd.onload = () => {
      try {
        const d = JSON.parse(rd.result);
        if (!d || typeof d !== 'object' || !d.profile || !Array.isArray(d.sessions)) throw new Error('shape');
        const ok = (x) => x && typeof x === 'object';
        if (!ok(d.equipment) || !Array.isArray(d.equipment.bells) || !d.equipment.bells.every((b) => typeof b === 'number' && b > 0 && b < 200)) throw new Error('bells');
        confirmDialog('Replace your data?', 'Importing replaces your profile, bells and all ' + S.sessions.length + ' logged sessions with the ' + d.sessions.length + ' in the file.', 'Import', () => {
          const next = normalize(d);
          next.sessions = next.sessions.filter((s) => s && typeof s.id === 'string' && /^[A-Za-z0-9_.:+-]{1,80}$/.test(s.id) && Array.isArray(s.results));
          next.active = null; next.plan = null; next.onboarded = true;
          S = next; ensurePlan(); Store.replaceAll(); render(); toast('Backup imported.');
        });
      } catch (e) { toast('That isn\'t a Kettlewise backup file.'); }
    };
    rd.readAsText(file);
  }

  // ================================================================== events
  document.addEventListener('click', (ev) => {
    const el = ev.target.closest('[data-act]'); if (!el) return;
    const act = el.dataset.act, v = el.dataset.v;
    const [a, arg] = act.split(':');
    const d = ui.sheet && ui.sheet.draft ? ui.sheet.draft : ui.obDraft;
    switch (a) {
      case 'tab': ui.tab = v; ui.sheet = null; render(); window.scrollTo(0, 0); break;
      case 'start': Actions.startSession(); break;
      case 'tech-known': if (!S.learned.includes(v)) S.learned = S.learned.concat([v]); Store.saveAll(); render(); break;
      case 'resume': Actions.resumeSession(); break;
      case 'drop-active': confirmDialog('End the paused session?', 'You can still rate and save what you did.', 'End and rate', () => { Player.restore(S.active); Player.finishNow(); Actions.toSummary(); }); break;
      case 'another': generate({ minutes: S.profile.preferredMinutes }); render(); break;
      case 'opt-min': planOpt.minutes = +v; render(); break;
      case 'opt-focus': planOpt.focus = v; render(); break;
      case 'opt-int': planOpt.intensity = v === 'AUTO' ? null : v; render(); break;
      case 'rebuild': generate({ minutes: planOpt.minutes || S.plan.minutes, focus: planOpt.focus, intensity: planOpt.intensity }); render(); toast('New session built.'); break;
      case 'shuffle': generate({ minutes: planOpt.minutes || S.plan.minutes, focus: planOpt.focus, intensity: planOpt.intensity, shuffle: true }); render(); toast('Different moves, same plan.'); break;
      // account
      case 'acct-open': ui.acct = { stage: 'email', email: '', err: null, busy: false }; ui.sheet = { type: 'account' }; renderSheet(); break;
      case 'acct-back': ui.acct.stage = 'email'; ui.acct.err = null; renderSheet(); break;
      case 'acct-send': {
        const em = (($('#acct-email') || {}).value || '').trim().toLowerCase(); const A = ui.acct; A.email = em;
        A.consent = !!($('#acct-consent') || {}).checked;
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) { A.err = 'Enter a valid email address.'; renderSheet(); break; }
        if (!A.consent) { A.err = 'Tick the box to agree to storing your training and health details in the account, or keep using Kettlewise without one.'; renderSheet(); break; }
        S.accountConsentAt = Date.now(); Store.writeLocal(); Store.save('core', 0);
        A.busy = true; A.err = null; renderSheet();
        Cloud.sendCode(em).then(() => { A.busy = false; A.stage = 'code'; renderSheet(); }).catch((e) => { A.busy = false; A.err = e.message || 'Could not send the code.'; renderSheet(); });
        break;
      }
      case 'acct-verify': {
        const code = (($('#acct-code') || {}).value || '').replace(/\s+/g, ''); const A = ui.acct;
        if (!/^\d{6,10}$/.test(code)) { A.err = 'Enter the code from the email (digits only).'; renderSheet(); break; }
        A.busy = true; A.err = null; renderSheet();
        Cloud.verify(A.email, code).then(async () => {
          Store.db = Cloud.db(); Store.uid = Cloud.sess.user.id; Store.base = 'data/users/' + Store.uid; ui.storage = 'cloud';
          try {
            const remote = await Store.load();
            S = normalize(mergeStates(S && S.onboarded ? normalize(S) : null, remote ? normalize(remote) : null) || S);
            ensurePlan(); await Store.replaceAll();
          } catch (e) { ui.storageNote = 'Signed in, but the first sync did not finish. It will retry when you next save.'; }
          A.busy = false; A.err = null; ui.sheet = null; renderSheet(); render(); toast('Signed in. Your training is synced.');
        }).catch((e) => { A.busy = false; A.err = e.message || 'Sign-in failed.'; renderSheet(); });
        break;
      }
      case 'acct-sync': {
        const A = ui.acct; A.busy = true; A.err = null; renderSheet();
        (async () => { try { const remote = await Store.load(); S = normalize(mergeStates(normalize(S), remote ? normalize(remote) : null)); ensurePlan(); await Store.replaceAll(); ui.storageNote = null; toast('Synced.'); } catch (e) { A.err = e && e.code === 'revoked' ? 'You were signed out. Sign in again.' : 'Could not reach your account. Your training is safe on this device.'; } A.busy = false; renderSheet(); render(); })();
        break;
      }
      case 'acct-out': confirmDialog('Sign out?', 'Your training stays on this device. Sign in again to resume syncing.', 'Sign out', async () => { await Cloud.signOut(); Store.db = null; ui.storage = 'local'; ui.sheet = null; renderSheet(); render(); toast('Signed out.'); }); break;
      case 'acct-delete': confirmDialog('Delete your account?', 'This removes your email and all training stored in the cloud, and cannot be undone. The copy on this device stays.', 'Delete account', async () => {
        try { await Cloud.rest('/rpc/delete_my_account', { method: 'POST', body: {} }); await Cloud.signOut(); Store.db = null; ui.storage = 'local'; ui.sheet = null; renderSheet(); render(); toast('Account deleted.'); }
        catch (e) { ui.acct.err = 'Could not delete the account right now. Try again, or contact support.'; renderSheet(); }
      }, true); break;
      // coach, guide, review, soreness
      case 'today-more': S.settings.todayFull = true; Store.save('core'); render(); break;
      case 'today-less': S.settings.todayFull = false; Store.save('core'); render(); break;
      case 'pass-ok': ui.lastPassed = []; render(); break;
      case 'guide-open': ui.sheet = { type: 'guide' }; renderSheet(); break;
      case 'guide-skip': S.settings.guideSeen = true; Store.save('core'); render(); break;
      case 'guide-done': { const first = S.plan && !S.active && !S.sessions.length; S.settings.guideSeen = true; Store.save('core'); ui.sheet = null; render(); if (first) Actions.startSession(); break; }
      case 'review-yes': case 'review-no': {
        const rv = Actions.reviewAnswer(a === 'review-yes'); render();
        if (rv && a === 'review-yes') toast(rv.call === 'MOVE_AHEAD' ? 'Moved ahead one week.' : rv.call === 'REPEAT' ? 'This week repeats.' : rv.call === 'DELOAD' ? 'Lighter week for the next six days.' : 'Carrying on.');
        break;
      }
      case 'rest-session': {
        const p = KW.D.presets.find((x) => x.id === KW.Guide.REST_DAY_PRESET);
        if (p) { generate({ minutes: S.profile.preferredMinutes, focus: p.focus, intensity: p.intensity, format: p.format, preferred: p.preferred, presetId: p.id }); render(); window.scrollTo({ top: 0, behavior: 'smooth' }); toast('Today is now an easy mobility session.'); }
        break;
      }
      case 'sore-toggle': {
        const t = today(); const cur = S.sore && S.sore.epochDay === t ? S.sore.areas : [];
        const on = !cur.includes(v); const next = on ? cur.concat([v]) : cur.filter((x) => x !== v);
        const swaps = Actions.setSore(next); ui.soreNote = on ? soreNoteFor(swaps, true) : null; render(); break;
      }
      case 'sore-still': {
        const t = today(); const cur = S.sore && S.sore.epochDay === t ? S.sore.areas : [];
        const next = Array.from(new Set(cur.concat(KW.AppState.recentPain(S, t))));
        ui.soreNote = soreNoteFor(Actions.setSore(next), true); render(); break;
      }
      case 'sore-fine': Actions.clearRecentPain(); render(); break;
      case 'prog-all': ui.showAllPrograms = true; render(); break;
      // skill school
      case 'track-practise': Actions.practiseTrack(v); ui.tab = 'today'; render(); window.scrollTo(0, 0); toast('Today is now a practice session for ' + TRACK_TITLE(v).toLowerCase() + '.'); break;
      case 'track-test': Actions.testTrack(v); ui.tab = 'today'; render(); window.scrollTo(0, 0); toast('Your test session is ready.'); break;
      case 'track-stop': Actions.stopPractising(v); render(); break;
      case 'assess-open': ui.sheet = { type: 'assess', levels: Object.assign({}, S.assessment) }; renderSheet(); break;
      case 'assess-set': ui.sheet.levels[arg] = +v; renderSheetKeep(); break;
      case 'assess-save': Actions.saveAssessment(ui.sheet.levels); ui.sheet = null; if (!S.active) refreshPlan(); Store.saveAll(); render(); toast('Saved. Your skill tracks start from here.'); break;
      case 'ob-assess': ui.obDraft.assess[arg] = +v; rerenderForm(); break;
      // bell tests
      case 'test-open': { const tst = KW.BellTests.get(v); ui.sheet = { type: 'test', id: v, phase: 'setup', kg: KW.BellTests.suggestedKg(tst, S), reps: 0, secs: 0, form: true }; renderSheet(); break; }
      case 'test-kg': ui.sheet.kg = +v; renderSheetKeep(); break;
      case 'test-start': ui.sheet.phase = 'run'; ui.sheet.startedAt = Date.now(); ui.sheet.reps = 0; renderSheetKeep(); break;
      case 'test-manual': { const tst = KW.BellTests.get(ui.sheet.id); ui.sheet.phase = 'result'; ui.sheet.reps = tst.reps; ui.sheet.secs = tst.limitSec; renderSheetKeep(); break; }
      case 'test-rep': { const sh = ui.sheet; sh.reps = Math.max(0, sh.reps + +v); const el2 = $('#t-reps'); if (el2) el2.textContent = sh.reps; break; }
      case 'test-finish': { const sh = ui.sheet; sh.secs = Math.round((Date.now() - sh.startedAt) / 1000); sh.phase = 'result'; renderSheetKeep(); break; }
      case 'test-form': ui.sheet.form = !ui.sheet.form; renderSheetKeep(); break;
      case 'test-save': { const sh = ui.sheet; const tst = KW.BellTests.get(sh.id); const r = Actions.saveTest(tst, sh.kg, sh.reps, sh.secs, sh.form); sh.phase = 'done'; sh.passed = r.passed; sh.msg = r.msg; render(); break; }
      // "this hurts" in a session
      case 'p-hurt': { const was = Player.u.running; Player.pause(); ui.sheet = { type: 'pain', inSession: true, wasRunning: was }; renderSheet(); break; }
      case 'pain-pick': {
        const was = ui.sheet && ui.sheet.wasRunning; ui.sheet = null; renderSheet();
        const r = Actions.reportPain(v === 'none' ? null : v);
        if (ui.player && Player.u && !Player.u.finished) { if (was) Player.resume(); renderPlayerView(true); }
        const parts = r.swaps.map(([x, y]) => x + ' → ' + y).concat(r.dropped.map((x) => x + ' ✕'));
        toast(parts.length ? parts.join(', ') : 'Stopped. Nothing else today loads that area.'); break;
      }
      // settings: today screen, training days
      case 'set-today': S.settings.todayFull = v === 'AUTO' ? null : v === 'FULL'; Store.save('core'); render(); break;
      case 'set-day': { const cur = KW.Guide.trainingDays(S).slice(); const dd = +v; const nx = cur.includes(dd) ? cur.filter((x) => x !== dd) : cur.concat([dd]); S.settings.reminderDays = nx.sort((x, y) => x - y); Store.save('core'); render(); break; }
      case 'ready': {
        if (v.startsWith('preset:')) { const p = KW.D.presets.find((x) => 'preset:' + x.id === v); generate({ minutes: S.profile.preferredMinutes, focus: p.focus, intensity: p.intensity, format: p.format, preferred: p.preferred, presetId: p.id }); }
        else generate({ presetId: v });
        render(); window.scrollTo({ top: 0, behavior: 'smooth' }); toast('Today is now ' + S.plan.title + '.'); break;
      }
      case 'ex': ui.sheet = { type: 'ex', id: v, plan: el.dataset.plan === '1' }; loadClips(); renderSheet(); break;
      case 'ex-view': ui.sheet.view = v; ui.sheet.key = null; Views.killFigs(); renderSheet(); break;
      case 'ex-speed': ui.sheet.speed = +v; if (ui.sheet.fig) ui.sheet.fig.set({ speed: +v }); renderSheetKeep(); break;
      case 'ex-angles': ui.sheet.angles = !ui.sheet.angles; Views.killFigs(); renderSheet(); break;
      case 'ex-key': ui.sheet.key = +v < 0 ? null : +v; Views.killFigs(); renderSheet(); break;
      case 'swap-open': ui.sheet = { type: 'swap', id: v }; renderSheet(); break;
      case 'swap-to': {
        const s = ui.sheet;
        if (s.inSession) { Player.u.plan = KW.Gen.swap(S, Player.u.plan, s.id, v); Player.persist(); ui.sheet = null; renderSheet(); renderPlayerView(true); toast('Swapped in ' + exName(v) + '.'); }
        else { S.plan = KW.Gen.swap(S, S.plan, s.id, v); Store.save('live'); ui.sheet = null; render(); toast('Swapped in ' + exName(v) + '.'); }
        break;
      }
      case 'sheet-close': if (ui.sheet && ui.sheet.inSession && Player.u && ui.sheet.wasRunning) Player.resume(); ui.sheet = null; Views.killFigs(); render(); break;
      case 'prog': ui.sheet = { type: 'prog', id: v }; renderSheet(); break;
      case 'prog-fin': if (S.enrollment) { S.enrollment = Object.assign({}, S.enrollment, { finisher: v || null }); if (!(Player.u)) generate({ minutes: S.profile.preferredMinutes }); Store.saveAll(); render(); toast(v ? 'Finisher added to every session.' : 'Finisher removed.'); } break;
      case 'prog-join': { const ns = KW.Planner.start(S, v, el.dataset.e || emphasisFor(KW.Programs.find(v)), today()); S.enrollment = ns.enrollment; S.blocks = ns.blocks; } ui.sheet = null; generate({ minutes: S.profile.preferredMinutes }); Store.saveAll(); ui.tab = 'today'; render(); window.scrollTo(0, 0); toast('Program started. Today\'s session is day 1.'); break;
      case 'prog-leave': confirmDialog('Leave this program?', 'Your history stays. Sessions go back to being built from your goals.', 'Leave', () => { const ns = KW.Planner.close(S, today()); S.enrollment = null; S.blocks = ns.blocks; ui.sheet = null; generate({ minutes: S.profile.preferredMinutes }); Store.saveAll(); render(); }); break;
      case 'block-free': { const ns = KW.Planner.close(S, today()); S.enrollment = null; S.blocks = ns.blocks; generate({ minutes: S.profile.preferredMinutes }); Store.saveAll(); ui.tab = 'today'; render(); window.scrollTo(0, 0); toast('Training without a programme. Sessions follow a four-week wave.'); break; }
      case 'ready-set': {
        const [k, n] = v.split(':'); const t = today();
        ui.readyDraft = Object.assign({}, ui.readyDraft && ui.readyDraft.day === t ? ui.readyDraft : { day: t }, { [k]: +n });
        if (ui.readyDraft.sleep != null && ui.readyDraft.energy != null) {
          S.ready = { epochDay: t, sleep: ui.readyDraft.sleep, energy: ui.readyDraft.energy }; ui.readyDraft = null;
          if (!S.active && S.plan) generate({ minutes: planOpt.minutes || S.plan.minutes, focus: planOpt.focus, intensity: planOpt.intensity, presetId: S.plan.presetId });
          Store.saveAll();
        }
        render(); break;
      }
      case 'ready-redo': S.ready = null; ui.readyDraft = null; if (!S.active && S.plan) generate({ minutes: planOpt.minutes || S.plan.minutes, focus: planOpt.focus, intensity: planOpt.intensity, presetId: S.plan.presetId }); Store.saveAll(); render(); break;
      case 'sess': ui.sheet = { type: 'sess', id: v }; renderSheet(); break;
      case 'sess-del': confirmDialog('Delete this session?', 'It is removed from your history. Working weights are not rolled back.', 'Delete', () => { S.sessions = S.sessions.filter((s) => s.id !== v); Store.deleteSession(v); Store.writeLocal(); ui.sheet = null; render(); }, true); break;
      case 'edit-profile': ui.sheet = { type: 'profile', draft: { profile: clone(S.profile), units: S.settings.units } }; renderSheet(); break;
      case 'edit-bells': ui.sheet = { type: 'bells', draft: { equipment: clone(S.equipment), units: S.settings.units } }; renderSheet(); break;
      case 'profile-save': { const dd = ui.sheet.draft; S.profile = dd.profile; S.settings.units = dd.units; ui.sheet = null; refreshPlan(); Store.saveAll(); render(); toast('Profile saved. Today\'s session was rebuilt to match.'); break; }
      case 'bells-save': { S.equipment = ui.sheet.draft.equipment; ui.sheet = null; refreshPlan(); Store.saveAll(); render(); toast('Bells saved. Today\'s session uses them.'); break; }
      // form controls shared by onboarding and sheets
      case 'f-units': d.units = v; rerenderForm(); break;
      case 'f-sex': d.profile.sex = v; rerenderForm(); break;
      case 'f-exp': d.profile.experience = v; rerenderForm(); break;
      case 'f-goal': d.profile.primaryGoal = v; if (d.profile.secondaryGoal === v) d.profile.secondaryGoal = null; if (!d.lenTouched && !S.onboarded) d.profile.preferredMinutes = KW.SessionLength.defaultFor(v); rerenderForm(); break;
      case 'f-goal2': d.profile.secondaryGoal = d.profile.secondaryGoal === v ? null : v; rerenderForm(); break;
      case 'f-days': d.profile.daysPerWeek = +v; rerenderForm(); break;
      case 'f-str': d.profile.strength = v; rerenderForm(); break;
      case 'f-other': d.profile.otherDays = +v; rerenderForm(); break;
      case 'f-mins': d.profile.preferredMinutes = +v; d.lenTouched = true; rerenderForm(); break;
      case 'f-lim': { const l = d.profile.limitations; d.profile.limitations = l.includes(v) ? l.filter((x) => x !== v) : l.concat([v]); rerenderForm(); break; }
      case 'f-parq': { const i = +arg; const y = d.profile.parqYes.filter((x) => x !== i); if (v === 'yes') y.push(i); d.profile.parqYes = y.sort(); rerenderForm(); break; }
      case 'f-clear': d.profile.medicalClearance = !d.profile.medicalClearance; rerenderForm(); break;
      case 'f-extra': { const e = d.equipment.extras; d.equipment.extras = e.includes(v) ? e.filter((x) => x !== v) : e.concat([v]); rerenderForm(); break; }
      case 'f-space': d.equipment.space = v; rerenderForm(); break;
      case 'bell-inc': d.equipment.bells = d.equipment.bells.concat([+v]).sort((x, y) => x - y); rerenderForm(); break;
      case 'bell-dec': { const i = d.equipment.bells.findIndex((b) => Math.abs(b - +v) < 0.01); if (i >= 0) d.equipment.bells.splice(i, 1); rerenderForm(); break; }
      case 'ob-next': if (ui.ob === OB_STEPS.length - 1) finishOnboarding(); else { ui.ob++; render(); window.scrollTo(0, 0); } break;
      case 'ob-back': ui.ob = Math.max(0, ui.ob - 1); render(); window.scrollTo(0, 0); break;
      // library
      case 'lib-pat': ui.libPattern = v; render(); break;
      case 'lib-mine': ui.libMine = !ui.libMine; render(); break;
      // settings
      case 'set-voice': case 'set-countdown': case 'set-halfway': case 'set-formCues': case 'set-sounds': case 'set-quickRate': case 'set-autoAdjust': {
        const k = a.slice(4); S.settings[k] = !S.settings[k]; Store.save('core'); render(); break;
      }
      case 'set-rhythm': S.settings.rhythm = v; Store.save('core'); render(); break;
      case 'set-units': S.settings.units = v; Store.save('core'); render(); break;
      case 'set-theme': S.settings.theme = v; if (v === 'SYSTEM') document.documentElement.removeAttribute('data-theme'); Store.save('core'); render(); break;
      case 'skill': { const l = S.learned; S.learned = l.includes(v) ? l.filter((x) => x !== v) : l.concat([v]); refreshPlan(); Store.saveAll(); render(); break; }
      case 'export': exportBackup(); break;
      case 'export-csv': exportCsv(); break;
      case 'reset': confirmDialog('Delete everything?', 'Your profile, bells, history and working weights are erased. This can\'t be undone.', 'Delete everything', () => {
        const old = S.sessions.map((s) => s.id); S = blankState(); old.forEach((id) => Store.deleteSession(id)); Store.saveAll(); ui.ob = 0; ui.obDraft = null; render();
      }, true); break;
      case 'dlg-cancel': ui.dialog = null; renderDialog(); break;
      case 'dlg-ok': { const fn = ui.dialog.onOk; ui.dialog = null; renderDialog(); fn(); break; }
      // player
      case 'p-toggle': Player.toggle(); break;
      case 'p-skip': ui.advice = null; Player.skip(); break;
      case 'p-prev': ui.advice = null; Player.previous(); break;
      case 'p-extend': Player.extend(15); break;
      case 'p-round': Player.addRound(+v); break;
      case 'p-voice': S.settings.voice = !S.settings.voice; if (!S.settings.voice && window.speechSynthesis) speechSynthesis.cancel(); Store.save('core'); renderPlayerView(true); break;
      case 'p-skipcool': Actions.endEarly(); break;
      case 'p-end': confirmDialog('End the session now?', 'Everything you\'ve done so far is kept for rating.', 'End session', () => Actions.endEarly()); break;
      case 'p-easier': { const m = Actions.easier(v); renderPlayerView(true); toast(m); break; }
      case 'p-swap': { const was = Player.u.running; Player.pause(); ui.sheet = { type: 'swap', id: v, inSession: true, wasRunning: was }; renderSheet(); break; }
      case 'p-rate': { const adv = Actions.rateSet(+el.dataset.i, el.dataset.ex, +v); ui.advice = adv ? Object.assign({ idx: +el.dataset.i }, adv) : null; renderPlayerView(true); break; }
      case 'p-pin': ui.pin = ui.pin === v ? null : v; renderPlayerView(true); break;
      case 'p-kg': { // from this set on, like the Android app; an earlier "Too hard" override is folded into the plan first
        if (v === '' || v == null) break; const u = Player.u, kg = +v, id = el.dataset.ex;
        if (u.kgOverride[id] != null) { u.plan = withKg(u.plan, id, -1, u.kgOverride[id]); delete u.kgOverride[id]; }
        u.plan = withKg(u.plan, id, u.index - 1, kg); ui.advice = null; Player.persist(); renderPlayerView(true); toast('Weight: ' + W(kg) + ' from this set on'); break; }
      case 'p-up': { const u = Player.u; u.plan = withKg(u.plan, el.dataset.ex, u.index - 1, +v); if (u.kgOverride[el.dataset.ex] != null) u.kgOverride[el.dataset.ex] = +v; ui.advice = null; Player.persist(); renderPlayerView(true); toast('Next sets: ' + W(+v)); break; }
      // summary
      case 'sum-comp': ui.summary.fb[arg].completion = +v; rerenderSummary(); break;
      case 'sum-rpe': ui.summary.fb[arg].rpe = +v; rerenderSummary(); break;
      case 'sum-srpe': ui.summary.sessionRpe = +v; rerenderSummary(); break;
      case 'sum-save': Actions.saveSession(); break;
      case 'sum-discard': confirmDialog('Discard this session?', 'Nothing from it is logged and your weights stay as they were.', 'Discard', () => Actions.discardSession(), true); break;
    }
  });
  function rerenderForm() {
    const y = window.scrollY;
    if (ui.sheet && ui.sheet.draft) { const sc = $('#sheet .sheet'); const t = sc ? sc.scrollTop : 0; renderSheet(); const n = $('#sheet .sheet'); if (n) n.scrollTop = t; }
    else { render(); window.scrollTo(0, y); }
  }
  function rerenderSummary() { const y = window.scrollY; render(); window.scrollTo(0, y); }
  function renderSheetKeep() { const sc = $('#sheet .sheet'); const t = sc ? sc.scrollTop : 0; Views.killFigs(); renderSheet(); const n = $('#sheet .sheet'); if (n) n.scrollTop = t; }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { if (ui.dialog) { ui.dialog = null; renderDialog(); } else if (ui.sheet) { ui.sheet = null; render(); } }
    if (e.key === ' ' && ui.player && !ui.sheet && !ui.dialog && e.target === document.body) { e.preventDefault(); Player.toggle(); }
  });
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (!ui.player) render(); });

  // ================================================================== boot
  // Training saved in the browser at the old address (kettlewiseapp.github.io) arrives here once, in the
  // address fragment (never sent to any server). It is only taken when this device has nothing saved yet, and only
  // Kettlewise keys other than sign-in tokens are accepted.
  async function importMoved() {
    const h = location.hash;
    if (!h.startsWith('#kwimport=')) return;
    history.replaceState(null, '', location.pathname + location.search);
    try {
      if (localStorage.getItem(Store.LS)) return;
      const b64 = h.slice(10).replace(/-/g, '+').replace(/_/g, '/');
      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      const text = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
      const data = JSON.parse(text);
      for (const [k, v] of Object.entries(data)) {
        if (typeof v === 'string' && /^kettlewise\.[a-z.0-9]+$/.test(k) && k !== Cloud.K) localStorage.setItem(k, v);
      }
    } catch (e) { /* nothing usable: start fresh */ }
  }

  async function boot() {
    KW.init(window.KW_DATA);
    await importMoved();
    const local = Store.readLocal();
    if (local) S = normalize(local);
    ui.loading = !local;
    render();
    loadClips();
    const ok = await Store.connect();

    if (ok) {
      ui.storage = ok === 'cloud' ? 'cloud' : 'db';
      try {
        const remote = await Promise.race([Store.load(), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 10000))]);
        if (ok === 'cloud') { S = normalize(mergeStates(local && local.onboarded ? normalize(local) : null, remote ? normalize(remote) : null) || S); if (S.onboarded) Store.replaceAll(); }
        else if (remote) S = normalize(remote);
        else if (local && local.onboarded) { Store.replaceAll(); }
      } catch (e) {
        if (e && e.code === 'revoked') { Store.db = null; ui.storage = 'local'; ui.storageNote = 'You were signed out. Your training is still on this device; sign in again from Settings to keep syncing.'; } else ui.storageNote = local ? 'Can\'t reach your saved training right now; showing the copy on this device.' : 'Can\'t reach your saved training right now.'; }
    }
    ui.loading = false;
    ensurePlan();
    Store.writeLocal();
    render();
  }
  boot();
})();

// Offline support: cache the app after the first visit (not inside Claude, where the page runs in a frame).
if ('serviceWorker' in navigator && location.protocol === 'https:' && !(window.claude && window.claude.use)) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => { /* offline support is optional */ }); });
}
