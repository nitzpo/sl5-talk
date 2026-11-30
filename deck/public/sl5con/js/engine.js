/* SL5Con deck engine (fork of ../../js/engine.js; the Tel Aviv deck keeps its own): stage scaling, step model, keys,
 * hash routing, talk length (20 / 30 / 45 min), HUD.
 *
 * Slides: <section class="slide" id="s7" data-clicks="3" data-len="30,45" data-at="5:15">
 *   - data-clicks: number of clicks (states 0..clicks). data-clicks-20 / -30 / -45 override it at that length.
 *   - data-len="30,45": the slide is in those versions only (none = every version). Default length 30.
 * Elements: data-in="N" (visible from step N), data-out="M" (hidden from step M),
 *   data-len="45" on an element inside a slide: shown only at those lengths.
 * Hooks: Deck.on("s7", { enter(el, step, dir), step(el, step, dir), leave(el, dir) })
 *   dir: +1 forward, -1 back, 0 jump/reload (render final state of that step instantly).
 */
(function () {
  "use strict";
  var W = 1920, H = 1080;
  var stage = document.getElementById("stage");
  var all = [].slice.call(document.querySelectorAll(".slide"));
  var hooks = {}, listeners = [];
  var params = new URLSearchParams(location.search);
  var LS = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} },
  };
  var thumb = params.has("thumb"); // presenter previews: no keys, no mouse, no overlays
  var LENS = [45, 30, 20]; // C cycles in this order; 45 = default (Nov 30)
  var len = +(params.get("len") || LS.get("sl5con:len") || 45);
  if (LENS.indexOf(len) < 0) len = 45;
  var cut = len !== 30; // kept for sync/presenter messages: "not the default version"
  function inLen(el) { var l = el.dataset.len; return !l || l.split(",").map(Number).indexOf(len) >= 0; }
  var cur = -1, step = 0, list = [];

  function fit() {
    var s = Math.min(innerWidth / W, innerHeight / H);
    stage.style.transform = "translate(-50%,-50%) scale(" + s + ")";
  }

  function buildList() {
    list = all.filter(inLen);
    document.body.dataset.len = len;
  }
  function clicksOf(el) {
    var c = el.dataset["clicks-" + len] !== undefined ? el.dataset["clicks-" + len] : el.dataset.clicks;
    return Math.max(0, parseInt(c || "0", 10));
  }

  function applyStep(el, s) {
    el.setAttribute("data-step", s);
    el.querySelectorAll("[data-in],[data-out]").forEach(function (x) {
      var i = x.hasAttribute("data-in") ? +x.dataset.in : 0;
      var o = x.hasAttribute("data-out") ? +x.dataset.out : Infinity;
      x.classList.toggle("on", s >= i && s < o);
    });
    el.querySelectorAll("[data-len]").forEach(function (x) { x.hidden = !inLen(x); });
  }

  function call(id, name, a, b, c) {
    var h = hooks[id];
    if (h && h[name]) { try { h[name](a, b, c); } catch (e) { console.error(id, name, e); } }
  }

  function go(idx, s, dir) {
    idx = Math.max(0, Math.min(list.length - 1, idx));
    var el = list[idx], prev = list[cur];
    s = Math.max(0, Math.min(clicksOf(el), s));
    var instant = dir === 0;
    // Instant mode (jump/reload) stays on until the next real navigation, so delayed animations
    // can't restart and the slide keeps its final state (screenshots, PDF). Cleared before animating.
    if (!instant && el.classList.contains("instant")) { el.classList.remove("instant"); void el.offsetWidth; }
    if (prev !== el) {
      if (prev) { prev.classList.remove("active"); call(prev.id, "leave", prev, dir); }
      if (instant) el.classList.add("instant");
      el.classList.toggle("fwd", dir === 1); // intro animations play only on forward entry
      applyStep(el, s);
      el.classList.add("active");
      cur = idx; step = s;
      call(el.id, "enter", el, s, dir);
      call(el.id, "step", el, s, dir);
    } else {
      if (instant) el.classList.add("instant");
      if (dir === -1) el.classList.remove("fwd"); // stepping back: snap to final states, never replay intros
      applyStep(el, s);
      step = s;
      call(el.id, "step", el, s, dir);
    }
    history.replaceState(null, "", "#" + el.id + (s ? "." + s : ""));
    listeners.forEach(function (f) { try { f(el, s, dir); } catch (e) { console.error(e); } });
    hud();
  }

  function next() {
    var el = list[cur];
    if (step < clicksOf(el)) go(cur, step + 1, 1);
    else if (cur < list.length - 1) go(cur + 1, 0, 1);
  }
  function prev() {
    if (step > 0) go(cur, step - 1, -1);
    else if (cur > 0) go(cur - 1, clicksOf(list[cur - 1]), -1);
  }
  function fromHash() {
    var m = /^#([\w-]+)(?:\.(\d+))?/.exec(location.hash);
    if (!m) return go(0, 0, 0);
    var idx = list.findIndex(function (el) { return el.id === m[1]; });
    if (idx < 0) { // slide hidden by cut mode: go to the next visible one
      var i = all.findIndex(function (el) { return el.id === m[1]; });
      idx = i < 0 ? 0 : list.indexOf(all.slice(i).filter(function (el) { return list.indexOf(el) >= 0; })[0]);
      return go(Math.max(0, idx), 0, 0);
    }
    go(idx, +(m[2] || 0), 0);
  }

  function setLen(v) {
    var id = list[cur] && list[cur].id;
    len = v; cut = len !== 45; LS.set("sl5con:len", len === 45 ? null : String(len));
    buildList();
    var idx = list.findIndex(function (el) { return el.id === id; });
    if (idx < 0) { // current slide dropped: move to next visible
      var i = all.findIndex(function (el) { return el.id === id; });
      idx = list.indexOf(all.slice(i).filter(function (el) { return list.indexOf(el) >= 0; })[0]);
    }
    cur = -1;
    go(Math.max(0, idx), 0, 0);
    toast(len + "-min version (" + list.length + " slides)");
    Deck.emit("cut", cut);
    Deck.emit("len", len);
  }

  // ---------- HUD: notes + timing (rehearsal helper; presenter window comes later) ----------
  var hudEl = document.getElementById("hud"), t0 = null;
  function fmt(sec) { sec = Math.max(0, Math.round(sec)); return Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0"); }
  function hud() {
    if (!document.body.classList.contains("hud")) return;
    var el = list[cur]; if (!el) return;
    var n = el.querySelector(".notes");
    var nx = list[cur + 1];
    var el2 = (t0 ? fmt((Date.now() - t0) / 1000) : "0:00");
    hudEl.innerHTML = '<div class="meta"><span>' + el.id + " · step " + step + "/" + clicksOf(el) + "</span><span>planned " + (el.dataset.at || "–") +
      "</span><span>elapsed " + el2 + "</span><span>" + len + "-MIN VERSION</span><span>next: " + (nx ? nx.id + " " + (nx.dataset.title || "") : "end") +
      '</span></div>' + (warning ? '<div class="warn">⚠\ufe0e ' + warning + '</div>' : "") + '<div class="say">' + (n ? n.innerHTML : "") + "</div>";
  }
  setInterval(function () { if (t0) hud(); }, 1000);

  var toastEl = document.getElementById("toast"), toastT;
  function toast(msg) {
    toastEl.textContent = msg; toastEl.classList.add("show");
    clearTimeout(toastT); toastT = setTimeout(function () { toastEl.classList.remove("show"); }, 1800);
  }

  // presenter-only warnings (status dot + HUD), never shown big on the projected screen
  var statusEl = document.getElementById("status"), warning = "";
  function warn(msg) {
    warning = msg || ""; statusEl.classList.toggle("warn", !!warning); statusEl.title = warning; hud();
  }

  function black(v) {
    document.body.classList.toggle("black", v === undefined ? !document.body.classList.contains("black") : !!v);
    Deck.emit("black", document.body.classList.contains("black"));
  }

  function fullscreen() {
    if (document.fullscreenElement) document.exitFullscreen();
    else (document.documentElement.requestFullscreen || function () {}).call(document.documentElement);
  }

  // in-page prompt (prompt() exits fullscreen; password mode keeps the admin key off the projector)
  function ask(label, opts) {
    return new Promise(function (res) {
      var ov = document.createElement("div"); ov.className = "ask";
      ov.innerHTML = '<form><label></label><input autocomplete="off" spellcheck="false"><small></small></form>';
      ov.querySelector("label").textContent = label;
      ov.querySelector("small").textContent = (opts && opts.hint) || "Enter = OK · empty = cancel";
      var inp = ov.querySelector("input"); if (opts && opts.password) inp.type = "password";
      var done = function (v) { if (!ov.parentNode) return; ov.remove(); res(v); };
      ov.querySelector("form").onsubmit = function (e) { e.preventDefault(); done(inp.value); };
      inp.addEventListener("keydown", function (e) { e.stopPropagation(); if (e.key === "Escape") done(null); });
      ov.addEventListener("click", function (e) { if (e.target === ov) done(null); });
      document.body.appendChild(ov);
      setTimeout(function () { inp.focus(); }, 50); // after the K/G keystroke ends, or its letter lands in the field
    });
  }

  function key(k, e) { // one dispatch for the keyboard and for keys forwarded by the presenter window
    var pd = function () { if (e) e.preventDefault(); };
    if (k === "ArrowRight" || k === "ArrowDown" || k === "PageDown" || k === " " || k === "Enter") { pd(); next(); }
    else if (k === "ArrowLeft" || k === "ArrowUp" || k === "PageUp" || k === "Backspace") { pd(); prev(); }
    else if (k === "Home") go(0, 0, 0);
    else if (k === "End") go(list.length - 1, 0, 0);
    else if (k === "f" || k === "F" || k === "F5") { pd(); fullscreen(); }
    else if (k === "b" || k === "B" || k === "." || k === "w" || k === "W") black();
    else if (k === "s" || k === "S") { if (Deck.openPresenter) Deck.openPresenter(); }
    else if (k === "n" || k === "N") { document.body.classList.toggle("hud"); hud(); }
    else if (k === "c" || k === "C") setLen(LENS[(LENS.indexOf(len) + 1) % LENS.length]);
    else if (k === "t" || k === "T") { t0 = Date.now(); toast("Timer started"); hud(); }
    else if (k === "g" || k === "G") {
      ask("Go to slide (e.g. s10 or s10.2)").then(function (id) {
        id = (id || "").trim().toLowerCase();
        // unknown id (typo): stay here; fromHash would fall back to S0, the title slide
        if (id && all.some(function (el) { return el.id === id.split(".")[0]; })) { location.hash = "#" + id; fromHash(); }
        else if (id) toast("No slide " + id);
      });
    }
    Deck.emit("key", k); // every key: poll.js handles K (admin key), H, A, P
  }
  document.addEventListener("keydown", function (e) {
    if (thumb) return;
    if (e.target.closest && e.target.closest("input,textarea")) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    key(SL5Key(e), e);
  });

  // Mouse: show cursor while moving; click = next (ignore clicks on controls)
  var mt;
  document.addEventListener("mousemove", function () {
    document.body.classList.add("show-cursor"); clearTimeout(mt);
    mt = setTimeout(function () { document.body.classList.remove("show-cursor"); }, 1500);
  });
  stage.addEventListener("click", function (e) { if (!thumb && !e.target.closest("a,button,input")) next(); });
  addEventListener("resize", fit);
  addEventListener("hashchange", function () {
    var el = list[cur];
    if (/key=/.test(location.hash)) { // #key=… typed into the open deck: poll.js saves it; stay on this slide
      var k = SL5UrlKey();
      if (!location.hash && el) history.replaceState(null, "", location.pathname + location.search + "#" + el.id + (step ? "." + step : ""));
      if (k) Deck.emit("urlkey", k);
      if (!location.hash || !el || location.hash.slice(1) === el.id + (step ? "." + step : "")) return;
    }
    if (!el || location.hash.slice(1) !== el.id + (step ? "." + step : "")) fromHash();
  });

  var bus = {};
  window.Deck = {
    on: function (id, h) { hooks[id] = h; },
    onChange: function (f) { listeners.push(f); },
    current: function () { return { el: list[cur], step: step, idx: cur, cut: cut, len: len }; },
    next: next, prev: prev, go: function (id, s) { var i = list.findIndex(function (el) { return el.id === id; }); if (i >= 0) go(i, s || 0, 0); },
    toast: toast, warn: warn, params: params, LS: LS, thumb: thumb, black: black, ask: ask, key: function (k) { key(k, null); },
    setCut: function (v) { if (v !== cut) setLen(v ? 30 : 45); }, setLen: function (v) { if (v !== len && LENS.indexOf(v) >= 0) setLen(v); }, len: function () { return len; },
    slides: function () { return list.slice(); }, all: function () { return all.slice(); },
    isBlack: function () { return document.body.classList.contains("black"); },
    emit: function (ev, x) { (bus[ev] || []).forEach(function (f) { f(x); }); },
    listen: function (ev, f) { (bus[ev] = bus[ev] || []).push(f); },
    start: function () { if (thumb) document.body.classList.add("thumb"); buildList(); fit(); fromHash(); },
  };
})();
