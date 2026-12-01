/* SL5Con deck ↔ poll backend (fork of ../../js/poll.js for SL5Con's rules).
 * Slide attributes:
 *   data-poll-current="c-Q12"   on enter (forward): phones show that group (opens its polls; needs the admin key)
 *   data-poll-close="c-W,c-N3"  on enter (forward): close those polls
 *   data-reveal="N"             at step N (forward): close the slide's data-poll-current group → the bars appear
 *                               (results stay hidden server-side while a poll is open; only counts show)
 * Elements (live while their slide is active, refreshed every 1s):
 *   .cbars[data-results="c-Q12"]  bars once closed; while open: "N votes" only. data-model="2" = the model's bin
 *   [data-voters="c-Q12"]  phones that answered the group · [data-skip="c-Q12"] skips
 *   .qrbox[data-qr="vote|links"] · [data-url="vote|links"]
 * Results are kept per poll id (SL5Poll.store) across slides for the ledger and the finale; on load every group is
 * fetched once, so a reload mid-talk rebuilds them. No data for 5s on a live slide → .nodata (show of hands).
 * Never fakes numbers. Keys: K admin key · H show of hands · A admin page · P re-push phones.
 */
(function () {
  "use strict";
  var D = window.SL5_POLLS, LS = Deck.LS;
  var thumb = Deck.thumb;
  var base = thumb ? null : SL5Config.base;
  var phoneHost = SL5Config.phoneHost, phoneUrl = SL5Config.phoneUrl;
  if (window.SL5_OFFLINE || location.protocol === "file:") document.body.classList.add("is-offline");
  var LINKS_CUR = D.TALK.linksCur || "c-links";

  var urlKey = thumb ? null : SL5UrlKey();
  if (urlKey) LS.set("sl5:deckkey", urlKey);
  var key = window.SL5_DEMO ? "demo" : LS.get("sl5:deckkey"); // demo.js: the fake server takes any key
  Deck.listen("urlkey", function (k) { key = k; LS.set("sl5:deckkey", k); Deck.warn(""); repush(Deck.current().el); });
  Deck.listen("key", function (k) {
    if (k === "k" || k === "K") {
      Deck.ask("Admin key for " + (base || "(offline)"), { password: true, hint: "Enter = save · empty = remove · Esc = cancel" }).then(function (v) {
        if (v === null) return;
        key = v.trim() || null; LS.set("sl5:deckkey", key);
        if (!key) return Deck.toast("Admin key removed");
        Deck.warn(""); Deck.toast("Admin key saved");
        repush(Deck.current().el);
      });
    }
    if (k === "h" || k === "H") { var hs = document.body.classList.toggle("show-hands"); Deck.toast(hs ? "Show-of-hands mode" : "Live polls"); }
    if (k === "a" || k === "A") { if (window.SL5_DEMO) Deck.toast("Demo mode: made-up votes, no admin page"); else if (base) window.open(base + "/admin", "_blank"); else Deck.toast("Offline: no admin page"); }
    if (k === "p" || k === "P") repush(Deck.current().el);
  });

  function admin(path, body) {
    if (!base) return Promise.resolve(false);
    if (!key) { Deck.warn("No admin key (press K): phones not switched"); return Promise.resolve(false); }
    return SL5Fetch(base + "/api/admin/" + path, {
      method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + key }, body: JSON.stringify(body),
    }).then(function (r) {
      if (r.status === 401) Deck.warn("Admin key rejected (press K)");
      else if (r.status === 409) Deck.warn("Poll server is on another talk's run: open the admin page (A) → activate an SL5Con run");
      else if (!r.ok) Deck.warn("Poll server error " + r.status);
      else if (path !== "deck") Deck.warn("");
      return r.ok;
    }).catch(function () { Deck.warn("Poll server unreachable"); return false; });
  }

  var POLL = {}; D.POLLS.forEach(function (x) { POLL[x.id] = x; });
  var ALL_IDS = D.POLLS.map(function (p) { return p.id; });
  function groupOf(id) { return POLL[id] ? POLL[id].grp : D.GROUPS[id] ? id : null; }
  function closeIds(el) { return el.dataset.pollClose ? el.dataset.pollClose.split(",") : []; }
  // a slide's group: data-poll-current, or a dynamic one (the revote: picked live) via window.SL5DynCurrent(el)
  function curOf(el) { return el.dataset.pollCurrent || (window.SL5DynCurrent ? window.SL5DynCurrent(el) : null); }
  function curAt(el) { return +(el.dataset.currentAt || 0); } // the step at which the slide sets current (default: entry)
  function revealIds(el) { var g = curOf(el); return g && D.GROUPS[g] ? D.GROUPS[g] : []; }

  // forward entry: close first, then set current (both read-modify-write `open` server-side)
  function pollActions(el) {
    var ids = closeIds(el);
    expectClosed(ids);
    if (curOf(el) && !curAt(el)) expectOpen(D.GROUPS[curOf(el)] || []);
    var p = ids.length ? admin("open", { ids: ids, open: false }) : Promise.resolve();
    return p.then(function () { if (curOf(el) && !curAt(el)) return admin("current", { current: curOf(el) }); });
  }
  function reveal(el) {
    var ids = revealIds(el);
    expectClosed(ids);
    return ids.length ? admin("open", { ids: ids, open: false }).then(function () { tick(); }) : Promise.resolve();
  }
  // What phones should show at (slide, step), as if walked forward from S0: the last data-poll-current, that group's
  // polls open minus every close since (data-poll-close, and data-reveal steps already passed).
  function effective(el, step) {
    var slides = Deck.slides(), i = slides.indexOf(el), cur = null, closed = [];
    for (var j = 0; j <= i; j++) {
      var s = slides[j];
      closed = closed.concat(closeIds(s));
      if (curOf(s) && (j < i || step >= curAt(s))) { cur = curOf(s); closed = closed.filter(function (id) { return groupOf(id) !== cur; }); }
      if (s.dataset.reveal !== undefined && (j < i || step >= +s.dataset.reveal)) closed = closed.concat(revealIds(s));
    }
    var open = cur && D.GROUPS[cur] ? D.GROUPS[cur].filter(function (id) { return closed.indexOf(id) < 0; }) : [];
    return { cur: cur || "idle", shut: ALL_IDS.filter(function (id) { return open.indexOf(id) < 0; }) };
  }
  function applyEffective(el, step) {
    var e = effective(el, step);
    expect = {}; qrState(); expectOpen(e.cur && D.GROUPS[e.cur] ? D.GROUPS[e.cur].filter(function (id) { return e.shut.indexOf(id) < 0; }) : []);
    return admin("current", { current: e.cur }).then(function (ok) { return ok && e.shut.length ? admin("open", { ids: e.shut, open: false }) : ok; })
      // a jump opens the group, then closes what is past its reveal: a fetch in between stored "hidden" for polls
      // that are closed now. Refetch everything once settled, so the strip and the finale see the closed results.
      .then(function (ok) { warmStore(); return { ok: ok, cur: e.cur }; });
  }
  function repush(el) {
    if (!base) return Deck.toast("Offline copy: no phones");
    if (!key) { Deck.warn("No admin key (press K): phones not switched"); return Deck.toast("Phones NOT switched: no admin key (press K)"); }
    applyEffective(el, Deck.current().step).then(function (r) { Deck.toast(r.ok ? "Phones → " + r.cur : "Phones NOT switched: see the warning"); tick(); });
  }

  // ---------- QR + URLs ----------
  function qrSvg(text) { var q = qrcode(0, "M"); q.addData(text); q.make(); return q.createSvgTag({ cellSize: 8, margin: 0, scalable: true }); }
  function fillStatic() {
    document.querySelectorAll("[data-qr]").forEach(function (el) { el.innerHTML = qrSvg(phoneUrl + (el.dataset.qr === "links" ? "/links?t=sl5con" : "")); });
    document.querySelectorAll("[data-url]").forEach(function (el) { el.innerHTML = phoneHost.replace(/^([^.]+)/, "<b>$1</b>") + (el.dataset.url === "links" ? "/links" : ""); });
  }

  // ---------- results store + rendering ----------
  var store = {}, voters = {}, timer = null, lastOk = 0, enteredAt = 0, activeEl = null;
  // Polls the deck has opened and not closed since. Their results are hidden server-side; mark them hidden here at
  // once, and ignore bars from a fetch that predates the open (the load-time fetch of every group runs while all
  // polls are closed). Without this, entering a poll slide flashed stale bars, then switched to the counter
  // (Nitzan, Nov 30: "it shows bars of results, then disappears and starts counting").
  var expect = {};
  function hiddenCopy(d) { return { counts: null, hidden: true, open: true, total: d ? d.total : 0, skip: d ? d.skip : 0 }; }
  function expectOpen(ids) { ids.forEach(function (id) { if (!POLL[id] || !POLL[id].hide) return; expect[id] = 1; if (!store[id] || store[id].counts) store[id] = hiddenCopy(store[id]); }); qrState(); }
  function expectClosed(ids) { ids.forEach(function (id) { delete expect[id]; }); qrState(); }
  // A small "scan to vote" QR in the corner while a poll is open, for late arrivals (Nov 30); not on slides with their own QR.
  // Only where it helps (Nov 30, Nitzan: "doesn't have to appear always; during polls or right before them"): this
  // slide's own vote is open, or the next slide asks one. The opening W poll stays open all talk; it doesn't count.
  function qrState() {
    var el = activeEl, show = false;
    if (el && base && !thumb && !el.querySelector("[data-qr]")) {
      var g = curOf(el), sl = Deck.slides(), nx = sl[sl.indexOf(el) + 1];
      show = !!(g && D.GROUPS[g] && D.GROUPS[g].some(function (id) { return expect[id]; })) ||
        !!(nx && nx.dataset.pollCurrent && !nx.querySelector("[data-qr]"));
    }
    document.body.classList.toggle("show-voteqr", show);
  }
  function liveEls(el) { return el.querySelectorAll("[data-results],[data-voters],[data-skip],[data-total]"); }
  function grpsFor(el) {
    var g = {};
    liveEls(el).forEach(function (x) { var id = x.dataset.results || x.dataset.voters || x.dataset.skip || x.dataset.total; var gg = groupOf(id); if (gg) g[gg] = 1; });
    return Object.keys(g);
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }

  function renderBars(box, poll, d) {
    var shown = !!(d && d.counts);
    box.classList.toggle("is-hidden", !shown);
    if (!shown) {
      box.innerHTML = '<div class="cb-wait"><span class="cb-n">' + (d ? d.total : "–") + '</span> ' + (d && d.total === 1 ? "vote" : "votes") +
        (d && d.skip ? ' <span class="cb-skip">(' + d.skip + ' skipped)</span>' : "") + "</div>";
      box.dataset.built = "";
      return;
    }
    var counts = d.counts, tot = d.total, model = box.dataset.model !== undefined ? +box.dataset.model : -1;
    if (box.classList.contains("stack")) return renderStack(box, poll, d);
    var max = Math.max.apply(null, counts);
    if (box.dataset.built !== poll.id) {
      box.innerHTML = poll.o.map(function (o, i) {
        return '<div class="cb" data-i="' + i + '"><div class="cb-lbl">' + esc(o) + '</div><div class="cb-track"><div class="cb-fill"></div><span class="cb-model">mine</span></div><div class="cb-pct">–</div></div>';
      }).join("") + '<div class="cb-foot"></div>';
      box.dataset.built = poll.id;
      void box.offsetWidth;
    }
    box.querySelectorAll(".cb").forEach(function (b) {
      var i = +b.dataset.i, n = counts[i];
      var f = b.querySelector(".cb-fill"), w = (tot ? (100 * n) / tot : 0) + "%";
      f.style.width = w; f.style.setProperty("--h", w); // .mini = vertical bars
      b.querySelector(".cb-pct").textContent = tot ? Math.round((100 * n) / tot) + "%" : "–";
      b.classList.toggle("lead", tot > 0 && n === max && n > 0);
      b.classList.toggle("is-model", i === model);
    });
    box.querySelector(".cb-foot").textContent = plural(tot, "answer") + (d.skip ? ", " + d.skip + " skipped" : "") + (tot < SL5Stats.MIN ? " (under " + SL5Stats.MIN + ": my number stays)" : "");
  }

  // one 100% bar per row, a segment per option (ordinal scale: lighter = sooner / more solved); share labels inside
  function renderStack(box, poll, d) {
    var counts = d.counts, tot = d.total;
    if (box.dataset.built !== poll.id) {
      box.innerHTML = '<div class="st-bar">' + poll.o.map(function (o, i) { return '<div class="st-seg lg' + i + '" title="' + esc(o) + '"><span></span></div>'; }).join("") +
        '</div><div class="st-n"></div>';
      box.dataset.built = poll.id;
      void box.offsetWidth;
    }
    box.querySelectorAll(".st-seg").forEach(function (seg, i) {
      var pc = tot ? (100 * counts[i]) / tot : 0;
      seg.style.width = pc + "%";
      seg.querySelector("span").textContent = pc >= 8 ? Math.round(pc) + "%" : "";
    });
    box.querySelector(".st-n").textContent = !tot ? "no answers yet" : tot + (d.skip ? " (" + d.skip + " skipped)" : "") + (tot < SL5Stats.MIN ? ", too few" : "");
  }

  function setText(x, v) {
    if (x.textContent === v) return;
    var grew = parseInt(v, 10) > parseInt(x.textContent, 10);
    x.textContent = v;
    if (grew) { x.classList.remove("bump"); void x.offsetWidth; x.classList.add("bump"); }
  }

  function render(el) {
    el.querySelectorAll("[data-results]").forEach(function (box) { var id = box.dataset.results; if (POLL[id]) renderBars(box, POLL[id], store[id]); });
    el.querySelectorAll("[data-voters]").forEach(function (x) { var v = voters[groupOf(x.dataset.voters)]; setText(x, v == null ? "–" : String(v)); });
    el.querySelectorAll("[data-skip]").forEach(function (x) { var d = store[x.dataset.skip]; setText(x, d ? String(d.skip || 0) : "–"); });
    el.querySelectorAll("[data-total]").forEach(function (x) { var d = store[x.dataset.total]; setText(x, d ? String(d.total) : "–"); });
    Deck.emit("results", { el: el, store: store });
  }

  function fetchGroups(grps) {
    return Promise.all(grps.map(function (g) {
      return SL5Fetch(base + "/api/results?grp=" + encodeURIComponent(g), { cache: "no-store" }).then(function (r) { if (!r.ok) throw 0; return r.json(); })
        .then(function (d) {
          Object.keys(d.polls).forEach(function (id) { var x = d.polls[id]; store[id] = expect[id] && x.counts ? hiddenCopy(x) : x; });
          voters[g] = d.voters;
        });
    }));
  }

  function tick() {
    clearTimeout(timer);
    var el = activeEl; if (!el) return;
    var grps = grpsFor(el); if (!grps.length) return;
    if (!base) { if (!thumb) el.classList.add("nodata"); return; }
    fetchGroups(grps).then(function () {
      if (el !== activeEl) return;
      lastOk = Date.now(); el.classList.remove("nodata"); render(el);
    }).catch(function () {
      if (el !== activeEl) return;
      if (Date.now() - Math.max(lastOk, enteredAt) > 5000) el.classList.add("nodata");
    }).then(function () { if (el === activeEl) timer = setTimeout(tick, document.hidden ? 5000 : 1000); });
  }

  // once on load: every group, so the ledger and the finale have the room's answers after a reload mid-talk
  function warmStore() {
    if (!base) return;
    fetchGroups(Object.keys(D.GROUPS)).then(function () { Deck.emit("store", store); if (activeEl) render(activeEl); }).catch(function () {});
  }

  var lastIdx = -1;
  Deck.onChange(function (el, step, dir) {
    var slides = Deck.slides(), idx = slides.indexOf(el);
    if (el !== activeEl) {
      activeEl = el; enteredAt = Date.now(); clearTimeout(timer);
      if (dir === 1) pollActions(el);
      else if (dir === 0 && idx > lastIdx) { if (lastIdx < 0 && base) repush(el); else applyEffective(el, step); }
      lastIdx = idx; qrState();
      if (liveEls(el).length) { try { render(el); } catch (e) { console.error(e); } tick(); }
    } else if (dir === 1 && el.dataset.reveal !== undefined && step === +el.dataset.reveal) reveal(el);
    else if (dir === 1 && curAt(el) && step === curAt(el) && curOf(el)) { expectOpen(D.GROUPS[curOf(el)] || []); render(el); admin("current", { current: curOf(el) }).then(tick); }
  });

  window.SL5Poll = {
    base: base, phoneUrl: phoneUrl, admin: admin, key: function () { return key; }, store: store, voters: voters,
    setCurrent: function (c) { return admin("current", { current: c }); }, refresh: tick, linksCur: LINKS_CUR,
  };
  fillStatic();
  warmStore();
})();
