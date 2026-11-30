// node tools/sl5con/layout.cjs [deck url, default http://localhost:8080/sl5con/?demo]  (deck served on :8080; demo votes)
// Every slide × every click (+ S12 with each revote pick): visible content must not overlap the bottom strip or the
// vote QR, and must stay on the 1920×1080 screen. Demo votes. Prints offenders; exit code = their count.
const { chromium } = require("playwright");
(async () => {
  const url = process.argv[2] || "http://localhost:8080/sl5con/?demo";
  const br = await chromium.launch(); const pg = await (await br.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
  const errs = []; pg.on("pageerror", (e) => errs.push(e.message));
  await pg.goto(url); await pg.waitForTimeout(1500);
  const slides = await pg.evaluate(() => Deck.slides().map((s) => ({ id: s.id, clicks: +(s.dataset["clicks-" + Deck.len()] || s.dataset.clicks || 0) })));
  const check = () => pg.evaluate(() => {
    const vis = (e) => { for (let x = e; x && x !== document.body; x = x.parentElement) { const cs = getComputedStyle(x); if (cs.display === "none" || cs.visibility === "hidden" || +cs.opacity < 0.05) return false; } return true; };
    const slide = Deck.current().el, out = [];
    const led = document.getElementById("ledger"), ledOn = led.classList.contains("is-on") && vis(led);
    const ledTop = ledOn ? Math.min(...[...led.children].map((c) => c.getBoundingClientRect().top)) : 1e9;
    const qr = document.getElementById("voteqr"), qrOn = vis(qr) ? qr.getBoundingClientRect() : null;
    const els = [...slide.querySelectorAll("*")].filter((e) => {
      if (e.closest(".notes") || e.closest(".wall")) return false;
      const t = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      return t || e.matches(".cb-track,.st-bar,svg,.qrbox,.redact") || (e.tagName === "IMG");
    });
    for (const e of els) {
      if (!vis(e)) continue;
      const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
      if (e.tagName === "IMG" && r.width * r.height > 0.4 * 1920 * 1080) continue; // full-bleed backgrounds
      const name = (e.className && e.className.baseVal === undefined ? "." + String(e.className).split(" ")[0] : e.tagName) + " «" + (e.textContent || "").trim().slice(0, 40) + "»";
      if (r.right > 1922 || r.bottom > 1082 || r.left < -2 || r.top < -2) out.push("OFF-SCREEN " + name + " " + [r.left, r.top, r.right, r.bottom].map(Math.round));
      if (ledOn && !e.closest("#ledger") && r.bottom > ledTop + 2 && r.top < 1080) out.push("UNDER STRIP " + name + " bottom " + Math.round(r.bottom) + " > " + Math.round(ledTop));
      if (qrOn && r.right > qrOn.left && r.left < qrOn.right && r.bottom > qrOn.top && r.top < qrOn.bottom) out.push("UNDER QR " + name);
    }
    // text over text: two visible text boxes (not nested) sharing > 25% of the smaller one
    // the ink of the text (a Range over its text nodes), not the element's box: a block <p> spans the row
    const ink = (e) => { const rg = document.createRange(); let r = null; for (const n of e.childNodes) if (n.nodeType === 3 && n.textContent.trim()) { rg.selectNodeContents(n); const q = rg.getBoundingClientRect(); r = r ? { left: Math.min(r.left, q.left), top: Math.min(r.top, q.top), right: Math.max(r.right, q.right), bottom: Math.max(r.bottom, q.bottom) } : { left: q.left, top: q.top, right: q.right, bottom: q.bottom }; } if (r) { r.width = r.right - r.left; r.height = r.bottom - r.top; } return r; };
    // a text under an opaque panel that sits above it (stacked windows, S6) is hidden, not overlapping: skip pairs where
    // one is inside an element with a solid background that the other isn't in
    const tx = els.filter((e) => vis(e) && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())).map((e) => [e, ink(e)]).filter(([, r]) => r && r.width > 2 && r.height > 2);
    for (let i = 0; i < tx.length; i++) for (let j = i + 1; j < tx.length; j++) {
      const [a, ra] = tx[i], [b, rb] = tx[j];
      if (a.contains(b) || b.contains(a)) continue;
      if (!!a.closest(".c6-cc") !== !!b.closest(".c6-cc")) continue; // S6: the review window pops over the two artifacts (opaque, on purpose)
      const w = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left), h = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
      if (w <= 0 || h <= 0) continue;
      if (w * h > 0.25 * Math.min(ra.width * ra.height, rb.width * rb.height)) out.push("TEXT OVER TEXT «" + a.textContent.trim().slice(0, 30) + "» × «" + b.textContent.trim().slice(0, 30) + "»");
    }
    if (ledOn) for (const sl of led.querySelectorAll(".slot")) {
      const t = sl.querySelector(".sl-t").getBoundingClientRect(), m = sl.children[1].getBoundingClientRect();
      if (t.bottom > m.top + 1) out.push("STRIP TITLE OVER NUMBER «" + sl.querySelector(".sl-t").textContent + "»");
    }
    return out;
  });
  const bad = [];
  async function at(id, step, tag) {
    await pg.evaluate(([id, step]) => Deck.go(id, step), [id, step]); await pg.waitForTimeout(id === "s18" ? 900 : 450);
    for (const o of await check()) bad.push(`${tag || id}.${step} ${o}`);
  }
  for (const s of slides) for (let k = 0; k <= s.clicks; k++) await at(s.id, k);
  for (const key of ["1", "2", "3"]) { // S12 with each revote pick
    await pg.evaluate(() => Deck.go("s12", 0)); await pg.waitForTimeout(400); await pg.keyboard.press(key); await pg.waitForTimeout(300);
    for (let k = 0; k <= 2; k++) await at("s12", k, "s12[" + key + "]");
  }
  const uniq = [...new Set(bad)];
  console.log(uniq.join("\n") || "no layout problems"); console.log("errors:", JSON.stringify(errs));
  await br.close(); process.exit(uniq.length ? 1 : 0);
})();
