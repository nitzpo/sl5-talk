# Talk 3: "Air gaps are nice. In theory"

15–20 min talk (target ≈16), no polls. Started Dec 3 2026. Date and venue are not in the plan yet.

- **Content source of truth:** Notion "SL5 Talk 2: Air gaps are nice. In theory (plan v2)": https://app.notion.com/p/42b58933bf328108aa18e8e979d15e2d. Not mirrored here: its reference sections hold notes that are not public. When Nitzan says "plan updated": re-fetch it, diff by slide, update the deck.
- **Deck:** a Claude Slides artifact, not the `deck/public` engine: https://claude.ai/artifact/F9GPjxmRcqPKLUZw54ZVVE (slug `7287608a-1542-4602-a1cf-47e3d83adb85`). Made public by Nitzan on Dec 3.
- `deck/airgap/project/` = copy of the artifact's own files (`deck.json`, `deck.css`, `slides/<id>.html`). Slide ids follow the Notion numbering (`title`, `s1`…`s19`, `thanks`; S0 and Poll 2 dropped).

## Editing
1. Nitzan may edit in the artifact editor: check `get_artifact` version first; if it moved, read the changed files back (`list_files` + `read_file`) into `deck/airgap/project/` before editing.
2. Edit here. Drawing-heavy slides (s3 s5 s6 s9 s10 s14 s15 s17 s19) come from `python3 -I tools/airgap/gen.py deck/airgap` (overwrites them; put changes in gen.py). The rest are hand-written.
3. Publish: `get_artifact` right before every publish (a patch lands on the live version even with an older `base_version`, so an editor save in between gets overwritten silently); `publish_files`, mode patch, `base_version` = live version; while the artifact is public also `shared_live: "public"` + `artifact_title`.
4. Commit the same files here.
- QR on `thanks`: `node tools/airgap/qr.cjs deck/public/js/vendor/qrcode.js <url>` → paste the SVG.
- Speaker notes: plain text in each slide's last `<aside>` (≤4000 chars), one line per bullet joined with `<br>`: the viewer turns a plain newline into a space, from the plan's "Say" bullets; ▶ = click, "MUST SAY:" = bold lines.
- Clicks = `.fragment` with an explicit `data-fragment-index` on every fragment (indexed ones run before unindexed ones).
- Look check (artifact-emulator skill): edit view works (thumbnail clicks don't switch slides; ArrowRight does); Present mode doesn't start there, and uploaded images 404. So click-by-click motion and photos need Nitzan's eye.

## Images (artifact assets)
| Slide | Image | Blob | Source |
|---|---|---|---|
| S1 | Data diode product photo | `34594a5b…` | Advenica DD500e, advenica.com (credited) |
| S4 | Phone lockers (generated) | `9ffc2ca8…` | `assets/airgap/s4-phone-lockers.webp` |
| S8 | Llama 3 failure table | `33b921ff…` | Meta, "The Llama 3 Herd of Models" (2024), Table 5 |
| S9, S10 | SL5 Standard Figure 1 | `025f92d4…` | standard.sl5.org/security-architecture |
| S12 | KVM cutout, stacked ×8 | `f279fe6c…` | Belkin secure KVM product photo, cut out with a PIL polygon mask (credited "copied and stacked by us") |
| S13 | Server aisle, one red light (generated) | `a5148629…` | `assets/airgap/s13-server-aisle.webp` |
| S18 | Phone photographing a screen (generated) | `acce9291…` | `assets/airgap/s18-phone-photo.webp` |

Third-party images are not committed (public repo); the blobs live in the artifact.

## Structure (Dec 3, Nitzan's outline: "5 stories")
Slide ids keep the Notion numbering, but the order is now (deck.json):
- Opening: title, s1 "On paper" (notes: five stories, each adds to this drawing).
- Story 1, files piling up → one station with access to every area: s2, s3, r1.
- Story 2, a fan dies → iLO access and alerts, hard in a real air gap; alerts jump between networks; paging can't reach anyone: s13, s5, s4, r2.
- Story 3, you need the vendor or a senior engineer → no remote access, no Slack → photos of the screen; then the triangle and failure statistics: s5b, s16 (props), s6a, s6, s7, s8, r3.
- Story 4, did it arrive?: s14, r4.
- Story 5, way more networks than expected: s9, s10, s11, s12, s15, r5.
- Close: s19 "In practice" (the drawing builds in) ▶ the drawing fades and "If you don't design it, your team will improvise it." appears; thanks. The AI part (s17 agents' requests, s18 photo callback) was removed Dec 4; its point is one spoken sentence in s19's notes.
- Every story opens with `story_head(n, title)` (amber number + the incident: 1 Files are piling up, 2 A fan died, 3 You need help, 4 Did it arrive?, 5 How many networks?) and closes on its recap, which shows the story's line in amber (MUST SAY moved there).
- r1…r5 = the growing drawing (`growth()` in gen.py): after each story the new layer fades in and older layers dim; s19 builds all layers in story order.

## Decisions (Dec 3)
- Vendor product photos OK with a credit line (S1 Advenica, S12 Belkin).
- S12 (Nitzan: "we have many KVMs on the desk"): a tower of 8 identical KVMs drops in on arrival, rising off the top of the slide; then the text.
- QR on the last slide → LinkedIn.
- Added screen text kept: S8 "16,384 GPUs, 54 days"; S14 heading "Did it arrive?".
- 15-min cut: hide S7 (staffing math); its notes say so. S13 (broken fan) is no longer cut: it now opens part 1.
- S15 quote credit: "A former team member".
- Still open (plan): the team member's real S2 story; desk photo from the team member (would replace the S12 gag); classified details stay off the slides.
