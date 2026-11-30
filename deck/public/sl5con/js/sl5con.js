/* SL5Con deck: the ledger strip, the model markers, small per-slide renderers. The finale engine comes in M3.
 * The ledger: one slot per model guess the room can replace. Each starts as "mine" and flips to "yours" once all its
 * polls are closed (bars shown) and each has at least SL5Stats.MIN valid answers; under that it says so and keeps mine.
 */
(function () {
  "use strict";
  var D = window.SL5_POLLS, S = window.SL5Stats, POLL = {};
  D.POLLS.forEach(function (p) { POLL[p.id] = p; });
  var ACT = D.GROUPS["c-ACT"].filter(function (id) { return id !== "c-CAP"; }), QG = D.GROUPS["c-QG"];

  // Time to activate = the longest ACT row (median months); "controls in build at once" (c-CAP) is asked in the
  // model's unit and feeds the finale, not this.
  function actNow() {
    return need(ACT, function (s) { var m = s.map(function (x) { return x.p50.v; }); return { months: Math.max.apply(null, m), longest: Math.max.apply(null, m) }; });
  }

  function med(id) { var d = SL5Poll.store[id]; return d && d.counts ? S.summary(POLL[id], d) : null; }
  function of10(v) { return (Math.round(v * 10) / 10).toFixed(1).replace(/\.0$/, "") + " of 10"; }

  // value(): {txt} when every poll is closed with enough answers; {low:true} under MIN; null while open/unknown
  function need(ids, f) {
    var ss = ids.map(med);
    if (ss.some(function (s) { return !s || !s.n; })) return null; // open, or closed without answers (not asked yet)
    if (ss.some(function (s) { return !s.ok || !s.p50; })) return { low: true };
    return { txt: f(ss) };
  }
  // titles carry the unit; values are bare numbers so "mine → yours" fits one line
  function num(v) { return (Math.round(v * 10) / 10).toFixed(1).replace(/\.0$/, ""); }
  // Plain-words titles (Nitzan, Nov 29: "the texts are not clear"); each slot appears once its question has been asked
  var SLOTS = [
    { k: "bar", t: "Attacks allowed at SL5 (of 10)", mine: "2", v: function () { return need(["c-Q12"], function (s) { return num(s[0].p50.v); }); } },
    { k: "strong", t: "Beat a 2-person rule, a one-way link (of 10)", mine: "4, 3", v: function () { return need(["c-Q16a", "c-Q16b"], function (s) { return num(s[0].p50.v) + ", " + num(s[1].p50.v); }); } },
    { k: "detect", t: "Failed attempts stopped (of 10)", mine: "5", v: function () { return need(["c-Q10a", "c-Q10b"], function (s) { return num(s[0].p50.v * s[1].p50.v / 10); }); } },
    { k: "exit", t: "Insiders who walk out (of 10)", mine: "6", v: function () { return need(["c-Q15"], function (s) { return num(s[0].p50.v); }); } },
    { k: "lead", t: "Months from go to SL5", mine: "44", v: function () { var a = actNow(); return a && a.txt ? { txt: String(Math.round(a.txt.months)) } : a; } },
    { k: "cap", on: "lead", t: "Controls built in parallel", mine: "12", v: function () { return need(["c-CAP"], function (s) { return String(Math.round(s[0].p50.v)); }); } },
    { k: "gaps", t: "Defences we know how to build", mine: "1 of " + QG.length, v: function () { return need(QG, function (s) { return s.filter(function (x) { return x.p50.v <= 2.5; }).length + " of " + QG.length; }); } },
    { k: "serve", t: "How the top model is served", mine: "Public", v: function () {
      var d = SL5Poll.store["c-Q8"]; if (!d || !d.counts || !S.total(d.counts)) return null;
      if (S.total(d.counts) < S.MIN) return { low: true };
      return { txt: ["Public", "Vetted", "Internal"][S.plurality(d.counts)] };
    } },
  ];

  var led = document.getElementById("ledger");
  function inDeck(k) { var x = SLOTS.filter(function (s) { return s.k === k; })[0]; if (x && x.on) k = x.on; return Deck.slides().some(function (el) { return el.dataset.slot === k; }); }
  // asked = its slide is this one or earlier in the current version of the deck
  function asked(k) {
    var sl = Deck.slides(), cur = sl.indexOf(Deck.current().el);
    var x = SLOTS.filter(function (s) { return s.k === k; })[0]; if (x && x.on) k = x.on;
    for (var i = 0; i <= cur; i++) if (sl[i].dataset.slot === k) return true;
    return false;
  }
  function renderLedger() {
    var c = Deck.current(), el = c.el;
    var on = !!(el && el.hasAttribute("data-ledger")) && SLOTS.some(function (x) { return asked(x.k); });
    led.classList.toggle("is-on", on);
    if (!on) return;
    // Two labelled rows (Nitzan, Nov 29: "where are my guesses? where are your answers?"): my number on top, the
    // room's answer under it, and the answer row always says why it is empty.
    // mine: null = the simulator's value comes with the pinned version (research/sl5con/model-values.json)
    led.innerHTML = '<div class="led-h"><span></span><span class="lh-m">My number</span><span class="lh-y">Your answer</span></div>' + SLOTS.filter(function (s) { return inDeck(s.k) && asked(s.k); }).map(function (s) {
      var v = null; try { v = s.v(); } catch (e) { console.error(e); }
      var cur = el.dataset.slot === s.k || (s.on && el.dataset.slot === s.on);
      var cls = "slot" + (v && v.txt ? " is-yours" : "") + (cur ? " is-cur" : "");
      // the question being asked keeps my number sealed until the slide opens it (Nov 30, Nitzan: "why does it show my
      // number before the vote?"): the strip must not anchor the room
      var opensAt = +(el.dataset.mineAt || el.dataset["clicks-" + Deck.len()] || el.dataset.clicks || 0); // data-mine-at = the click that shows my number
      var sealed = cur && !el.classList.contains("model-on") && Deck.current().step < opensAt;
      var mine = sealed ? '<span class="redact sl-redact"></span>' : s.mine == null ? '<span class="sl-fill">to fill in</span>' : '<span class="sl-m">' + s.mine + "</span>";
      var yours = v && v.txt ? '<span class="sl-y">' + v.txt + "</span>"
        : '<span class="sl-wait">' + (v && v.low ? "too few answers" : cur ? "after the vote" : "no answers") + "</span>";
      return '<div class="' + cls + '"><span class="sl-t">' + s.t + "</span>" + mine + yours + "</div>";
    }).join("");
  }

  // the model's own bar shows once its envelope is open
  function modelOn(el) { el.classList.toggle("model-on", !!el.querySelector(".env-open.on")); }

  // Q10: the room's noticed × stopped, next to the model's 5 of 10
  function q10(el) {
    var x = el.querySelector(".c10-room"); if (!x) return;
    var v = need(["c-Q10a", "c-Q10b"], function (s) { return of10(s[0].p50.v * s[1].p50.v / 10); });
    x.textContent = v && v.txt ? "This room: " + v.txt : "";
  }

  // S14: the room's time to activate, next to "within six months"
  // Click 2 lights the longest row (= time to activate), click 3 the "controls built at once" row (Nov 29: "what
  // happens in s14 when i click? i see nothing happening").
  function s14(el) {
    var v = el.querySelector(".c14-v"); if (!v) return;
    var a = actNow(), ss = ACT.map(med), li = -1;
    if (a && a.txt) ss.forEach(function (s, i) { if (li < 0 || s.p50.v > ss[li].p50.v) li = i; });
    el.querySelectorAll(".srow").forEach(function (r) { var c = r.querySelector("[data-results]"); r.classList.toggle("is-longest", li >= 0 && c && c.dataset.results === ACT[li]); });
    el.classList.toggle("has-longest", li >= 0);
    v.textContent = a && a.txt ? Math.round(a.txt.months) + " months" : a && a.low ? "too few answers" : "no answers yet";
    el.querySelector(".c14-how").textContent = a && a.txt ? "(the longest row)" : "";
    var cp = need(["c-CAP"], function (s) { return Math.round(s[0].p50.v); });
    el.querySelector(".c14-cv").textContent = cp && cp.txt ? cp.txt : cp && cp.low ? "too few answers" : "no answers yet";
  }

  // Title wall (S0, S1): real lines of the model's data, scrolling; every ~1.4s a number gets red-penned → "?"
  var walls = document.querySelectorAll(".wall"), wallT = null;
  (function buildWalls() {
    var L = window.SL5_WALL || [];
    function esc2(x) { return String(x).replace(/[&<>]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]; }); }
    var html = "";
    for (var c = 0; c < 4; c++) {
      var col = L.slice(c * 80, c * 80 + 80); col = col.concat(col);
      html += '<div class="wall-col" style="animation-delay:' + (-c * 23) + 's">' + col.map(function (l) {
        return "<p>" + esc2(l).replace(/(: |\{ "min": |, "max": )(\d+)/g, '$1<i class="num">$2</i>') + "</p>";
      }).join("") + "</div>";
    }
    walls.forEach(function (w) { w.innerHTML = html; });
  })();
  function penOne(w) {
    var nums = w.querySelectorAll(".num:not(.pen)"); if (!nums.length) return;
    var r = w.getBoundingClientRect(), pick = null;
    for (var t = 0; t < 12 && !pick; t++) { var n = nums[Math.floor(Math.random() * nums.length)], b = n.getBoundingClientRect(); if (b.top > r.top + 40 && b.bottom < r.bottom - 40) pick = n; }
    if (pick) pick.classList.add("pen");
  }
  function wallFor(el) {
    clearInterval(wallT);
    var w = el && el.querySelector(".wall"); if (!w || Deck.thumb) return;
    wallT = setInterval(function () { penOne(w); }, 1400);
  }

  // ---------- S12: the revote. Candidates = Q12, Q16 (a+b), Q10 (a+b); the pick = the widest middle half (IQR
  // as a share of the scale), unless the presenter overrides it with keys 1-3 on this slide.
  var CANDS = [
    { g: "c-R12", t: "Attacks allowed at SL5", ids: ["c-Q12"] },
    { g: "c-R16", t: "Beating a two-person rule or a one-way link", ids: ["c-Q16a", "c-Q16b"] },
    { g: "c-R10", t: "Noticing and stopping failed attacks", ids: ["c-Q10a", "c-Q10b"] },
  ];
  var pickOverride = null, t0 = null, tick12 = null;
  function spreadOf(c) {
    var v = c.ids.map(function (id) { var d = SL5Poll.store[id]; return d && d.counts ? S.spread(POLL[id], d) : null; }).filter(function (x) { return x != null; });
    return v.length ? Math.max.apply(null, v) : null;
  }
  function pick() {
    if (pickOverride) return pickOverride;
    var best = null, bv = -1;
    CANDS.forEach(function (c) { var v = spreadOf(c); if (v != null && v > bv) { bv = v; best = c; } });
    return best || CANDS[0];
  }
  window.SL5DynCurrent = function (el) { return el.id === "s12" ? pick().g : null; };
  function s12(el) {
    if (el.id !== "s12") return;
    var p = pick();
    el.querySelector(".c12-cands").innerHTML = CANDS.map(function (c, i) {
      var v = spreadOf(c);
      return '<div class="c12-c' + (c === p ? " is-pick" : "") + '"><span class="mono c12-k">' + (i + 1) + '</span><b>' + c.t + '</b>' +
        '<span class="c12-bar"><i style="width:' + (v == null ? 0 : Math.round(v * 100)) + '%"></i></span><span class="mono mut">' +
        (v == null ? "no answers yet" : "how far apart you are: " + Math.round(v * 100) + "% of the scale") + "</span></div>";
    }).join("");
    el.querySelector(".c12-q").textContent = p.ids.length === 1 ? POLL[p.ids[0]].q : p.t;
    var n = el.querySelector(".c12-n"); n.dataset.voters = p.g;
    var after = el.querySelector(".c12-after");
    if (after.dataset.g !== p.g) {
      after.dataset.g = p.g;
      // One stacked bar for before and one for after, per question: fits two questions above the strip (Nov 30: the
      // side-by-side bar lists for a two-question pick ran into the strip)
      after.innerHTML = '<p class="cq">Before and after talking to your neighbours</p><div class="c12-rows">' + p.ids.map(function (id) {
        var P0 = POLL[id];
        var seen = document.querySelector('.slide:not(#s12) [data-results="' + id + '"]'), rq = seen && seen.closest('.col') && seen.closest('.col').querySelector('.rq');
        return '<div class="c12-row"><p class="rq">' + (rq ? rq.textContent : P0.q) + '</p>' +
          '<div class="legend c12-leg">' + P0.o.map(function (o, i) { return '<span class="lg' + i + '">' + o + "</span>"; }).join("") + "</div>" +
          '<div class="srow"><p class="rq">Before</p><div class="cbars stack" data-results="' + id + '"></div></div>' +
          '<div class="srow"><p class="rq">After</p><div class="cbars stack" data-results="' + id + '.r"></div></div></div>';
      }).join("") + "</div>";
    }
  }
  function timer(el, step, dir) {
    clearInterval(tick12);
    var t = el.querySelector(".c12-timer"); if (!t) return;
    if (step !== 1) return;
    if (dir === 1 || !t0) t0 = Date.now();
    var run = function () {
      var left = Math.max(0, 120 - Math.floor((Date.now() - t0) / 1000));
      t.textContent = Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0");
      t.classList.toggle("is-done", left === 0);
    };
    run(); tick12 = setInterval(run, 250);
  }
  Deck.listen("key", function (k) {
    var c = Deck.current(); if (!c.el || c.el.id !== "s12" || c.step !== 0) return;
    var i = ["1", "2", "3"].indexOf(k); if (i < 0) return;
    pickOverride = CANDS[i]; s12(c.el); Deck.toast("Revote: " + CANDS[i].t);
  });

  // S18: the room's gut (Q9) opens next to the Crash Program, the story that matches its wording
  function gut(el) {
    var x = el.querySelector(".fin-gut"); if (!x) return;
    var act = el.querySelector(".fin-act"), a = actNow();
    if (act) act.innerHTML = a && a.txt ? "Your time to activate: <b class=\"amb\">" + Math.round(a.txt.months) + " months</b>. The Standard: within six months." : "";
    var p = POLL["c-Q9"], d = SL5Poll.store["c-Q9"], sm = d && d.counts ? S.summary(p, d) : null;
    if (!sm || !sm.n) { x.textContent = "no answers"; return; }
    var b = sm.p50.bin;
    x.textContent = "SL5 by " + (p.top === "label" && b === p.o.length - 1 ? p.o[b] : String(Math.floor(sm.p50.v))) + (sm.ok ? "" : " (few answers)");
  }

  // gag slides: the gag runs while the room votes; from the reveal click on, the bars move up (S9 has several gag beats)
  function gagState(el, step) { if (el.classList.contains("gagslide")) el.classList.toggle("is-revealed", step >= +(el.dataset.reveal || 1)); }
  Deck.onChange(function (el, step, dir) { gagState(el, step); modelOn(el); q10(el); s14(el); s12(el); gut(el); timer(el, step, dir); renderLedger(); wallFor(el); });
  Deck.listen("results", function (x) { q10(x.el); s14(x.el); if (Deck.current().step === 0) s12(x.el); renderLedger(); });
  Deck.listen("store", renderLedger);
  Deck.listen("len", renderLedger);
})();
