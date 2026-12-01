// API tests for the poll worker. Mutates state: run against local (`npm run poll:dev`) or vote-dev only.
//   BASE=http://localhost:8787 ADMIN_TOKEN=devtoken123 npm run test:poll
import test from "node:test";
import assert from "node:assert/strict";

const BASE = process.env.BASE || "http://localhost:8787";
const TOKEN = process.env.ADMIN_TOKEN || "devtoken123";
if (/\/\/vote\.nitzpo/.test(BASE)) throw new Error("refusing to run tests against the live worker");

const get = (p, h = {}) => fetch(BASE + p, { headers: h, redirect: "manual" });
const post = (p, body, h = {}) =>
  fetch(BASE + p, { method: "POST", headers: { "content-type": "application/json", ...h }, body: JSON.stringify(body ?? {}) });
const auth = { authorization: `Bearer ${TOKEN}` };
const admin = async (p, body) => (await post(`/api/admin/${p}`, body, auth)).json();
const vidOf = async () => (await (await post("/api/hello")).json()).vid;
const vote = (id, opt, vid) => post(`/api/vote/${id}`, { opt, vid });
const results = async (g) => (await get(`/api/results?grp=${g}`)).json();
const state = async () => (await get("/api/state")).json();
const settle = () => new Promise((r) => setTimeout(r, 1100)); // per-isolate caches are 1s

test("poll worker v2", async (t) => {
  // leave the server as we found it (a dev deck preview may be showing that run)
  const before = (await (await get("/api/admin/status", auth)).json()).state;
  t.after(async () => {
    await admin("activate", { run: before.run });
    await admin("current", { current: before.current });
    const extra = (await (await get("/api/admin/status", auth)).json()).state.open.filter((id) => !before.open.includes(id));
    if (extra.length) await admin("open", { ids: extra, open: false });
    if (before.open.length) await admin("open", { ids: before.open, open: true });
  });
  await admin("run", { kind: "rehearsal", label: "test" });
  await settle();

  await t.test("idle state after new run", async () => {
    const s = await state();
    assert.equal(s.mode, "idle");
    assert.ok(s.run > 0 && s.poll_ms >= 1000);
  });

  await t.test("admin requires token", async () => {
    assert.equal((await get("/api/admin/status")).status, 401);
    assert.equal((await post("/api/admin/current", { current: "warm" }, { authorization: "Bearer nope" })).status, 401);
  });

  const vid = await vidOf();
  await t.test("closed poll rejects votes", async () => {
    assert.equal((await vote("warm", 0, vid)).status, 409);
  });

  await t.test("current=warm opens it; vote + change vote", async () => {
    const r = await admin("current", { current: "warm" });
    assert.deepEqual(r.open, ["warm"]);
    await settle();
    const s = await state();
    assert.equal(s.mode, "poll");
    assert.equal(s.grp, "warm");
    assert.equal(s.polls[0].open, true);
    assert.equal((await vote("warm", 1, vid)).status, 200);
    assert.equal((await vote("warm", 2, vid)).status, 200);
    await settle();
    const res = await results("warm");
    assert.deepEqual(res.polls.warm.counts, [0, 0, 1, 0, 0]);
    assert.equal(res.voters, 1);
  });

  await t.test("input validation", async () => {
    assert.equal((await vote("warm", 9, vid)).status, 400);
    assert.equal((await vote("warm", 0, "AAAAAAAAAAAAAAAA.AAAAAAAAAAAAAAAA")).status, 401);
    assert.equal((await vote("nope", 0, vid)).status, 404);
    assert.equal((await get("/api/results?grp=zzz")).status, 400);
  });

  await t.test("BC group chain: all three open; closing warm blocks it", async () => {
    const r = await admin("current", { current: "BC" });
    assert.deepEqual(r.open, ["warm", "B1", "B2", "C"]);
    await admin("open", { ids: ["warm"], open: false });
    await settle();
    const s = await state();
    assert.deepEqual(s.polls.map((p) => p.id), ["B1", "B2", "C"]);
    assert.equal((await vote("warm", 0, vid)).status, 409);
    for (const id of ["B1", "B2", "C"]) assert.equal((await vote(id, 0, vid)).status, 200);
    await settle();
    const res = await results("BC");
    assert.equal(res.polls.B1.total, 1);
    assert.equal(res.voters, 1);
  });

  await t.test("reset poll bumps epoch and zeroes counts", async () => {
    const before = await state();
    await admin("reset", { poll: "B1" });
    await settle();
    const after = await state();
    assert.equal(after.epoch, before.epoch + 1);
    assert.equal((await results("BC")).polls.B1.total, 0);
  });

  await t.test("export csv", async () => {
    const r = await get("/api/admin/export.csv", auth);
    assert.equal(r.status, 200);
    const lines = (await r.text()).trim().split("\n");
    assert.equal(lines[0], "run,poll,opt,option,voter,ts");
    assert.ok(lines.length >= 3);
  });

  await t.test("new run isolates votes", async () => {
    const r = await admin("run", { kind: "rehearsal", label: "test-2" });
    await settle();
    const res = await results("warm,BC");
    assert.equal(res.run, r.run);
    assert.equal(res.voters, 0);
    assert.equal((await state()).mode, "idle");
  });

  await t.test("deck state + phone remote commands", async () => {
    assert.equal((await post("/api/admin/deck", { id: "s6", step: 2 })).status, 401);
    await admin("deck", { id: "s6", step: 2, cut: true });
    const d = await (await get("/api/admin/deck", auth)).json();
    assert.equal(d.deck.id, "s6");
    assert.equal(d.deck.step, 2);
    const s0 = d.seq;
    await admin("remote", { cmd: "next" });
    await admin("remote", { cmd: "go", arg: "s9" });
    assert.equal((await post("/api/admin/remote", { cmd: "rm -rf" }, auth)).status, 400);
    const r = await (await get(`/api/admin/remote?since=${s0}`, auth)).json();
    assert.deepEqual(r.cmds.map((c) => c.cmd), ["next", "go"]);
    assert.equal(r.cmds[1].arg, "s9");
    const none = await (await get(`/api/admin/remote?since=${r.seq}`, auth)).json();
    assert.equal(none.cmds.length, 0);
  });

  await t.test("pages", async () => {
    const home = await get("/");
    assert.equal(home.status, 200);
    assert.match(await home.text(), /window\.__S=/);
    assert.equal((await get("/links")).status, 200);
    assert.equal((await get("/admin")).status, 200);
    assert.equal((await get("/whatever")).status, 302);
  });
});

// ---------------------------------------------------------------- SL5Con (Nov 29): talks, forms, skip, hidden results, lock, splits
const votes = (v, vid) => post("/api/votes", { votes: v, vid });

test("poll worker: SL5Con features", async (t) => {
  const before = (await (await get("/api/admin/status", auth)).json()).state;
  t.after(async () => {
    await admin("activate", { run: before.run });
    await admin("current", { current: before.current });
    const now = (await (await get("/api/admin/status", auth)).json()).state;
    const extra = now.open.filter((id) => !before.open.includes(id));
    if (extra.length) await admin("open", { ids: extra, open: false });
    if (before.open.length) await admin("open", { ids: before.open, open: true });
  });
  const tlv = await admin("run", { kind: "rehearsal", label: "test-tlv" });
  const r = await admin("run", { kind: "rehearsal", label: "test-sl5con", talk: "sl5con" });
  assert.equal(r.talk, "sl5con");
  assert.equal((await post("/api/admin/run", { talk: "nope" }, auth)).status, 400);
  await settle();
  const vid = await vidOf();

  await t.test("talk guard: another talk's groups and polls are refused", async () => {
    assert.equal((await post("/api/admin/current", { current: "warm" }, auth)).status, 409);
    assert.equal((await post("/api/admin/current", { current: "links" }, auth)).status, 409);
    assert.equal((await post("/api/admin/open", { ids: ["warm"], open: true }, auth)).status, 409);
    assert.equal((await post("/api/admin/open", { ids: ["warm"], open: false }, auth)).status, 200); // closing is harmless
    const st = await (await get("/api/admin/status", auth)).json();
    assert.equal(st.state.talk, "sl5con");
    assert.ok(st.polls.every((p) => p.id.startsWith("c-")));
    assert.ok(Object.keys(st.groups).every((g) => g.startsWith("c-")));
  });

  await t.test("hidden results + skip + vote count in state", async () => {
    await admin("current", { current: "c-W" });
    await settle();
    let s = await state();
    assert.equal(s.talk, "sl5con");
    assert.equal(s.polls[0].skip, true);
    assert.equal(s.polls[0].hide, true);
    assert.equal((await vote("c-W", -1, vid)).status, 200);
    const v2 = await vidOf();
    assert.equal((await vote("c-W", 2, v2)).status, 200);
    assert.equal((await vote("c-W", -2, v2)).status, 400);
    await settle();
    s = await state();
    assert.equal(s.n, 2); // phones that answered (a skip counts as an answer here)
    let res = await results("c-W");
    assert.equal(res.polls["c-W"].counts, null);
    assert.equal(res.polls["c-W"].hidden, true);
    assert.equal(res.polls["c-W"].total, 1);
    assert.equal(res.polls["c-W"].skip, 1);
    await admin("open", { ids: ["c-W"], open: false });
    await settle();
    res = await results("c-W");
    assert.deepEqual(res.polls["c-W"].counts, [0, 0, 1, 0, 0]);
    assert.equal(res.polls["c-W"].hidden, undefined);
  });

  await t.test("tlv poll has no skip", async () => {
    await admin("activate", { run: tlv.run });
    await admin("current", { current: "warm" });
    await settle();
    assert.equal((await vote("warm", -1, vid)).status, 400);
    assert.equal((await vote("warm", 0, vid)).status, 200);
    await settle();
    const res = await results("warm");
    assert.deepEqual(res.polls.warm.counts, [1, 0, 0, 0, 0]); // Tel Aviv shape unchanged: counts while open, no skip
    assert.equal(res.polls.warm.skip, undefined);
    const a = await admin("activate", { run: r.run }); // other talk: phones go idle, all closed
    assert.equal(a.talk, "sl5con");
    await settle();
    assert.equal((await state()).mode, "idle");
    assert.equal((await vote("warm", 1, vid)).status, 409);
  });

  await t.test("form screen: all rows, one submit, atomic", async () => {
    await admin("current", { current: "c-ACT" });
    await settle();
    const s = await state();
    assert.equal(s.form, true);
    assert.match(s.stem, /A lab says go/);
    assert.equal(s.polls.length, 6); // 5 ACT rows + c-CAP (slider)
    const ids = s.polls.map((p) => p.id);
    const all = Object.fromEntries(ids.map((id, i) => [id, i === 4 ? -1 : i % 4]));
    assert.equal((await votes(all, vid)).status, 200);
    assert.equal((await votes({ [ids[0]]: 3 }, vid)).status, 200); // change one row
    assert.equal((await votes({ [ids[0]]: 9 }, vid)).status, 400);
    assert.equal((await votes({ nope: 0 }, vid)).status, 404);
    assert.equal((await votes({}, vid)).status, 400);
    assert.equal((await votes({ [ids[1]]: 0, "c-Q12": 1 }, vid)).status, 409); // c-Q12 closed: nothing written
    assert.equal((await votes({ [ids[1]]: 0 }, "AAAAAAAAAAAAAAAA.AAAAAAAAAAAAAAAA")).status, 401);
    await admin("open", { ids, open: false });
    await settle();
    const res = await results("c-ACT");
    assert.deepEqual(res.polls[ids[0]].counts, [0, 0, 0, 1]);
    assert.deepEqual(res.polls[ids[1]].counts, [0, 1, 0, 0]); // not overwritten by the refused request
    assert.equal(res.polls[ids[4]].skip, 1);
    assert.equal(res.polls[ids[4]].total, 0);
    assert.equal(res.voters, 1);
  });

  await t.test("revote polls repeat the question", async () => {
    await admin("current", { current: "c-R16" });
    await settle();
    const s = await state();
    assert.deepEqual(s.polls.map((p) => p.of), ["c-Q16a", "c-Q16b"]);
    assert.equal(s.form, true);
  });

  await t.test("splits suppress cells under 8", async () => {
    await admin("open", { ids: ["c-W"], open: true });
    await admin("current", { current: "c-Q12" });
    await settle();
    for (let i = 0; i < 9; i++) {
      const v = await vidOf();
      assert.equal((await vote("c-W", 0, v)).status, 200);
      assert.equal((await vote("c-Q12", i % 2 ? 2 : -1, v)).status, 200); // 4 valid + 5 skips in W=0
      if (i < 8) {
        const v3 = await vidOf();
        await vote("c-W", 1, v3);
        await vote("c-Q12", 1, v3); // 8 valid in W=1
      }
    }
    const sp = await (await get("/api/admin/split?ids=c-Q12&by=c-W", auth)).json();
    assert.equal(sp.min, 8);
    assert.equal(sp.polls["c-Q12"][0].suppressed, true); // 4 valid answers: under 8
    assert.equal(sp.polls["c-Q12"][0].counts, undefined);
    assert.deepEqual(sp.polls["c-Q12"][1].counts, [0, 8, 0, 0, 0]);
    assert.equal(sp.polls["c-Q12"][1].n, 8);
    assert.equal((await get("/api/admin/split?ids=c-Q12")).status, 401);
    assert.equal((await get("/api/admin/split?ids=zz", auth)).status, 400);
  });

  await t.test("locked run: no votes, no resets", async () => {
    assert.equal((await admin("lock", { run: r.run, locked: true })).locked, true);
    await settle();
    const lv = await vote("c-Q12", 1, vid);
    assert.equal(lv.status, 409);
    assert.equal((await lv.json()).error, "locked");
    assert.equal((await post("/api/admin/reset", {}, auth)).status, 403);
    await admin("lock", { run: r.run, locked: false });
    await settle();
    assert.equal((await vote("c-Q12", 1, vid)).status, 200);
  });

  await t.test("links per talk + csv skip label", async () => {
    await admin("current", { current: "c-links" });
    await settle();
    const s = await state();
    assert.equal(s.mode, "links");
    assert.equal(s.talk, "sl5con");
    const lp = await (await get("/links?t=sl5con")).text();
    assert.match(lp, /v2\/intro/);
    const csv = await (await get("/api/admin/export.csv", auth)).text();
    assert.match(csv, /"Skip \/ not my area"/);
  });
});
