// SL5 talk live polls (v2). Free tier: phones poll /api/state every poll_ms (default 5s) while visible.
//
// Public:
//   GET  /                 phone page (follows the current poll / group, then links)
//   GET  /links[?t=sl5con] links page
//   GET  /admin            admin page (token entered on the page)
//   GET  /api/state        {rev, run, epoch, poll_ms, talk, title, mode: idle|links|poll, grp?, form?, stem?, polls?, n?}
//   POST /api/hello        {vid}  server-signed voter id (anti-stuffing = signed ids only; no per-IP cap: venue Wi-Fi = 1 IP)
//   POST /api/vote/<id>    {opt, vid}            opt -1 = "Skip / not my area" (polls with skip)
//   POST /api/votes        {vid, votes: {id: opt}}   a form screen's rows, one Submit (one INSERT)
//   GET  /api/results?grp=warm,A   counts for the active run; a `hide` poll shows only its total while open
// Talks: every run belongs to one talk (tlv | sl5con). current/open/votes only take the active run's talk; a locked
// run (Tel Aviv's live runs) takes no votes and no resets.
// Admin (Authorization: Bearer <ADMIN_TOKEN>):
//   GET  /api/admin/status
//   POST /api/admin/current {current: idle|links|<group>}   (opens the group's polls)
//   POST /api/admin/open    {ids: [...], open: bool}
//   POST /api/admin/run     {kind: rehearsal|live, label, talk?}  (new run = zero votes; closes all, current=idle)
//   POST /api/admin/activate {run}   (another talk's run: current=idle, all closed)
//   POST /api/admin/lock    {run, locked}
//   POST /api/admin/reset   {poll?}   (deletes votes in the active run; refused if locked)
//   GET  /api/admin/split?ids=a,b&by=c-W   counts per answer of `by`; cells under 8 valid answers suppressed
//   POST /api/admin/config  {poll_ms?}
//   GET  /api/admin/export.csv?run=<id>
//   POST /api/admin/deck   {id, step, cut, black}   deck reports its position (phone remote reads it)
//   GET  /api/admin/deck   -> {deck, seq}
//   POST /api/admin/remote {cmd: next|prev|black|go, arg?}   phone remote queues a command
//   GET  /api/admin/remote?since=<seq> -> {seq, cmds, now}  deck polls for new commands

import { POLLS, GROUPS, FORMS, TALKS, GROUP_TALK, talkOf } from "./polls.js";
import { votePage, linksPage, adminPage, FAVICON } from "./pages.js";

const POLL = Object.fromEntries(POLLS.map((p) => [p.id, p]));
const LINKS_CUR = Object.fromEntries(Object.entries(TALKS).map(([t, x]) => [x.linksCur, t])); // links | c-links -> talk
const CURRENTS = new Set(["idle", ...Object.keys(LINKS_CUR), ...Object.keys(GROUPS)]);
const curTalk = (cur) => (cur === "idle" ? null : LINKS_CUR[cur] || GROUP_TALK[cur]);
const SPLIT_MIN = 8; // splits: never show a cell with fewer valid answers

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET,POST,OPTIONS",
  "access-control-allow-headers": "content-type,authorization",
  "access-control-max-age": "86400",
};
const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...CORS },
  });
const html = (body) =>
  new Response(body, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });

// ---------- state (kv table), cached per isolate for 1s ----------
let stateCache = { t: 0, v: null };

async function readState(db, fresh = false) {
  const now = Date.now();
  if (!fresh && stateCache.v && now - stateCache.t < 1000) return stateCache.v;
  const { results } = await db.prepare("SELECT k, v FROM kv").all();
  const kv = Object.fromEntries(results.map((r) => [r.k, r.v]));
  const v = {
    run: +kv.active_run || 0,
    current: CURRENTS.has(kv.current) ? kv.current : "idle",
    open: safeParse(kv.open, []),
    rev: +kv.rev || 0,
    epoch: +kv.epoch || 0,
    poll_ms: +kv.poll_ms || 5000,
    talk: TALKS[kv.talk] ? kv.talk : "tlv",
    locked: kv.locked === "1",
  };
  stateCache = { t: now, v };
  return v;
}

function setKV(db, pairs) {
  return Object.entries(pairs).map(([k, v]) =>
    db.prepare("INSERT INTO kv (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").bind(k, String(v)),
  );
}
const bumpRev = (db) => db.prepare("UPDATE kv SET v = CAST(v AS INTEGER) + 1 WHERE k = 'rev'");

async function writeState(db, pairs, extra = []) {
  await db.batch([...extra, ...setKV(db, pairs), bumpRev(db)]);
  stateCache.t = 0;
  resultsCache.clear();
}

function publicState(s) {
  const mode = s.current === "idle" ? "idle" : LINKS_CUR[s.current] ? "links" : "poll";
  const out = { rev: s.rev, run: s.run, epoch: s.epoch, poll_ms: s.poll_ms, talk: s.talk, title: TALKS[s.talk].title, mode };
  if (mode === "poll") {
    out.grp = s.current;
    if (FORMS[s.current]) {
      out.form = true;
      if (FORMS[s.current].stem) out.stem = FORMS[s.current].stem;
    }
    out.polls = GROUPS[s.current].map((id) => {
      const p = POLL[id], x = { id, q: p.q, o: p.o, open: s.open.includes(id) };
      if (p.skip) x.skip = true;
      if (p.hide) x.hide = true;
      if (p.of) x.of = p.of;
      if (p.ui) x.ui = p.ui;
      return x;
    });
  }
  return out;
}
// Phones on a `hide` poll see only the vote count (phones that answered the screen, skips included): carry it in the
// state they already poll (no extra request).
async function phoneState(env) {
  const s = await readState(env.DB);
  const out = publicState(s);
  if (out.mode === "poll" && out.polls.some((p) => p.hide)) {
    const r = await results(env, [s.current]);
    out.n = r.voters;
  }
  return out;
}

// ---------- voter ids: random.HMAC (stops trivially forged ids) ----------
const enc = new TextEncoder();
const b64u = (buf) =>
  btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
let keyCache = null;
async function sign(env, msg) {
  if (!keyCache) {
    const secret = (env.ADMIN_TOKEN || "insecure-dev-secret") + ":voter";
    keyCache = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  }
  return b64u(await crypto.subtle.sign("HMAC", keyCache, enc.encode(msg))).slice(0, 16);
}
async function newVid(env) {
  const r = b64u(crypto.getRandomValues(new Uint8Array(12)));
  return `${r}.${await sign(env, r)}`;
}
async function checkVid(env, vid) {
  if (typeof vid !== "string" || !/^[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{16}$/.test(vid)) return false;
  const [r, s] = vid.split(".");
  return safeEq(s, await sign(env, r));
}
function safeEq(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
const safeParse = (s, dflt) => {
  try { return JSON.parse(s); } catch { return dflt; }
};

// ---------- votes & results ----------
const SKIP = -1; // "Skip / not my area": stored, not counted in bars or medians
const okOpt = (p, opt) => Number.isInteger(opt) && ((opt >= 0 && opt < p.o.length) || (opt === SKIP && !!p.skip));
const isOpen = (s, id) => s.open.includes(id) && talkOf(POLL[id]) === s.talk;

// One INSERT for any number of rows (a form screen = up to 5): the vote path stays at 1 write.
// (Nov 13: 4 queries/vote incl. a per-IP COUNT scan → "D1 DB is overloaded. Too many resources consumed within a
// 10 second window" at 300 phones.) No IP stored: votes stay anonymous.
async function castVotes(env, vid, pairs) {
  if (!(await checkVid(env, vid))) return json({ error: "bad_voter" }, 401);
  const db = env.DB;
  // Cached state (≤1s); re-read only to confirm a "closed".
  let s = await readState(db);
  if (s.locked || pairs.some(([id]) => !isOpen(s, id))) s = await readState(db, true);
  if (s.locked) return json({ error: "locked" }, 409);
  if (pairs.some(([id]) => !isOpen(s, id))) return json({ error: "closed" }, 409);
  await db
    .prepare(
      "INSERT INTO votes (run_id, poll_id, voter, opt) VALUES " + pairs.map(() => "(?, ?, ?, ?)").join(", ") +
        " ON CONFLICT(run_id, poll_id, voter) DO UPDATE SET opt = excluded.opt, ts = unixepoch()",
    )
    .bind(...pairs.flatMap(([id, opt]) => [s.run, id, vid, opt]))
    .run();
  resultsCache.clear();
  return null;
}

async function vote(req, env, id) {
  const p = POLL[id];
  if (!p) return json({ error: "not_found" }, 404);
  const body = await req.json().catch(() => null);
  const opt = body?.opt;
  if (!okOpt(p, opt)) return json({ error: "bad_option" }, 400);
  return (await castVotes(env, body?.vid, [[id, opt]])) || json({ ok: true, opt });
}

async function votes(req, env) {
  const body = await req.json().catch(() => null);
  const v = body?.votes;
  if (!v || typeof v !== "object" || Array.isArray(v)) return json({ error: "bad_votes" }, 400);
  const pairs = Object.entries(v);
  if (!pairs.length || pairs.length > 8) return json({ error: "bad_votes" }, 400);
  if (pairs.some(([id]) => !POLL[id])) return json({ error: "not_found" }, 404);
  if (pairs.some(([id, opt]) => !okOpt(POLL[id], opt))) return json({ error: "bad_option" }, 400);
  return (await castVotes(env, body?.vid, pairs)) || json({ ok: true, votes: Object.fromEntries(pairs) });
}

const resultsCache = new Map(); // `${run}|${grps}` -> {t, v}

async function results(env, grps) {
  const db = env.DB;
  const s = await readState(db);
  const key = `${s.run}|${s.rev}|${grps.join(",")}`;
  const hit = resultsCache.get(key);
  if (hit && Date.now() - hit.t < 1000) return hit.v;
  const ids = grps.flatMap((g) => GROUPS[g]);
  const qs = ids.map(() => "?").join(",");
  const [rows, voters] = await db.batch([
    db.prepare(`SELECT poll_id, opt, COUNT(*) AS n FROM votes WHERE run_id = ? AND poll_id IN (${qs}) GROUP BY poll_id, opt`).bind(s.run, ...ids),
    db.prepare(`SELECT COUNT(DISTINCT voter) AS n FROM votes WHERE run_id = ? AND poll_id IN (${qs})`).bind(s.run, ...ids),
  ]);
  const polls = {};
  for (const id of ids) {
    polls[id] = { counts: POLL[id].o.map(() => 0), total: 0, open: s.open.includes(id) };
    if (POLL[id].skip) polls[id].skip = 0;
  }
  for (const r of rows.results) {
    const p = polls[r.poll_id];
    if (p && r.opt >= 0 && r.opt < p.counts.length) {
      p.counts[r.opt] = r.n;
      p.total += r.n;
    } else if (p && r.opt === SKIP && p.skip !== undefined) p.skip = r.n;
  }
  // results hidden while open: only the count (total = valid answers, skips apart)
  for (const id of ids) if (POLL[id].hide && polls[id].open) {
    polls[id].counts = null;
    polls[id].hidden = true;
  }
  const v = { run: s.run, current: s.current, polls, voters: voters.results[0]?.n || 0 };
  resultsCache.set(key, { t: Date.now(), v });
  if (resultsCache.size > 50) resultsCache.delete(resultsCache.keys().next().value);
  return v;
}

// ---------- admin ----------
function authed(req, env) {
  const h = req.headers.get("authorization") || "";
  return !!env.ADMIN_TOKEN && h.startsWith("Bearer ") && safeEq(h.slice(7), env.ADMIN_TOKEN);
}

async function admin(req, env, action) {
  if (!env.ADMIN_TOKEN) return json({ error: "admin_token_not_set" }, 503);
  if (!authed(req, env)) return json({ error: "unauthorized" }, 401);
  const db = env.DB;
  const body = req.method === "POST" ? (await req.json().catch(() => ({}))) || {} : {};

  if (action === "status" && req.method === "GET") {
    const s = await readState(db, true);
    const [runs, rows, voters] = await db.batch([
      db.prepare("SELECT r.id, r.kind, r.label, r.talk, r.locked, r.created_at, (SELECT COUNT(*) FROM votes v WHERE v.run_id = r.id) AS votes FROM runs r ORDER BY r.id DESC LIMIT 30"),
      db.prepare("SELECT poll_id, opt, COUNT(*) AS n FROM votes WHERE run_id = ? GROUP BY poll_id, opt").bind(s.run),
      db.prepare("SELECT COUNT(DISTINCT voter) AS n FROM votes WHERE run_id = ?").bind(s.run),
    ]);
    const counts = Object.fromEntries(POLLS.map((p) => [p.id, p.o.map(() => 0)])), skips = {};
    for (const r of rows.results) {
      if (!counts[r.poll_id]) continue;
      if (r.opt >= 0 && r.opt < counts[r.poll_id].length) counts[r.poll_id][r.opt] = r.n;
      else if (r.opt === SKIP) skips[r.poll_id] = r.n;
    }
    const talks = Object.fromEntries(Object.entries(TALKS).map(([t, x]) => [t, { title: x.title, linksCur: x.linksCur }]));
    return json({
      state: s,
      runs: runs.results,
      voters: voters.results[0]?.n || 0,
      talks,
      groups: Object.fromEntries(Object.entries(GROUPS).filter(([g]) => GROUP_TALK[g] === s.talk)),
      polls: POLLS.filter((p) => talkOf(p) === s.talk).map((p) => {
        const x = { id: p.id, grp: p.grp, short: p.short, o: p.o, open: s.open.includes(p.id), counts: counts[p.id] };
        if (p.skip) x.skip = skips[p.id] || 0;
        if (p.len) x.len = p.len;
        return x;
      }),
    });
  }
  if (action === "split" && req.method === "GET") return split(env, new URL(req.url).searchParams);
  if (req.method !== "POST" && !["export.csv", "deck", "remote"].includes(action)) return json({ error: "method" }, 405);

  if (action === "current") {
    const cur = body.current;
    if (!CURRENTS.has(cur)) return json({ error: "bad_current" }, 400);
    const s = await readState(db, true);
    // e.g. the Tel Aviv deck, opened during SL5Con, must not move SL5Con's phones
    if (curTalk(cur) && curTalk(cur) !== s.talk) return json({ error: "wrong_talk", talk: s.talk }, 409);
    const open = GROUPS[cur] ? [...new Set([...s.open, ...GROUPS[cur]])] : s.open;
    await writeState(db, { current: cur, open: JSON.stringify(open) });
    return json({ ok: true, current: cur, open });
  }
  if (action === "open") {
    const ids = Array.isArray(body.ids) ? body.ids : [];
    if (!ids.length || ids.some((id) => !POLL[id])) return json({ error: "bad_ids" }, 400);
    const s = await readState(db, true);
    if (body.open && ids.some((id) => talkOf(POLL[id]) !== s.talk)) return json({ error: "wrong_talk", talk: s.talk }, 409);
    const set = new Set(s.open);
    for (const id of ids) body.open ? set.add(id) : set.delete(id);
    const open = POLLS.map((p) => p.id).filter((id) => set.has(id));
    await writeState(db, { open: JSON.stringify(open) });
    return json({ ok: true, open });
  }
  if (action === "run") {
    const kind = body.kind === "live" ? "live" : "rehearsal";
    const label = String(body.label || "").slice(0, 60);
    const talk = body.talk === undefined ? "tlv" : String(body.talk);
    if (!TALKS[talk]) return json({ error: "bad_talk" }, 400);
    const r = await db.prepare("INSERT INTO runs (kind, label, talk) VALUES (?, ?, ?) RETURNING id").bind(kind, label, talk).first();
    await writeState(db, { active_run: r.id, current: "idle", open: "[]", talk, locked: 0 });
    return json({ ok: true, run: r.id, kind, talk });
  }
  if (action === "activate") {
    const r = await db.prepare("SELECT id, talk, locked FROM runs WHERE id = ?").bind(+body.run || 0).first();
    if (!r) return json({ error: "bad_run" }, 400);
    const s = await readState(db, true);
    const talk = TALKS[r.talk] ? r.talk : "tlv";
    const pairs = { active_run: r.id, talk, locked: r.locked ? 1 : 0 };
    if (talk !== s.talk) Object.assign(pairs, { current: "idle", open: "[]" }); // phones never see another talk's polls
    await writeState(db, pairs);
    return json({ ok: true, run: r.id, talk, locked: !!r.locked });
  }
  if (action === "lock") {
    const r = await db.prepare("SELECT id FROM runs WHERE id = ?").bind(+body.run || 0).first();
    if (!r) return json({ error: "bad_run" }, 400);
    const locked = body.locked ? 1 : 0;
    const s = await readState(db, true);
    const upd = db.prepare("UPDATE runs SET locked = ? WHERE id = ?").bind(locked, r.id);
    if (r.id === s.run) await writeState(db, { locked }, [upd]);
    else await upd.run();
    return json({ ok: true, run: r.id, locked: !!locked });
  }
  if (action === "reset") {
    const s = await readState(db, true);
    if (s.locked) return json({ error: "locked" }, 403);
    if (body.poll !== undefined && !POLL[body.poll]) return json({ error: "bad_poll" }, 400);
    const del = body.poll
      ? db.prepare("DELETE FROM votes WHERE run_id = ? AND poll_id = ?").bind(s.run, body.poll)
      : db.prepare("DELETE FROM votes WHERE run_id = ?").bind(s.run);
    await writeState(db, { epoch: s.epoch + 1 }, [del]);
    return json({ ok: true });
  }
  // ---- deck <-> phone remote (no rev bump: phones don't care) ----
  if (action === "deck") {
    if (req.method === "POST") {
      const d = { id: String(body.id || "").slice(0, 16), step: +body.step | 0, cut: !!body.cut, black: !!body.black, ts: Date.now() };
      await db.batch(setKV(db, { deck: JSON.stringify(d) }));
      return json({ ok: true });
    }
    const rows = (await db.prepare("SELECT k, v FROM kv WHERE k IN ('deck', 'remote')").all()).results;
    const kv = Object.fromEntries(rows.map((r) => [r.k, safeParse(r.v, null)]));
    return json({ deck: kv.deck || null, seq: kv.remote ? kv.remote.seq : 0, now: Date.now() });
  }
  if (action === "remote") {
    const cur = safeParse((await db.prepare("SELECT v FROM kv WHERE k = 'remote'").first())?.v, null) || { seq: 0, cmds: [] };
    if (req.method === "POST") {
      const cmd = String(body.cmd || "");
      if (!["next", "prev", "black", "go", "cut"].includes(cmd)) return json({ error: "bad_cmd" }, 400);
      const seq = cur.seq + 1;
      const cmds = [...cur.cmds, { seq, cmd, arg: body.arg === undefined ? null : String(body.arg).slice(0, 16), ts: Date.now() }].slice(-20);
      await db.batch(setKV(db, { remote: JSON.stringify({ seq, cmds }) }));
      return json({ ok: true, seq });
    }
    const since = +new URL(req.url).searchParams.get("since") || 0;
    return json({ seq: cur.seq, cmds: cur.cmds.filter((c) => c.seq > since), now: Date.now() });
  }
  if (action === "config") {
    const pairs = {};
    if (body.poll_ms !== undefined) pairs.poll_ms = Math.max(1000, Math.min(60000, +body.poll_ms | 0));
    if (!Object.keys(pairs).length) return json({ error: "nothing_to_set" }, 400);
    await writeState(db, pairs);
    return json({ ok: true, ...pairs });
  }
  if (action === "export.csv" && req.method === "GET") {
    const run = +new URL(req.url).searchParams.get("run") || (await readState(db, true)).run;
    const { results } = await db.prepare("SELECT run_id, poll_id, opt, voter, ts FROM votes WHERE run_id = ? ORDER BY ts").bind(run).all();
    const q = (x) => `"${String(x).replace(/"/g, '""')}"`;
    const lines = ["run,poll,opt,option,voter,ts"];
    const label = (id, opt) => (opt === SKIP ? "Skip / not my area" : POLL[id]?.o[opt] ?? "");
    for (const r of results) lines.push([r.run_id, r.poll_id, r.opt, q(label(r.poll_id, r.opt)), r.voter.split(".")[0], r.ts].join(","));
    return new Response(lines.join("\n") + "\n", {
      headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="sl5-votes-run${run}.csv"`, ...CORS },
    });
  }
  return json({ error: "not_found" }, 404);
}

// Splits (e.g. by c-W, where people work): for each poll, the counts among voters who gave each answer of `by`.
// A cell with fewer than SPLIT_MIN valid answers is suppressed (only "under 8" leaves the server). Admin only.
async function split(env, params) {
  const by = params.get("by") || "c-W";
  const ids = (params.get("ids") || "").split(",").filter(Boolean);
  if (!POLL[by] || !ids.length || ids.length > 20 || ids.some((id) => !POLL[id])) return json({ error: "bad_ids" }, 400);
  const db = env.DB, s = await readState(db, true);
  const qs = ids.map(() => "?").join(",");
  const { results: rows } = await db
    .prepare(
      `SELECT v.poll_id, w.opt AS w, v.opt, COUNT(*) AS n FROM votes v JOIN votes w ` +
        `ON w.run_id = v.run_id AND w.voter = v.voter AND w.poll_id = ? WHERE v.run_id = ? AND v.poll_id IN (${qs}) AND w.opt >= 0 ` +
        `GROUP BY v.poll_id, w.opt, v.opt`,
    )
    .bind(by, s.run, ...ids)
    .all();
  const polls = {};
  for (const id of ids) polls[id] = POLL[by].o.map((_, w) => ({ w, n: 0, counts: POLL[id].o.map(() => 0), skip: 0 }));
  for (const r of rows) {
    const c = polls[r.poll_id]?.[r.w];
    if (!c) continue;
    if (r.opt >= 0 && r.opt < c.counts.length) { c.counts[r.opt] = r.n; c.n += r.n; } else if (r.opt === SKIP) c.skip = r.n;
  }
  for (const id of ids) polls[id] = polls[id].map((c) => (c.n >= SPLIT_MIN ? c : { w: c.w, n: null, suppressed: true }));
  return json({ run: s.run, by, labels: POLL[by].o, min: SPLIT_MIN, polls });
}

// ---------- router ----------
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    try {
      if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
      if (path === "/api/state" && req.method === "GET") return json(await phoneState(env));
      if (path === "/api/hello" && req.method === "POST") return json({ vid: await newVid(env) });
      if (path.startsWith("/api/vote/") && req.method === "POST") return vote(req, env, decodeURIComponent(path.slice(10)));
      if (path === "/api/votes" && req.method === "POST") return votes(req, env);
      if (path === "/api/results" && req.method === "GET") {
        const grps = (url.searchParams.get("grp") || "").split(",").filter((g) => GROUPS[g]);
        if (!grps.length) return json({ error: "bad_grp" }, 400);
        return json(await results(env, grps));
      }
      if (path.startsWith("/api/admin/")) return admin(req, env, path.slice(11));
      if (path.startsWith("/api/")) return json({ error: "not_found" }, 404);
      if (req.method !== "GET" && req.method !== "HEAD") return new Response("Method not allowed", { status: 405 });
      if (path === "/") return html(votePage(await phoneState(env)));
      if (path === "/links") return html(linksPage(TALKS[url.searchParams.get("t")] ? url.searchParams.get("t") : "tlv"));
      if (path === "/admin") return html(adminPage());
      if (path === "/favicon.svg" || path === "/favicon.ico")
        return new Response(FAVICON, { headers: { "content-type": "image/svg+xml", "cache-control": "public, max-age=86400" } });
      return Response.redirect(new URL("/", url).toString(), 302);
    } catch (e) {
      console.error(e);
      return json({ error: "server_error" }, 500);
    }
  },
};
