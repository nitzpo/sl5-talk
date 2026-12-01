/* SL5Con finale (S18): the v2 simulator (js/v2engine.gen.js, window.SL5V2) rerun on the room's answers.
 * Rows: Reactive CISO, Proactive, Crash Program (best case), and the rogue-AI meter (Proactive, 2030).
 * Columns: your gut (Q9, set by sl5con.js) · the simulator on my numbers · the simulator on yours: the median case,
 * with a worried case and a confident case under it (each input at its quartile that is worse / better for the lab;
 * Nitzan, Nov 29: "we want a little drama").
 * Answer → engine value: the build brief's table (Notion "Build brief: SL5Con deck", section 4). An input with under
 * SL5Stats.MIN answers keeps the simulator's value, and the screen says so. Never fakes: no engine → a plain message.
 */
(function () {
  "use strict";
  var V = window.SL5V2, S = window.SL5Stats, D = window.SL5_POLLS, POLL = {};
  D.POLLS.forEach(function (p) { POLL[p.id] = p; });
  var STORIES = ["reactive-ciso", "proactive-program", "crash-program"], ROGUE_STORY = "proactive-program", ROGUE_YEAR = 2030;
  var REACH = { "c-Q16a": 0.81, "c-Q16b": 0.95 }; // people-based vs physical controls (brief)
  var ACT_BLOCKS = { facility: ["PHY-01"], clearance: ["PER-01", "PER-04"], hardware: ["HW-01", "HW-02", "HW-07"], links: ["NET-05", "SRV-01"] };
  var GAPS = { airgap: "V-NET-1X", hardware: "V-PHYS-5", api: "V-X-5", ownmodel: "V-SELF" }; // distill: no preset in v2 yet
  // true = a higher answer is worse for the lab (its worried case takes the 75th percentile)
  var WORSE_HIGH = { "c-Q12": false, "c-Q16a": true, "c-Q16b": true, "c-Q10a": false, "c-Q10b": false, "c-CAP": false };
  function worseHigh(id) { return id in WORSE_HIGH ? WORSE_HIGH[id] : /^c-(ACT|QG)\./.test(id); }
  var NAME = { "c-Q12": "attacks allowed at SL5", "c-Q16a": "the two-person rule", "c-Q16b": "the one-way link", "c-Q10a": "attacks noticed",
    "c-Q10b": "attacks stopped", "c-CAP": "controls built at once", "c-Q8": "how the top model is served" };
  function nameOf(id) { return NAME[id] || (POLL[id] ? POLL[id].short.replace(/ \(.*\)$/, "") : id); }

  // the value the room gives a question in one case: "p50", "worried" or "confident"; null if under MIN / no data
  function val(id, which) {
    var d = SL5Poll.store[id]; if (!d || !d.counts) return null;
    var s = S.summary(POLL[id], d); if (!s.ok || !s.p50) return null;
    var q = which === "p50" ? s.p50 : (which === "worried") === worseHigh(id) ? s.p75 : s.p25;
    return q ? q.v : null;
  }

  // the room's answers → { sliders, served, overrides(storyId), kept: [names] }
  function inputs(which) {
    var kept = {}, ov = {}, tau = null, served = true, cap = null;
    function get(id) { var v = val(id, which); if (v === null && asked(id)) kept[nameOf(id)] = 1; return v; }
    var t = get("c-Q12"); if (t !== null) tau = Math.max(0.05, Math.min(0.4, t / 10));
    var st = ["c-Q16a", "c-Q16b"].map(function (id) { var v = get(id); return v === null ? null : Math.max(0.01, Math.min(1, 1 - (1 - v / 10) / REACH[id])); })
      .filter(function (x) { return x !== null; });
    if (st.length) ov.strongMultiplier = st.reduce(function (a, b) { return a + b; }, 0) / st.length;
    var na = get("c-Q10a"), nb = get("c-Q10b");
    if (na !== null && nb !== null) {
      var k = ((na / 10) * (nb / 10)) / 0.5, det = {};
      Object.keys(V.DETECTION_BLOCKS).forEach(function (b) { det[b] = V.DETECTION_BLOCKS[b] * k; });
      ov.detectionBlocks = det;
    }
    var lead = {};
    Object.keys(ACT_BLOCKS).forEach(function (r) { var m = get("c-ACT." + r); if (m !== null) ACT_BLOCKS[r].forEach(function (b) { lead[b] = m; }); });
    var gaps = {};
    Object.keys(GAPS).forEach(function (r) {
      var g = get("c-QG." + r); if (g === null) return;
      gaps[GAPS[r]] = g <= 2.5 ? "closed" : g <= 3.5 ? "research" : "open";
      if (g <= 2.5) { // solved today = the host control's shortest lead time; known engineering = its longest (Nov 29)
        (V.GAP_HOSTS[GAPS[r]] || []).forEach(function (h) {
          var b = blockById(h.blockId), lt = b && b.time_to_deploy_months;
          if (lt && lt.min != null) lead[h.blockId] = g <= 1.5 ? lt.min : lt.max;
        });
      }
    });
    if (Object.keys(gaps).length) ov.linkOverrides = V.gapLinkOverrides(gaps);
    if (Object.keys(lead).length) ov.leadTimeMonths = lead;
    cap = get("c-CAP");
    var d8 = SL5Poll.store["c-Q8"];
    if (d8 && d8.counts && S.total(d8.counts) >= S.MIN) served = S.plurality(d8.counts) !== 2; // Internal only → not served
    else if (asked("c-Q8")) kept[nameOf("c-Q8")] = 1;
    var sliders = Object.assign({}, V.DEFAULT_SLIDERS); if (tau !== null) sliders.sl_bar = tau;
    return {
      world: { sliders: sliders, modelServedExternally: served ? undefined : false },
      overrides: function (storyId) {
        var o = Object.assign({}, ov), own = storyOwnCap(storyId);
        if (cap !== null && own) o.waveCapacity = Math.max(1, Math.round(own * cap / 12)); // the room's answer, in the stories' scale (mine = 12)
        return o;
      },
      kept: Object.keys(kept),
    };
  }
  // asked in this version of the talk (20 / 30 / 45 min): its group is some slide's data-poll-current (Dec 1: the 20-min
  // run skips Q15 and QG; those keep my number without a "too few answers" note)
  function asked(id) {
    var g = POLL[id] ? POLL[id].grp : id;
    return Deck.slides().some(function (s) { return s.dataset.pollCurrent === g; });
  }
  var blocksById = null;
  function blockById(id) {
    if (!blocksById) { blocksById = {}; V.blocks.forEach(function (b) { blocksById[b.id] = b; }); }
    var b = blocksById[id]; return b ? { time_to_deploy_months: b.time_to_deploy_months || (b.dimensions && b.dimensions.time_to_deploy_months) } : null;
  }
  function storyOwnCap(id) { var s = V.stories.filter(function (x) { return x.id === id; })[0]; return s ? s.waveCapacity : null; }

  // ---------- run (in small steps, so the slide stays smooth) ----------
  var cache = { sig: null, res: null, busy: false };
  function signature() {
    return JSON.stringify(D.POLLS.filter(function (p) { return p.grp !== "c-W"; }).map(function (p) { var d = SL5Poll.store[p.id]; return d && d.counts ? d.counts : 0; }));
  }
  function compute(done) {
    if (!V) return done(null);
    var sig = signature();
    if (cache.sig === sig && cache.res) return done(cache.res);
    if (cache.busy) return;
    cache.busy = true;
    var res = { mine: {}, p50: {}, worried: {}, confident: {}, kept: [] };
    var jobs = [];
    var mineIn = { world: { sliders: V.DEFAULT_SLIDERS }, overrides: function () { return undefined; } };
    var cases = { mine: mineIn, p50: inputs("p50"), worried: inputs("worried"), confident: inputs("confident") };
    res.kept = cases.p50.kept;
    Object.keys(cases).forEach(function (c) {
      STORIES.forEach(function (sid) { jobs.push(function () { res[c][sid] = V.outcome(sid, cases[c].world, cases[c].overrides(sid)); }); });
      jobs.push(function () { res[c].rogue = V.rogueAt(ROGUE_STORY, ROGUE_YEAR, cases[c].world, cases[c].overrides(ROGUE_STORY)); });
    });
    (function next() {
      var j = jobs.shift();
      if (!j) { cache = { sig: sig, res: res, busy: false }; return done(res); }
      try { j(); } catch (e) { console.error("finale", e); cache.busy = false; return done(null); }
      setTimeout(next, 0);
    })();
  }

  // ---------- words ----------
  function yr(y) { return y % 1 ? "mid-" + Math.floor(y) : String(y); }
  function verdict(o) {
    if (o.heldFrom[5]) return { big: "SL5 from " + yr(o.heldFrom[5]), small: "" };
    var small = o.firstReached[5] ? "touches SL5 in " + yr(o.firstReached[5]) + ", doesn't hold" : "no SL5 by 2035";
    if (o.heldFrom[4]) return { big: "SL4 from " + yr(o.heldFrom[4]), small: small };
    if (o.heldFrom[3]) return { big: "SL3 from " + yr(o.heldFrom[3]), small: small };
    return { big: "below SL3", small: small };
  }
  // one short line each (Nov 30: the two "quarter" lines wrapped): the room's range, worried end first
  function range(a, b) { return a === b ? "your range: all " + a : "your range: " + a + " to " + b; }
  function gloss(b) { return b === "contested" ? "about even odds" : ""; }
  function short(o) { var v = verdict(o); return v.big; }
  function cell(x, big, small) { x.innerHTML = '<b class="fin-big">' + big + "</b>" + (small ? '<span class="fin-small">' + small + "</span>" : ""); }

  function render(el, res) {
    var cells = el.querySelectorAll(".fin-c");
    if (!res) { // the engine failed: my numbers from the build (SL5V2_MINE), and say the rerun comes later (brief §4)
      var M = window.SL5V2_MINE;
      cells.forEach(function (x) {
        if (x.dataset.k !== "mine") return cell(x, "", "the rerun on your numbers will be published after the talk");
        if (!M) return cell(x, "–", "");
        if (x.dataset.s === "rogue") return cell(x, M.rogue.band, gloss(M.rogue.band));
        var v = verdict(M[x.dataset.s]); cell(x, v.big, v.small);
      });
      return;
    }
    cells.forEach(function (x) {
      var s = x.dataset.s, k = x.dataset.k;
      if (s === "rogue") {
        if (k === "mine") return cell(x, res.mine.rogue.band, gloss(res.mine.rogue.band));
        var gl = gloss(res.p50.rogue.band);
        return cell(x, res.p50.rogue.band, (gl ? gl + "<br>" : "") + range(res.worried.rogue.band, res.confident.rogue.band));
      }
      if (k === "mine") { var v = verdict(res.mine[s]); return cell(x, v.big, v.small); }
      var m = verdict(res.p50[s]);
      cell(x, m.big, (m.small ? m.small + "<br>" : "") + range(short(res.worried[s]), short(res.confident[s])));
    });
    var f = el.querySelector(".fin-kept");
    if (f) f.textContent = res.kept.length ? "Kept my number (under " + S.MIN + " answers): " + res.kept.join(", ") + "." : "";
  }

  function onSlide(el) {
    if (el.id !== "s18" && el.id !== "s17") return;
    compute(function (res) { var f = document.getElementById("s18"); if (f) render(f, res); });
  }
  // Click 3, forward: every row of the room's column runs at once, each with its own bar and the simulated year ticking
  // from 2026 to 2035; they finish one by one and each result lands as its bar ends (Nov 30, Nitzan: "show simultaneous
  // loading for every line with some animation so they finish one by one"). Jumps, reloads, back steps: final state.
  var runT = null, DUR = [1600, 2300, 3000, 3600];
  function run(el) {
    var cells = [].slice.call(el.querySelectorAll('.fin-c[data-k="yours"]')), t0 = Date.now();
    clearInterval(runT); el.classList.add("is-running");
    cells.forEach(function (c, i) {
      c.classList.remove("is-done");
      var L = c.querySelector(".fin-load");
      if (!L) { L = document.createElement("span"); L.className = "fin-load"; L.innerHTML = '<span class="fin-track"><i class="fin-fill"></i></span><span class="fin-yr mono"></span>'; c.appendChild(L); }
      L.querySelector(".fin-fill").style.animationDuration = DUR[i] + "ms";
      L.querySelector(".fin-fill").style.animationName = "none"; void L.offsetWidth; L.querySelector(".fin-fill").style.animationName = "";
    });
    runT = setInterval(function () {
      var dt = Date.now() - t0, all = true;
      cells.forEach(function (c, i) {
        var f = Math.min(1, dt / DUR[i]);
        c.querySelector(".fin-yr").textContent = "simulating " + Math.min(2035, 2026 + Math.floor(f * 10));
        if (f >= 1 && !cache.busy) c.classList.add("is-done"); else all = false;
      });
      if (all) { clearInterval(runT); el.classList.remove("is-running"); }
    }, 80);
  }
  Deck.onChange(function (el, step, dir) {
    onSlide(el);
    if (el.id !== "s18") return;
    if (step === 3 && dir === 1) run(el);
    else { clearInterval(runT); el.classList.remove("is-running"); el.querySelectorAll(".fin-c").forEach(function (c) { c.classList.remove("is-done"); }); }
  });
  Deck.listen("store", function () { var c = Deck.current(); if (c.el) onSlide(c.el); });
  window.SL5Finale = { compute: compute, inputs: inputs };
})();
