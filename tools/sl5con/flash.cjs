// node tools/sl5con/flash.cjs [deck url]: no bars before the reveal click on any poll slide (sampled every 50 ms)
// Enter each poll slide forward and sample the screen fast: bars must never show before the reveal click.
const { chromium } = require("playwright");
(async () => {
  const url = process.argv[2] || "http://localhost:8080/sl5con/?demo";
  const br = await chromium.launch(); const pg = await (await br.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
  const errs = []; pg.on("pageerror", (e) => errs.push(e.message));
  await pg.goto(url); await pg.waitForTimeout(2000); // load-time fetch of every group done
  const bad = [];
  for (const id of ["s7", "s8", "s9", "s10", "s11", "s14", "s15", "s16"]) {
    await pg.evaluate((id) => { const all = Deck.slides(); const i = all.findIndex((s) => s.id === id); const p = all[i - 1]; Deck.go(p.id, +(p.dataset.clicks || 0)); }, id);
    await pg.waitForTimeout(400);
    await pg.keyboard.press("ArrowRight");
    for (let t = 0; t < 12; t++) {
      const r = await pg.evaluate(() => {
        const el = Deck.current().el, rev = +(el.dataset.reveal || 99);
        const bars = [...el.querySelectorAll("[data-results]")].filter((b) => b.querySelector(".cb, .st-seg") && b.offsetParent && !b.classList.contains("is-hidden"));
        const led = [...document.querySelectorAll("#ledger .slot.is-cur .sl-y")].map((x) => x.textContent);
        return { id: el.id, step: Deck.current().step, rev, bars: bars.length, led };
      });
      if (r.step < r.rev && (r.bars || r.led.length)) bad.push({ ...r, t });
      await pg.waitForTimeout(50);
    }
  }
  console.log(JSON.stringify({ bad: bad.slice(0, 10), nbad: bad.length, errs }));
  await br.close();
})();
