# SL5Con deck (Dec 4 2026, SF): build notes

- Source of truth: Notion "SL5Con talk (Dec 4): plan and question bank" https://app.notion.com/p/42658933bf328108b6aadec815128f28
- Build brief: https://app.notion.com/p/42658933bf32819cb770da355d6a84c8
- Engine: v2 in `nitzpo/sl5`, branch `ccr-b3d0e506-skjj99` (D30 = overrides + `storySlOutcome`; D31 = SRV-01 engineering). Pin date open (Nov 29, Nitzan: "no pin for now, we have more work here"); batch OK'd, distillation stays
  inside the SL, countered by a new research control. v2 is getting a UI pass (map first, views "Map"/"By stage", 3-part
  rail + "More", bottom Timeline/Parameters tabs). S3's screenshots + spotlight coordinates must be re-shot after it merges.
- Scripts: `nitzpo/sl5` PR #30, `research/sl5con/` (medians prototype, sensitivity runs).

## Poll backend (M1, Nov 29)
- Same `vote` worker. Runs have a `talk` (`tlv` | `sl5con`); current/open/votes take only the active run's talk, so the
  Tel Aviv deck can't move SL5Con phones. Tel Aviv's live runs are `locked` (no votes, no resets; migration 0003).
- SL5Con polls (`c-*`, `poll/src/polls.js`): skip (opt −1, not in bars/medians), results hidden while open (phones +
  screen get the count only), `bins` per option for medians, form screens (several rows, one Submit, one INSERT),
  revotes `<id>.r` (groups `c-R12`, `c-R16`, `c-R10`, 45 min `c-R8`).
- Splits by W: `GET /api/admin/split?ids=…&by=c-W`, cells under 8 valid answers suppressed server-side.

## Decisions (Nitzan, Nov 29)
1. Finale range: low end = each question's more worried quartile (worse for the lab), high end = its more confident
   quartile. Not "every input at p25". ("We want a little drama.")
2. Open-ended bins: Q16 "6+" = 7 (5.5–8.5) · Q12 "4 or more" = 4 (τ 0.4 max) · ACT "2+ years" = 36 months (24–48) ·
   Q9 "2032 or later" = label only.
3. Q9 compares with Crash Program started in 2026 ("decides today"). Show how close (SL value, peak), not just never /
   not never. Crash Program = "best case" line, never the headline (not realistic).
4. Finale stories: a non-proactive story + Proactive + Crash (best case). Never Crash alone.
5. Serving: public API is a decision in the model, not part of SL5's definition. Vetted customers depends on scale:
   few customers with a small data center each ≈ internal only; many ≈ public API but limited, better against abuse,
   distillation and insiders. Wait for the Notion update + v2's serving modes before building Q8.
6. QG "solved today" = the host control's shortest lead time; "known engineering" = its longest.
7. Drawings: simple line art by Claude first; Nitzan swaps in images where he prefers.
8. W splits: presenter screen, plus an optional deck key.
9. Phones after close: "Results on the screen" (no bars on phones).
10. Simulator slide: Playwright capture of live v2; caption `nitzpo.github.io/sl5` (version picker).

## Decisions (Nitzan, Nov 29, round 2)
- A. Non-proactive story = Reactive CISO. Finale stories: Reactive · Proactive · Crash (best case).
- B. All stories start in 2026, from today's posture ("we don't care about the past"). A simulator fix (v2 session);
  the deck shifts the stories itself only as a stopgap.
- C. Title: something about SL5 Explorable, not just the conference name. The talk must not be just polls: context
  slides where relevant, a basics refresher at the start (terms), what the simulator is, and how it was built.
- D. Phone links: no report links (this room has read them): simulator, the v2 intro, the repo, 1:1 / LinkedIn.

## Talk flow
- Slide-by-slide page (Notion, Nov 29): "Fix My Numbers: the talk, slide by slide (draft v1)"
  https://app.notion.com/p/42758933bf328156a145d16b73949a0c (subpage of the plan). Title ✅ "Fix My Numbers";
  D28 story and the ledger strip: yes for now.
- v2 changes in progress: Notion "SL5 Explorable v2: questions to align on" https://app.notion.com/p/42658933bf32812195c2d7883dc94810
  (own model out of SL → rogue-AI meter; stories start 2026; build pace 0.75; serving modes + trigger; OC5 small uplift).

## Decisions (Nitzan, Nov 29, Notion comments)
- N3 rides along with Q9 on the phone (group c-Q9); N6 → 45 min only.
- Add "programmes at once" (c-CAP, after ACT; 🟡 wording); feeds v2's wave capacity (A4). SenL vetting → 1:1s.
- Speaker notes: Tel Aviv format (Notion bullets subpage → deck notes).
- ❓ Open: what SL5Con is about in Nitzan's words ("no it isn't" on "being able to build SL5 within two years").

## Decisions (Nitzan, Nov 29 night)
- Opening framing (b + c): "This room is the people who will actually have to build SL5 … Everyone here wants SL5. Nobody
  agrees how far away it is. I built a simulator that guesses. Today, you fix its guesses." S17's "SL5Con: 12–24 months"
  line removed (Nitzan: the conference isn't "being able to build SL5 within two years").
- QG row 4 (own model) stays; the finale gets a rogue-AI gauge line (v2 adds the meter value per sample).
- "Programmes in parallel" asked in the model's unit: "A lab has about 60 security controls to build. How many can it have
  under construction at the same time?" (up to 5 · 6–10 · 11–20 · 21–40 · all). v2's waveCapacity: Proactive 12, Crash 24.
- Review fixes: no eyebrow labels; no "·" or em dashes on screen; "Model" → "My number" / "my simulator" (model = AI model
  in this room); sealed = redaction bar (the ✉ glyph isn't in the font subset); this room left, Tel Aviv right.
- Real artifacts: S3 = the live v2 screen; S6 = RAND Table 5.2 excerpt (transcribed; a screenshot of the PDF page would be
  better: RAND's site refuses downloads from the container), the real blocks JSON, the reviewer agent's report
  (link-review-2026-11.md, verbatim) in a Claude Code window; S8 = the ICD 203 table cropped from the public PDF.

- Distillation (Nitzan, Nov 29): not a hard SL3 ceiling ("in theory there could be a solution for distillation that's
  good enough"). v2 asked to make it counterable by a research-gated control + a gap preset. QG row 5 added:
  "Copying the model through its API (distillation)" (c-QG.distill). On screen: "the simulator", never "my simulator".
- The bottom strip (ledger) is labelled "My numbers, fixed by this room"; slot titles carry the unit; values the
  simulator hasn't produced yet read "at the pin" (filled from model-values.json after the pin).

## Facts checked
- Tel Aviv run 3 (PROD1): 84 distinct phones over the whole talk, max 63 on one question (A 62, B1 63, B2 62, C 61,
  warm 56). 28 phones skipped the warm-up (19 started at A, 9 at B/C); 16 stopped early. Quote each question's own n.

## Nitzan review, Nov 29 (late)
- S9: one beat per click (request needs 2 approvals → approver 1 paid → approver 2 lunch + APPROVED → one-way link → close → my numbers); the question being told is lit. Gag slides use `is-revealed` (step ≥ data-reveal), not step 0.
- S11: "My number" placeholder = dashed "to fill in" (was "computed at the pinned commit", overflowed).
- S12: "the bar" → plain names; key hint moved to notes (it sat on row 2); countdown shows the question; before/after shows the name once.
- S14: click 2 lights the longest row + time to activate; click 3 lights the parallel row + my 12.
- S15 / QG rows: named as defences ("Stopping data from crossing an air gap", …), phone stem "How close is each defence to working…". Notion question bank not yet updated to match.
- Ledger: two labelled rows, "My number" / "Your answer"; the answer row says "after the vote" / "no answers" / "too few answers".

## Demo mode (Nov 30)
- `?demo` on a preview or localhost URL: a fake poll server inside the page (`js/demo.js`) answers the deck's API calls,
  so reveals, counts, ledger, revote and S14 show made-up votes without phones or an admin key. Votes are already in
  (no fill-up); numbers are seeded per question (same on reload); revotes keep the center, narrower spread.
- Never on talk day: refused on the production `sl5-deck.*` host; a badge says "Demo: made-up votes".

## Finale (S18), Nov 30
- Engine: v2 bundled from `nitzpo/sl5` @ `ce55db1` (PR #27 head, NOT pinned; Nitzan: "no pin for now"). Rebuild with
  `tools/sl5con/build_v2engine.sh <checkout>` at the pin. ~50 ms per story run; 13 runs on entering S17/S18.
- Answers → engine values (brief §4): Q12 → bar τ (v/10, 0.05–0.4) · Q16a/b → strong multiplier (1 − (1 − v/10)/reach,
  reach 0.81 people / 0.95 physical, averaged) · Q10a×b → detection weights scaled to the product · ACT → lead times
  (facility PHY-01; clearances PER-01/04; hardware HW-01/02/07; links NET-05, SRV-01; workflows shown only) · CAP →
  wave capacity × room/12 per planned story · QG → gap presets (≤2.5 closed, with host lead min/max; ≤3.5 research;
  else open) · Q8 → Internal = not served, else served.
- Not in the rerun yet (said on screen): Q15 (no structural-exit override in v2), distillation (no gap preset).
- Cells: verdict = SL held from (heldFrom), else best level held + "no SL5 by 2035"; yours = median case, plus worried
  (each input at its worse quartile) and confident. Rogue-AI row = Proactive in 2030, band word.
- v2 batch (not merged, heads-up Nov 30): GAP_HOSTS keys stay; "V-X-5" moves to SRV-02 (public serving, ships closed);
  "V-PHYS-5" also covers V-PHYS-5S; new "V-ML-5" = distillation (SRV-03) → map QG row 5 to it at the rebuild.
  StoryOutcome gains peak SL + rogue-AI per sample (use them; drop `rogueAt`). New overrides aboveTopShare,
  aiAfterTopRate, vectorAiShift. Structural exit (Q15) + DEFAULT_SLIDERS export promised for the merge. Expect the
  stories' numbers to move: a public-API lab is capped near SL3 until SRV-03 lands; Crash budget = full catalogue.
- S3 re-shot Nov 30 from the v2 UI pass (PR #27 head 0b68aaf, light mode, 2x): `img/sim-stage.webp` (2026 default, By stage:
  stages, OC ladder, approach Insider, its vectors, numbered path, "Told as a scenario in The Long Game") for clicks 1–6;
  `img/sim-timeline.webp` (`?view=stage&story=crash-program&at=2030`, Timeline panel) for click 7. Capture: run the app
  (vite), localStorage `sl5v2_intro_seen=1`, URL params as above. Re-shoot if the UI changes again.

## Nitzan review, Nov 30
- S7: click 1 closes the vote and shows Tel Aviv (nobody votes after seeing it); click 2 this room's bars.
- S8: the reveal's white flash = the "mine" outline fading from white (fixed). S9: one line on top ("Two of the strongest
  controls…"); 2→3 no longer crossfades the gag over the drawing. S10/S9: my number right under the bars. S11: smaller
  photo band. S11 + strip: my numbers from the simulator (v2 @ ce55db1): insiders walk out ≈ 6 of 10 (reach 0.66 ×
  carry out 0.91, typical lab 2026); months from go to SL5 = 44 (longest ACT row = secure hardware HW-01/02 at build pace
  0.75; facility 40). Re-derive at the pin.
- Bottom strip: my number sealed while its question is asked (until the slide shows it; `data-mine-at`).
- "Scan to vote" QR bottom right while any poll is open (not on slides with their own QR). Demo: counts fill in 3 s.
- A in demo = toast. Presenter: `sl5con/presenter.html` (S in the deck, or phone + token); poll box per slide
  (answers, open/closed, most picked, median). Admin: a new run takes the active run's talk.
- S15: "building the air gap is known engineering; doing frontier research inside it is the open part".
- S18: "Your first answer" + what it was; ~3 s visible run on click 3; pessimistic/optimistic; footnotes moved to notes.

## Nov 30 (later)
- 45 min is the default length (C: 45 → 30 → 20). Slide `data-at` times are still the 30-min plan: re-time with the talk
  segments.
- S9 joke made self-explaining: "Two-person rule: nobody touches the weights alone. A second person must be there and
  approve." (same as the phone), Person 1 "asks for a copy" + wire "from China's Ministry of State Security" + "recruited";
  Person 2 "checks the request, then approves" + "Looks good to me 👍" + "didn't look"; stamp sized to the gap.
- Vote QR: this slide's vote open, or the next slide asks one (W stays open all talk; it doesn't count).
- S12 after: stacked before/after per question, with the question as shown on S9/S10. Strip: no strikethrough.
- S18: every row loads at once and lands one by one (year ticking); rows say what each plan is (the simulator's own
  descriptions); "your range: X to Y"; "contested" glossed "about even odds".
- Jargon audit (agent): MSS, LGTM, P1 SIEM, egress, SCIF/cleared/accredited, serving, operators, optionality, Irregular,
  Tel Aviv, SL-n/OC-n, N3 "activate", Q8 "same weights" reworded on slide and phone. Not changed: S6's review window
  (a verbatim artifact; D23/D24 and "binding vectors" stay), the Anthropic quote's "this bar" (needs a sourced lead-in).

## Dec 1
- Nitzan: length is his live choice (20–45), nothing to fill; talk segments not wanted for now (dropped).
- S7: the Anthropic quote is now its full sentence, checked against the PDF (Risk Report Aug 2026, §4.5.7 "Model weight
  security", p. 146): "Security measures that are robust against nation-state-level actors are extremely difficult to
  implement, and we do not believe any frontier AI developer currently meets this bar; we do not either, though we are
  investing heavily toward achieving it". S16's "the incentive to steal our weights specifically is rising" also checked.
  How: the web fetch couldn't read the PDF; `pdftotext -layout` on the saved file + grep did.
- Notion synced to the built deck (Dec 1): the slide-by-slide page, and the plan page's question bank (N3, Q10a, Q15's
  model value, ACT rows + slider, QG stem + rows, Q8 option 1, the timelines, the Anthropic quote, slot length).

## Dec 1: synced with Notion "slide by slide" (S1b, S13, lengths)
- S1 → 1 min (title card; framing line). New S1b (1:30, all lengths, 2 clicks) before S2: beat 1 "Guesses nobody has
  measured" (SCIF concrete · a two-person rule against a recruited insider · noticed vs stopped), beat 2 "Checklists: built
  for noisy ransomware and audits" vs "A nation-state: a 12-month operation, and no easier target to switch to". Notes lead
  with the accidental-simulator origin + the coffee line; "wrong door / castle" kept light.
  The picture (Nitzan's watermarked_img_8758864484797027014.jpg: checklist + padlock left, vault door + clock right) is not
  in the repo yet: a dashed placeholder frame stands in. When it arrives: assets/sl5con/s1b-checklist-vault.webp + a 1920px
  copy in img/, replace the `.c1b-ph` div with `<img class="c1b-img" src="img/s1b-checklist-vault.webp" alt="">`.
- S13: the conference's goal ("Reaching SL5 in the next 12 to 24 months", SL5Con's goal) above the Standard's sentence;
  notes: "concrete, clearances and custom hardware don't care about config flags". Same image as before (= Nitzan's
  watermarked_img_5907622019500851418.jpg).
- Lengths (C: 45 → 30 → 20): 20 = S0 S1 S1b S2 S3 S7 S8 S9 S10 S14 S16 S18 S19 (no S6, S11, S12, S13, S15, S17);
  30 = all but N6; 45 = + N6. The finale lists "kept my number" only for questions this version asked.
  Planned start times re-timed for the 30–34 min run with S1b.
- Images already in the deck = Nitzan's inventory: S11 checkpoint (…1120636079321312212), S13 (…5907622019500851418),
  S15 cards: plane (…1720193924218033398), crowbar/chip (…1601934631976531609), number ribbon (…5439177332172037166),
  marionette (…2545931667128819693), funnel (…2636375693896233239); the turnstile (…1944330582408251534) is on S9.
  Not received: S10's optional alarm clock (…5268361991195776878).
