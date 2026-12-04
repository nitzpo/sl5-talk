# SL5 talk deck: "Stealing Superintelligence"

Subtitle: *Protecting from superpowers, and against rogue AI* (final, v7.5, Nov 15; replaces "Ctrl+C, Ctrl+V a Fighter Jet" and all earlier subtitles; the Ctrl+C/V gag stays on S2)

## What this is
- 15–20 min TED-style talk by Nitzan (GitHub `nitzpo`) at **Tel Aviv Frontier AI Security Forum '26**, Sun **Nov 22 2026**, Tel Aviv Museum of Art. ≈300 people: cyber offense/defense veterans, intel alumni, AI researchers, founders. Talk in English. Slot: assume 20 min (Nov 15) → the full ≈18-min version is the default; the 15-min cut stays as a fallback toggle.
- **Content source of truth: the Notion plan page** https://app.notion.com/p/41158933bf32810aaf6dc2cc614e2954 (Notion MCP). `PLAN.md` is its mirror; build from PLAN.md.
- **Rule:** when Nitzan says "plan updated": re-fetch the Notion page, sync `PLAN.md`, then tell him what changed (concise diff by slide) and what code it affects. If code and PLAN.md disagree, ask.
- Deliverables:
  1. HTML slide deck: cinematic images + code animations + embedded live polls + speaker notes.
  2. Poll backend upgrade: existing Cloudflare Worker `vote` + D1 `ted-polls` (see `poll/`).
  3. Phone pages: vote page (follows current poll), links page (end of talk).
  4. Admin page (phone-friendly) + offline backup (local HTML + PDF, no live polls).

## Second talk: SL5Con (Dec 4 2026, SF)
- 30-min live calibration session (20/45 variants). Build notes + decisions: `docs/sl5con/README.md`. Source of truth: Notion "SL5Con talk (Dec 4): plan and question bank" (link in that README); build brief linked there too.
- Deck: `deck/public/sl5con/` (separate variant; Tel Aviv deck must keep working). Same poll worker; runs have a talk; Tel Aviv's live run 3 "PROD1" is locked: never touch it.

## Third talk: "Air gaps are nice. In theory" (Dec 2026)
- 15–20 min, no polls. Deck = Claude Slides artifact (public), source copy in `deck/airgap/project/`, generator `tools/airgap/gen.py`. How to edit/publish, images, decisions: `docs/airgap/README.md`. Source of truth: Notion plan v2 (link there); don't mirror it here (non-public notes).

## User preferences
- Extremely concise in all interactions and commits; sacrifice grammar.
- Plans end with a list of unresolved questions (concise).
- When you find a root cause, state it.
- User is an expert Python dev. Learn from corrections; record learnings in this file.
- ⚠️ Learning (Nov 29, Nitzan: "i don't understand your phrasing… i need more context and simpler words"): when asking Nitzan to decide, give each question its own context in plain words (what it is, why it matters, an example), the options, and my pick. No shorthand ids or jargon without explanation.
- ⚠️ Learning (Nov 29): "84 answered" was all phones over the whole Tel Aviv talk, not one question (max 63). Quote each question's own n.
- ⚠️ Learning (Nov 29, Nitzan: "unclear", "what?", "the texts are not clear"): on-screen text must read cold, for someone seeing the slide once: no internal shorthand (milestone names like "M3", "the bar", "at the pin", "Model" = ambiguous in an AI room → "the simulator", "My number"), no placeholders that look final, no eyebrow labels (all-caps kickers) or "·" / "—" separators (read as AI-made). Before pushing UI, read every visible string as an outsider.
- ⚠️ Learning (Nov 29, round 2: "what is the bar?", "text over text", "what happens when I click? I see nothing", "why attacks and not defences?"): the outsider read covers strings built in JS too (`sl5con.js` labels, `polls.js` `short`), not just the HTML. Every click must change something visible. Presenter instructions (keys, overrides) go in the notes, never on screen. Name a row by what the answer scale rates (a defence scale → defence names).

## Hard constraints
- **Any laptop.** The speaker may not present from his own laptop. Deck = URL in Chrome; keys: →/Space/PageDown next, ←/PageUp back (clickers send these), `F` fullscreen. Non-poll slides must also work offline (backup copy).
- **16:9**, designed at 1920×1080, scales to any resolution. Projectors wash out darks: check contrast.
- **Never fake poll numbers.** If the network fails, each poll slide has a show-of-hands fallback.
- **Facts:** use only claims from PLAN.md (fact sheet has sources). Don't add numbers. The simulator stays vague: no scenario numbers (no $1.7B, SL3.5, "two-thirds", etc.).
- ⚠️ Learning (Nov 14, Nitzan): any text shown as a quote/excerpt must be verified verbatim in its source, be the source's *own* words (not boilerplate it quotes, e.g. NIST text inside the SL5 Standard), and be relevant. Auto-extracted text (S10 flood) needs a relevance pass: drop copyright notices, bibliography, quotes, meta text.
- No real vendor logos; use text labels. (News screenshots showing the outlet's name are fine: they are citations.)
- Words on slides: no hard limit, but slides are visual. The script lives in speaker notes, not on screen.
- ⚠️ Learning (Nov 13, Nitzan): too much text; the v6 diagrams (styled boxes/arrows, a fake "news card") "look too AI". Prefer **real artifacts**: news screenshots, photos, setting images, excerpts from real documents. Avoid generic designed diagrams and text cards when a real image can carry the point. But only where it fits well: not screenshots everywhere (Nitzan, Nov 13). Gags and statement slides stay as they are.

## Decisions (Nov 7) → details in `docs/IMPL_PLAN.md`
- Cloudflare **free tier**; plan for ≈150 phones; phones poll every 5s (tunable).
- Polls stay open while results show (live updates); close when the deck leaves the topic.
- Phone URL: `vote.nitzpo.workers.dev`. Light anti-stuffing only: signed voter ids, **no per-IP cap** (venue Wi-Fi = one IP; Nitzan, Nov 13). Votes store no IP.
- ⚠️ Learning (Nov 13): D1 has a per-DB "resources within 10s" limit. 4 queries/vote (incl. a COUNT scan) overloaded it at 300 simultaneous votes. Keep the vote path at 1 write; test with `tools/loadtest.mjs --burst`.
- LinkedIn: https://www.linkedin.com/in/nitzan-pomerantz/
- Slot length + venue clicker unknown → 15-min cut toggle + phone remote backup.
- Git: `main` = reviewed baseline; work on feature branches → PRs. Repo is **public**: never commit secrets (ADMIN_TOKEN etc.).

## Existing infrastructure
- Cloudflare account id `620b3af8dcc6de07dc551f2122052551` (subdomain `nitzpo`). Worker `vote` → https://vote.nitzpo.workers.dev (compat date 2026-10-01). Code in `poll/worker.js` (copy of what's deployed). D1 `ted-polls`, id `c2271dd0-641c-4e21-a3ea-4724de98905f`, bound as `DB`.
- Schema (current):
  - `polls(id TEXT PK, question TEXT, options TEXT /*JSON array*/, open INT DEFAULT 1, created_at INT)`
  - `votes(poll_id, voter, opt, ts, PK(poll_id, voter))`, one vote per phone (localStorage voter id), changeable
  - `counts(poll_id, opt, n, PK(poll_id, opt))`
- Routes: `GET /<id>` vote page · `GET /` newest open poll · `GET /api/poll/<id>` · `POST /api/vote/<id> {opt, voter}`.
- No `wrangler.toml` existed (it was deployed via the API). One is drafted in `poll/wrangler.toml`; verify it against the account before deploying. The DB holds one leftover `test` poll, which is safe to delete.
- An old prototype deck generator (`build_deck.py`: QR + live bars) lives in the claude.ai project "SL5 etc."; for reference only.

## Environment: Claude Code on the web (cloud)
- Sessions run in a cloud container on this GitHub repo. Nothing local; the user previews via deployed URLs.
- **Deploying to Cloudflare:** prefer the Cloudflare MCP connector if the session has it (the worker was originally deployed via the API). Otherwise use wrangler non-interactively with the `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID` env vars (token scopes: Workers Scripts:Edit, D1:Edit) set in the cloud environment settings. `wrangler login` won't work here.
- Use a separate preview worker or route for work in progress (e.g. `vote-dev`), so the live `vote` worker stays stable.
- **Assets** arrive via commits to `assets/` (the user uploads through the GitHub web UI) or as chat attachments; commit attachments into `assets/`.
- Visual checks: Playwright + Chromium screenshots at 1920×1080. Send the user the deployed preview URL after each milestone.
- The claude.ai project "SL5 etc." holds the same CLAUDE.md/PLAN.md under `claude/sl5-talk-handoff/` (if this session is attached to it).

## Required poll upgrades (from PLAN.md, "Poll mechanics")
- **One QR for the whole talk.** Phones open `/` and follow a server-side **current poll pointer** set by the deck when it enters a vote slide. Group B1→B2→C chains on the phone. At the end, phones land on the links page.
- **Admin token** (`wrangler secret put ADMIN_TOKEN`): set current, open/close, reset all/one, export CSV. Phone-friendly admin page.
- **Rehearsal vs live separation**, so test votes can never leak into the talk.
- Pre-talk checklist: reset → confirm 0 votes everywhere → open warm-up → show S0.
- ⚠️ **Request volume:** Workers Free = 100k requests/day. 300 phones polling every 1.5s ≈ 200 req/s ≈ 240k requests in 20 min, which **exceeds the free tier**. Choose one: Workers Paid ($5/mo; simplest), slower polling only while the page is visible, or Durable Object WebSockets. Decide with the user.

## Related sources
- SL5 simulator repo `nitzpo/sl5` (public): `app/public/data/blocks-*.json` (the 47 block names for S10 tiles; 6 categories: network 7, machine 9, physical 7, personnel 9, supply-chain 7, ai-specific 8); `research/sl5_standard.txt` + `research/rand_full.txt` (clause snippets for the S10 "flood").
- Simulator GIF: the user will provide the original file (fallback: the Medium post copy, or record https://nitzpo.github.io/sl5/ with Playwright).
- Links page targets: https://nitzpo.github.io/sl5/intro/ · https://github.com/nitzpo/sl5 · RAND report https://www.rand.org/pubs/research_reports/RRA2849-1.html · SL5 Standard https://sl5.org · LinkedIn https://www.linkedin.com/in/nitzan-pomerantz/.
- Notion (if a Notion MCP is connected): talk page https://app.notion.com/p/40b58933bf32804392acf9d8821a17c8 · plan https://app.notion.com/p/41158933bf32810aaf6dc2cc614e2954 · titles https://app.notion.com/p/41158933bf328102b582e1bd066fec2b

## Assets (`assets/`)
The user generates the photoreal images in Gemini (Nano Banana Pro); prompts are in PLAN.md. Expected files: `01-datacenter.jpg` ✅ · `02-microsd.jpg` ✅ · `03-bright-servers.jpg` (1:1) ✅ · `04-dark-rack.jpg` (1:1) ✅ · `05-fortress.png` · `06-construction.png` · `07-vault.png` · `08-jet.png`. Optional Veo loops: `01/03/04/07-*.mp4` (muted, looped).
- `08-jet.screenshot.png` is a 1518×786 screenshot placeholder with black bars and a near-black (not pure black) background. Feather its edges into the slide; don't use a screen blend (the jet body is dark).
- Use placeholders until the real files arrive; images are not blocking.

## Dev commands
- Poll worker local: `cd poll && printf 'ADMIN_TOKEN=devtoken123\n' > .dev.vars && npx wrangler d1 migrations apply DB --local --env dev && npx wrangler dev --env dev --port 8787`
- Poll API tests (local/dev only; they create a run, then restore the active run/current/open polls): `npm run test:poll` (BASE, ADMIN_TOKEN env). vote-dev demo data = run 10 "morph-demo".
- Deck local: `python3 -m http.server 8080 -d deck/public` → `http://localhost:8080/?api=http://localhost:8787`
- SL5Con deck local: same server → `http://localhost:8080/sl5con/?api=http://localhost:8787#key=devtoken123` (own engine/poll/ledger JS in `deck/public/sl5con/js/`; shared: `../css/deck.css`, `../js/config.js`, fonts, qrcode). Keys as the Tel Aviv deck, but `C` cycles 45 → 30 → 20 min (`data-len`; 45 = default since Nov 30). Poll slide: `data-poll-current` + `data-reveal="N"` (click N closes the poll → bars appear; results are hidden server-side while open).
- SL5Con demo mode (made-up votes, no poll server, no key): add `?demo` (or `#demo` on an open tab) to any preview/localhost deck URL, e.g. `<preview>/sl5con/?demo`. Fake server in `sl5con/js/demo.js` (answers `/api/results` + `/api/admin/*`; votes already in; seeded per question; revotes narrower). Badge "Demo: made-up votes". Refused on the production `sl5-deck.*` host.
- SL5Con finale engine: `tools/sl5con/build_v2engine.sh <nitzpo/sl5 checkout at the commit to pin>` → `deck/public/sl5con/js/v2engine.gen.js` (`window.SL5V2`, data inlined, ~380 KB; checks DEFAULT_SLIDERS against the app's store). Finale logic (answers → engine values, per the Notion build brief §4) in `sl5con/js/finale.js`; `SL5Finale.inputs("p50"|"worried"|"confident")` in the console shows the engine values.
- SL5Con checks (deck on :8080, demo votes; run before every push that touches the SL5Con deck): `node tools/sl5con/layout.cjs` (every slide × click × revote pick: nothing under the bottom strip or the vote QR, nothing off screen, no text over text, strip titles clear of their numbers) and `node tools/sl5con/flash.cjs` (no bars before the reveal). Then still look at a screenshot of every changed slide at every click.
- Screenshots + contact sheet: `node tools/shoot.mjs --url <deck url> --out <dir> [--only s7,s10] [--projector] [--cut]`
- S10 data (47 real block names + clause snippets): `git clone --depth 1 https://github.com/nitzpo/sl5 /tmp/sl5 && python3 -I tools/build_data.py /tmp/sl5` → `deck/public/js/s10.gen.js` (a script, not JSON: offline copy runs from file://).
- Offline backup (single HTML, no polls, show-of-hands): `python3 -I tools/build_offline.py` → `deck/public/offline.html` (committed; download from `<deck host>/offline.html`). Rerun after any deck change; `--check` = stale test.
- Load test (dev only; refuses live; uses a fresh rehearsal run, then restores): `NODE_USE_ENV_PROXY=1 BASE=https://vote-dev.nitzpo.workers.dev ADMIN_TOKEN=… node tools/loadtest.mjs --phones 150 --phase 30`. Nov 8: 150 phones, 4.1k req, 0 errors, vote p95 242ms, all votes counted once. ≈5k req per run: free tier = 100k/day per account, so no load tests on talk day.
- Real-time check: `node tools/walk.mjs --from s5 [--to s9] --out <dir>` → video + frame sheets.
- Real-input e2e (local worker + local deck only): `node tools/e2e.mjs` → every deck shortcut by key press, forward poll flow with a phone voting (taps), presenter local (S) + phone, admin page buttons, offline copy. Run before every merge that touches deck/poll JS.
- Speaker notes (v8, Nov 21) = HTML bullets in each slide's `<aside class="notes">` (`ul/li/b`, `<p class="nh">` time line, ▶ = `<i class="clk">`), verbatim from the Notion subpage "Speaker notes (bullets)". Sync: save the page's `<content>` markdown to a file (verify it), then `python3 -I tools/notes_from_bullets.py <file> deck/public/index.html` (also sets `data-at` from the per-slide targets; asserts ▶ count = clicks). N HUD + presenter render the HTML.
- Script page artifact ("Stealing Superintelligence Script", https://claude.ai/artifact/KNRESnbzzL1hR6cKT6VTo8): `node tools/script_page/thumbs.cjs <dir>/thumbs` (deck on :8080) → `python3 -I tools/script_page/build.py deck/public/index.html <dir>/script.html <commit> <bullets.md>` → publish `<dir>/script.html` with the thumbs as files.
- Poll content lives in `poll/src/polls.js`; after editing run `node tools/gen_deck_polls.mjs` (deck copy).
- Admin page: `<poll host>/admin` (dev: https://vote-dev.nitzpo.workers.dev/admin). Reset = per-poll Reset, "Reset all votes in run", or "New rehearsal run" (clean slate, history kept). Talk day: "New LIVE run".
- Deck keys: →/Space/PgDn next · ←/PgUp back · F fullscreen · B/. black · N notes HUD · T start timer · C 15-min cut · H show-of-hands · K admin key · A open admin page · P re-push poll state · G go to slide.
- Presenter view `presenter.html` (one page, layout by screen size): `S` in the deck opens it on the laptop (BroadcastChannel sync, no network). Phone: open `<deck host>/presenter.html`, enter admin token → syncs via poll server (`/api/admin/deck` + `/api/admin/remote`; deck needs its admin key). Tap slide id = jump list. Timer auto-starts when leaving S0.
- Deploy = Workers Builds (git push):
  - `vote` ← `main` only (live; runs D1 migrations on `ted-polls`). Merging to `main` = going live.
  - `vote-dev` ← every branch (+ `main`), `--env dev`, D1 `ted-polls-dev`. Admin token: ask Nitzan / set via API.
  - `sl5-deck` ← `main` = production; other branches = Worker Previews (`<branch>-sl5-deck.nitzpo.workers.dev`, uses `vote-dev`).
- ⚠️ Learning: CSS class collision blacked out the deck (`body.cursor` state flag vs S1b's `.cursor` SVG with `opacity:0`). Body/state classes use `show-*`/`is-*`; slide-local classes get a slide-specific name.
  - ⚠️ Learning (Nov 15): K (admin key) never worked: engine's keydown `else return;` skipped `Deck.emit("key")` for keys it didn't handle itself, so poll.js never saw K/H/A/P. Tests used `#key=` in the URL, so nobody pressed K. Test every deck shortcut with real keypresses.
  - ⚠️ Learning (Nov 15, review): fixing K made H reachable, and H blacked out the deck: `body.hands` matched `.hands{display:none}` (same collision as `body.cursor`). Tests asserted the class, not what's on screen. Assert visibility (body/slide on screen), not class toggles. Also: a prompt opened on keydown receives that key's letter (focus it after the keystroke).
  - ⚠️ Learning (Nov 21, Nitzan: "something is strange about the speaker notes"): the presenter's poll box (`HINTS` in presenter.js) had its own hard-coded copy of the branch lines (drink/bridge, "Let's see if they agree") from an old script; it contradicted the v8 notes. Words to say live only in the notes; the poll box shows data + which branch applies, named with the notes' labels. When notes change, grep JS for spoken text. Also: the deck fonts are subsets (no ▶ →); Apple falls back to the emoji font for ▶/◀/⚠ (grey button, no colour) → append U+FE0E.
  - ⚠️ Learning (Nov 20, Nitzan): `#key=` typed into an already-open deck tab did nothing (hash edit = no reload; key read only at load) → phones stayed on "keep this page open". URL inputs must also be read on `hashchange`; test the address-bar path (same-document hash change), not just a fresh load. Also: don't promise a toast/behavior you haven't seen.
  - ⚠️ Learning (Nov 19, review): `.fwd` = the slide was *entered* forward. A click animation keyed on it never plays after a jump/reload + click. Key in-slide click animations on the step hook's `dir` (class set when `s === N && dir === 1`), and give every other way into that step the final state.
  - ⚠️ Learning (Nov 30, Nitzan: "it shows bars of results, then disappears and starts counting"): SL5Con's load-time fetch of every group (all closed) left bars in the store; entering a poll slide rendered them before the open took effect. When the deck changes server state, update local state synchronously before the first render; check by sampling the screen every 50 ms right after entry, not one screenshot seconds later.
  - ⚠️ Learning (Nov 30, Nitzan: "weird animation going from number of voters to results"): a property transitioned on a class that JS adds later (outline-color on `.is-model`) starts from its default (currentColor = white) → a flash. Give the base state the same property with the start value. Also (Nov 30): the SL5Con admin page made every new run an SL5Con run (`newTalk="sl5con"`), so `tools/e2e.mjs` (Tel Aviv) failed 3 checks; I hadn't run it after M1. Run e2e after any poll/admin change, Tel Aviv included.
  - ⚠️ Learning (Dec 4, Nitzan: "Not just the ordering should have changed… build it around the stories"): when given an outline to build the talk around, change what's on screen so the structure is visible (each section's opener and closing line), not just the slide order. Check: could someone flipping thumbnails name the sections?
- ⚠️ Learning (Nov 30, Nitzan: "why does it show my number before the vote?"): anything on screen during a vote (the bottom strip too) must not show my answer: it anchors the room.
  - ⚠️ Learning (Nov 30, Nitzan: "this is bad; do you even look at what you generate?"): S12's before/after ran into the bottom strip when the revote picked a two-question topic; I had only ever looked at the one-question pick. Every dynamic variant (revote pick, number of rows, wrapped labels, demo vs real data) is a layout to check: run `tools/sl5con/layout.cjs`, then look at each changed slide at each click.
  - ⚠️ Learning: Workers Builds overrides the Worker name with the connected Worker, so `wrangler deploy --env dev` in `vote`'s branch trigger deployed to **live `vote`**. Never deploy another worker from a build trigger; each worker gets its own build config.

## Workflow
1. **First task:** read this file + PLAN.md, then propose an implementation plan: stack (plain HTML/JS vs a framework), file layout, milestones, poll API/schema changes, request-volume choice, speaker-notes approach (presenter window via a second screen, and/or a phone notes+clicker page, since a second screen isn't guaranteed). End with unresolved questions. **No code until approved.**
2. Suggested milestones: M1 poll backend + phone/admin pages + deck skeleton with all poll slides (test early with real phones) → M2 Parts 0–2 → M3 Parts 3–6 → M4 polish, speaker notes, 15-min cut toggle, offline backup → M5 dress-rehearsal checklist.
3. After each slide, verify with Playwright screenshots at 1920×1080 (plus one low-contrast "projector" check: `tools/shoot.mjs --projector`).
   - ⚠️ Learning: static screenshots miss motion/interaction bugs (black page on mouse move, S6 entry flash, crash when first live slide ≠ S0). Before reporting UI work, run `tools/walk.mjs` (real-time video: forward clicks, mouse moves, back nav), review its frame sheets, and send Nitzan the mp4. Also test a reload mid-deck.
4. Commit small; concise messages.
