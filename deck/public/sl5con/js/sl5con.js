/* SL5Con deck: the ledger strip, the model markers, small per-slide renderers. The finale engine comes in M3.
 * The ledger: one slot per model guess the room can replace. Each starts as "mine" and flips to "yours" once all its
 * polls are closed (bars shown) and each has at least SL5Stats.MIN valid answers; under that it says so and keeps mine.
 */
(function () {
  "use strict";
  var D = window.SL5_POLLS, S = window.SL5Stats, POLL = {};
  D.POLLS.forEach(function (p) { POLL[p.id] = p; });
  var ACT = D.GROUPS["c-ACT"].filter(function (id) { return id !== "c-CAP"; }), QG = D.GROUPS["c-QG"];

  // Time to activate: the ACT rows (median months each) run in parallel, at most `cap` at a time (the room's
  // "programmes in parallel"); longest-first onto the least-loaded slot. cap ≥ rows = simply the longest row.
  function activation(months, cap) {
    var slots = []; for (var i = 0; i < Math.max(1, Math.round(cap)); i++) slots.push(0);
    months.slice().sort(function (a, b) { return b - a; }).forEach(function (m) {
      var k = slots.indexOf(Math.min.apply(null, slots)); slots[k] += m;
    });
    return Math.max.apply(null, slots);
  }
  function actNow() { // {months, longest, cap} or a need() status
    return need(ACT.concat(["c-CAP"]), function (s) {
      var m = s.slice(0, ACT.length).map(function (x) { return x.p50.v; }), cap = s[ACT.length].p50.v;
      return { months: activation(m, cap), longest: Math.max.apply(null, m), cap: cap };
    });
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
  var SLOTS = [
    { k: "bar", t: "The bar", mine: "2 of 10", v: function () { return need(["c-Q12"], function (s) { return of10(s[0].p50.v); }); } },
    { k: "strong", t: "A strong control", mine: "≈4 · ≈3 of 10", v: function () { return need(["c-Q16a", "c-Q16b"], function (s) { return of10(s[0].p50.v).replace(" of 10", "") + " · " + of10(s[1].p50.v).replace(" of 10", "") + " /10"; }); } },
    { k: "detect", t: "Noticed × stopped", mine: "5 of 10", v: function () { return need(["c-Q10a", "c-Q10b"], function (s) { return of10(s[0].p50.v * s[1].p50.v / 10); }); } },
    { k: "exit", t: "Insider exit", mine: "–", v: function () { return need(["c-Q15"], function (s) { return of10(s[0].p50.v); }); } },
    { k: "lead", t: "Time to activate", mine: "–", v: function () { var a = actNow(); return a && a.txt ? { txt: Math.round(a.txt.months) + " months" } : a; } },
    { k: "gaps", t: "Gaps closable", mine: "1 of 4", v: function () { return need(QG, function (s) { return s.filter(function (x) { return x.p50.v <= 2.5; }).length + " of 4"; }); } },
    { k: "serve", t: "Serving", mine: "Public API", v: function () {
      var d = SL5Poll.store["c-Q8"]; if (!d || !d.counts || !S.total(d.counts)) return null;
      if (S.total(d.counts) < S.MIN) return { low: true };
      return { txt: ["Public API", "Vetted only", "Internal only"][S.plurality(d.counts)] };
    } },
  ];

  var led = document.getElementById("ledger");
  function inDeck(k) { return Deck.slides().some(function (el) { return el.dataset.slot === k; }); }
  function renderLedger() {
    var c = Deck.current(), el = c.el;
    var on = !!(el && el.hasAttribute("data-ledger"));
    led.classList.toggle("is-on", on);
    if (!on) return;
    led.innerHTML = SLOTS.filter(function (s) { return inDeck(s.k); }).map(function (s) {
      var v = null; try { v = s.v(); } catch (e) { console.error(e); }
      var cls = "slot" + (v && v.txt ? " is-yours" : "") + (v && v.low ? " is-low" : "") + (el.dataset.slot === s.k ? " is-cur" : "");
      var val = v && v.txt ? '<span class="sl-mine">' + s.mine + '</span><span class="sl-arrow">→</span><span class="sl-yours">' + v.txt + "</span>"
        : '<span class="sl-mine">' + s.mine + "</span>" + (v && v.low ? '<span class="sl-note">too few answers: mine stays</span>' : "");
      return '<div class="' + cls + '"><span class="sl-t">' + s.t + "</span>" + val + "</div>";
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
  function s14(el) {
    var v = el.querySelector(".c14-v"); if (!v) return;
    var a = actNow();
    v.textContent = a && a.txt ? Math.round(a.txt.months) + " months" : a && a.low ? "too few answers" : "–";
    el.querySelector(".c14-how").textContent = a && a.txt ? "(longest row " + Math.round(a.txt.longest) + " months · " + (Math.round(a.txt.cap * 10) / 10) + " programmes in parallel)" : "";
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

  Deck.onChange(function (el) { modelOn(el); q10(el); s14(el); renderLedger(); wallFor(el); });
  Deck.listen("results", function (x) { q10(x.el); s14(x.el); renderLedger(); });
  Deck.listen("store", renderLedger);
  Deck.listen("len", renderLedger);
})();
