/* Demo mode: made-up votes for reviewing the deck without phones (Nitzan, Nov 30).
 * Turn on with ?demo (or #demo) on a preview or localhost; ignored on the production deck host (never on talk day).
 * A fake poll server runs in the page: it answers poll.js's /api/results and /api/admin/* calls, so every path
 * (counts while open, hidden results, reveal on close, ledger, revote, finale) runs exactly as with real phones.
 * When a question opens, its count runs from 0 to the full number in about 3 s (Nitzan, Nov 30: "just show how the votes
 * go from 0 to the number very quickly, so we understand where the voting happens"). Numbers are seeded per question.
 * A badge on screen says the votes are made up.
 */
(function () {
  "use strict";
  var on = /(^|[?&])demo(=1|=true)?(&|$)/.test(location.search.slice(1)) || /(^|[#&])demo(&|$)/.test(location.hash);
  // adding #demo to an open tab (no reload by itself): reload as ?demo, so poll.js starts against the fake server.
  // Read the event's newURL: the engine may already have rewritten the hash to the slide id.
  addEventListener("hashchange", function (e) {
    var h = (e.newURL || "").split("#")[1] || "";
    if (window.SL5_DEMO || !/(^|&)demo(&|$)/.test(h)) return;
    var q = new URLSearchParams(location.search); q.set("demo", "1");
    location.replace(location.pathname + "?" + q + "#" + h.replace(/(^|&)demo(?=&|$)/, "").replace(/^&/, ""));
  });
  if (!on || Deck.thumb) return;
  if (/^sl5-deck\./.test(location.hostname)) { console.warn("demo mode refused on the production deck host"); return; }

  var DEMO = "demo://votes", FILL_MS = 3000;
  var D = window.SL5_POLLS, POLL = {}, GRP = D.GROUPS;
  D.POLLS.forEach(function (p) { POLL[p.id] = p; });

  // seeded randomness: same numbers for the same question on every load
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { return function () { seed = (seed + 0x6d2b79f5) | 0; var t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // one bump per question (center + spread); a revote keeps the center and narrows the spread (talking converges)
  var full = {};
  function profile(id) {
    if (full[id]) return full[id];
    var p = POLL[id], orig = p.of || id, r = rng(hash(orig)), k = p.o.length;
    var c = r() * (k - 1), s = 0.6 + r() * 1.3;
    var phones = 34 + (hash(p.grp.replace(/^c-R/, "c-Q")) % 19); // 34..52 per screen
    if (p.of) { s *= 0.55; phones -= 3; }
    var r2 = rng(hash(id + "#noise")), w = [], sum = 0;
    for (var i = 0; i < k; i++) { var x = Math.exp(-((i - c) * (i - c)) / (2 * s * s)) * (0.7 + 0.6 * r2()); w.push(x); sum += x; }
    var skip = p.skip ? 1 + Math.floor(r2() * 4) : 0, n = phones - skip;
    var counts = w.map(function (x) { return Math.floor((n * x) / sum); }), left = n - counts.reduce(function (a, b) { return a + b; }, 0);
    w.map(function (x, i) { return [(n * x) / sum - counts[i], i]; }).sort(function (a, b) { return b[0] - a[0]; })
      .slice(0, left).forEach(function (e) { counts[e[1]]++; });
    return (full[id] = { counts: counts, total: n, skip: skip });
  }

  // fake server state: like a fresh rehearsal run (current idle, all closed)
  var st = { current: "idle", open: {}, openedAt: {} };
  function shown(id) { // while open: results hidden (count only), as with real phones; the count fills over FILL_MS
    var f = profile(id);
    if (!st.open[id]) return f;
    var k = Math.min(1, (Date.now() - (st.openedAt[POLL[id].grp] || 0)) / FILL_MS);
    return { counts: null, total: Math.round(f.total * k), skip: Math.round(f.skip * k) };
  }
  function results(grps) {
    var polls = {}, voters = 0;
    grps.forEach(function (g) {
      (GRP[g] || []).forEach(function (id) {
        var s = shown(id), p = POLL[id], o = { counts: s.counts ? s.counts.slice() : null, total: s.total, open: !!st.open[id] };
        if (p.skip) o.skip = s.skip;
        if (!s.counts) o.hidden = true;
        polls[id] = o;
        voters = Math.max(voters, s.total + (s.skip || 0));
      });
    });
    return { run: 0, current: st.current, polls: polls, voters: voters };
  }
  function adminCall(path, body) {
    if (path === "current") {
      st.current = body.current;
      if (GRP[body.current]) { st.openedAt[body.current] = Date.now(); GRP[body.current].forEach(function (id) { st.open[id] = true; }); }
    } else if (path === "open") (body.ids || []).forEach(function (id) { st.open[id] = !!body.open; });
    return { ok: true };
  }
  function reply(body, status) { return new Response(JSON.stringify(body), { status: status || 200, headers: { "content-type": "application/json" } }); }

  var real = window.SL5Fetch;
  window.SL5Fetch = function (url, opts, ms) {
    if (String(url).indexOf(DEMO) !== 0) return real(url, opts, ms);
    var u = new URL(String(url).replace(DEMO, "http://demo")), path = u.pathname;
    return new Promise(function (res) {
      setTimeout(function () { // a little latency, like a real server
        if (path === "/api/results") return res(reply(results((u.searchParams.get("grp") || "").split(","))));
        if (path.indexOf("/api/admin/") === 0) return res(reply(adminCall(path.slice(11), opts && opts.body ? JSON.parse(opts.body) : {})));
        res(reply({ error: "not_found" }, 404));
      }, 60);
    });
  };
  window.SL5_DEMO = true;
  SL5Config.base = DEMO; // poll.js reads it at load; the QR keeps the real phone URL
  function badge() { var b = document.createElement("div"); b.className = "demo-badge"; b.textContent = "Demo: made-up votes"; document.body.appendChild(b); }
  if (document.body) badge(); else document.addEventListener("DOMContentLoaded", badge);
})();
