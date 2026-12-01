// Single source of truth for poll content. The decks get generated copies (tools/gen_deck_polls.mjs).
// Two talks share the worker: "tlv" (Tel Aviv, Nov 22; text from PLAN.md) and "sl5con" (Dec 4; text from the Notion
// page "SL5Con talk (Dec 4): plan and question bank", section 2). Don't edit wording here without the source.
// A poll's talk = p.talk || "tlv". A run belongs to one talk: phones only see that talk's polls.

export const TALK = {
  title: "Stealing Superintelligence",
  subtitle: "Protecting from superpowers, and against rogue AI",
  speaker: "Nitzan Pomerantz",
};

// q = full question (phones), short = deck card label, o = options
const TLV_POLLS = [
  {
    id: "warm", grp: "warm",
    short: "Which side are you on?",
    q: "Which side are you on?",
    o: ["Red team (I break in)", "Blue team (I keep them out)", "Both, depends on the contract", "AI (research, safety, security)", "None of the above"],
  },
  {
    id: "A", grp: "A",
    short: "Minimum level of attacker to steal the weights today?",
    q: "You need to steal the flagship model weights from a top-3 AI lab today. What is the minimum level of attacker needed to pull it off?",
    o: [
      "A $1M budget: a top-tier crime syndicate or one insider",
      "A $10M budget: a standard state cyber operation",
      "A $1B budget: a superpower's top-priority operation",
      "Impossible, even for a superpower",
    ],
  },
  {
    id: "B1", grp: "BC",
    short: "How much does SL5 slow down research?",
    q: "If you lock an AI lab inside that wall of SL5 controls today (strict air-gaps, no open internet, real two-person rules for every action), how much does it slow down AI research?",
    o: ["<10%", "10–30%", "30–50%", ">50%"],
  },
  {
    id: "B2", grp: "BC",
    short: "As a lab CEO, when do you lock down?",
    q: "Given that slowdown and the billions it costs, if you are a lab CEO racing competitors toward AGI, when do you actually lock down to SL5?",
    o: ["Start right now", "Wait until models start looking dangerous (\"Just-in-Time\")", "Never, winning the race matters more"],
  },
  {
    id: "C", grp: "BC",
    short: "Already silently stolen?",
    q: "What is the probability that the raw weights of at least one frontier model have ALREADY been silently stolen by a foreign intelligence service?",
    o: ["High (>70%)", "Moderate (30–70%)", "Low (<30%)"],
  },
];

// Phone shows a group's polls in order (B1 → B2 → C chain).
const TLV_GROUPS = { warm: ["warm"], A: ["A"], BC: ["B1", "B2", "C"] };

const TLV_LINKS = [
  { t: "Understand it in 5 min", s: "The SL5 intro (works on a phone)", u: "https://nitzpo.github.io/sl5/intro/" },
  { t: "Play with the simulator", s: "Open it on a computer: it's not built for phones.", u: "https://nitzpo.github.io/sl5/" },
  { t: "Break my simulator", s: "Open source. Disagree with a number? It's a one-file JSON change.", u: "https://github.com/nitzpo/sl5" },
  { t: "Go deeper: the RAND report", s: "Securing AI Model Weights (RR-A2849-1)", u: "https://www.rand.org/pubs/research_reports/RRA2849-1.html" },
  { t: "Go deeper: the SL5 Standard", s: "Security Level 5", u: "https://sl5.org" },
  { t: "Talk to me", s: "LinkedIn, or find me after the talk", u: "https://www.linkedin.com/in/nitzan-pomerantz/" },
];


// ================================================================ SL5Con (Dec 4 2026, SF)
// Every SL5Con poll: talk "sl5con", hidden results while open (only the count shows), "Skip / not my area" (opt -1,
// not counted in bars or medians). bins = [lo, hi] per option on the question's own scale (value = midpoint), for
// the interpolated median/quartiles (deck/public/js/stats.js). top: "label" = a median in the last, open-ended
// option shows that option's label, not a number. Revote polls (<id>.r) repeat <id> word for word (`of`).
const C = { talk: "sl5con", hide: true, skip: true };
const OUT10 = { lo: 0, hi: 10 }; // counts out of 10
const SL5CON_POLLS = [
  { id: "c-W", grp: "c-W", short: "Where do you work?", q: "Where do you work?",
    o: ["Frontier lab", "Government / national security", "Cloud, data center, chips", "Research / nonprofit", "Other"] },
  { id: "c-Q9", grp: "c-Q9", short: "Gut: SL5 when?",
    q: "A top-3 lab decides today to reach SL5 as fast as it can, with government help. When is it there?",
    o: ["2027", "2028", "2029", "2030–31", "2032 or later"],
    bins: [[2027, 2028], [2028, 2029], [2029, 2030], [2030, 2032], [2032, 2036]], top: "label" },
  { id: "c-N3", grp: "c-Q9", short: "SL5 optionality by end of 2028?",
    q: "Chance that by the end of 2028 at least one U.S. lab could switch on SL5 security within six months of deciding to?",
    o: ["<10%", "10–30%", "30–60%", "60–90%", ">90%"],
    bins: [[0, 10], [10, 30], [30, 60], [60, 90], [90, 100]] },
  { id: "c-Q1", grp: "c-Q1", short: "Minimum level of attacker to steal the weights today?",
    q: "You need to steal the flagship model weights from a top-3 AI lab today. What is the minimum level of attacker needed to pull it off?",
    o: [
      "A $1M budget: a top-tier crime syndicate or one insider",
      "A $10M budget: a standard state cyber operation",
      "A $1B budget: a superpower's top-priority operation",
      "Impossible, even for a superpower",
    ] },
  { id: "c-Q12", grp: "c-Q12", short: "Successful attacks allowed at SL5, out of 10",
    q: "Ten top-priority state campaigns hit a lab. How many may succeed for it to still count as SL5?",
    o: ["None", "1", "2", "3", "4 or more"],
    bins: [[-0.5, 0.5], [0.5, 1.5], [1.5, 2.5], [2.5, 3.5], [3.5, 4.5]], lo: 0, hi: 4 },
  { id: "c-Q16a", grp: "c-Q16", short: "Two-person rule: insiders out of 10",
    q: "Every access to the weights needs two people present. A top intelligence service recruits one insider with access. Out of 10 such insiders, how many still get a copy out?",
    o: ["0", "1", "2–3", "4–5", "6+"],
    bins: [[-0.5, 0.5], [0.5, 1.5], [1.5, 3.5], [3.5, 5.5], [5.5, 8.5]], ...OUT10 },
  { id: "c-Q16b", grp: "c-Q16", short: "One-way link: tries out of 10",
    q: "The only link out of the weights network is one-way: data can come in, nothing goes out. A top state team already inside tries to copy the weights out through it. Out of 10 tries, how many succeed?",
    o: ["0", "1", "2–3", "4–5", "6+"],
    bins: [[-0.5, 0.5], [0.5, 1.5], [1.5, 3.5], [3.5, 5.5], [5.5, 8.5]], ...OUT10 },
  { id: "c-Q10a", grp: "c-Q10", short: "Noticed: failed attempts out of 10",
    q: "A top state team tries one way in (e.g. phishing a researcher) and it fails. At a well-defended lab, out of 10 such failed attempts, how many does the lab notice?",
    o: ["0–1", "2–3", "4–5", "6–7", "8–10"],
    bins: [[-0.5, 1.5], [1.5, 3.5], [3.5, 5.5], [5.5, 7.5], [7.5, 10.5]], ...OUT10 },
  { id: "c-Q10b", grp: "c-Q10", short: "Stopped: noticed campaigns that give up, out of 10",
    q: "When the lab does notice, out of 10 such campaigns, how many actually stop, rather than switching to another approach?",
    o: ["0–1", "2–3", "4–5", "6–7", "8–10"],
    bins: [[-0.5, 1.5], [1.5, 3.5], [3.5, 5.5], [5.5, 7.5], [7.5, 10.5]], ...OUT10 },
  { id: "c-Q15", grp: "c-Q15", short: "Insiders who take a full copy: out of 10",
    q: "Ten staff members at top-3 labs, each with legitimate access to the weights, each decide to take a full copy (terabytes). How many get it out of the lab?",
    o: ["0–1", "2–3", "4–6", "7–8", "9–10"],
    bins: [[-0.5, 1.5], [1.5, 3.5], [3.5, 6.5], [6.5, 8.5], [8.5, 10.5]], ...OUT10 },
  ...actRows(),
  ...qgRows(),
  { id: "c-Q8", grp: "c-Q8", short: "At SL5: how is the top model used?",
    q: "At SL5, how is the lab's most capable model used?",
    o: ["Public API, running the top model itself", "Vetted customers only, from a hardened facility", "Internal only; the public gets a different model"] },
  { id: "c-N6", grp: "c-N6", len: [45], short: "How much does SL5 slow down research?",
    q: "If you lock an AI lab inside SL5 controls today (strict air-gaps, no open internet, real two-person rules for every action), how much does it slow down AI research?",
    o: ["<10%", "10–30%", "30–50%", ">50%"] },
  // 45 min only
  { id: "c-N1a", grp: "c-N1", len: [45], short: "States running a top-priority campaign",
    q: "Step 1: How many states would run a top-priority campaign for a top-3 lab's weights?",
    o: ["1", "2", "3–4", "5+"], bins: [[0.5, 1.5], [1.5, 2.5], [2.5, 4.5], [4.5, 6.5]], lo: 1 },
  { id: "c-N1b", grp: "c-N1", len: [45], short: "Campaigns each, over five years",
    q: "Step 2: Over five years, how many campaigns would each run?",
    o: ["1", "2–3", "4+"], bins: [[0.5, 1.5], [1.5, 3.5], [3.5, 5.5]], lo: 1 },
  { id: "c-Q5", grp: "c-Q5", len: [45], short: "By 2030, AI helps…",
    q: "By 2030, at a well-run lab, AI helps…",
    o: ["attackers much more", "attackers somewhat", "both equally", "defenders more"],
    bins: [[0.5, 1.5], [1.5, 2.5], [2.5, 3.5], [3.5, 4.5]], lo: 1, hi: 4 },
].map((p) => ({ ...C, ...p }));

function actRows() {
  const o = ["≤6 months", "6–12 months", "1–2 years", "2+ years"];
  const bins = [[0, 6], [6, 12], [12, 24], [24, 48]]; // months; "2+ years" = 36 (Nov 29)
  return [
    ["facility", "Government-grade secure building (SCIF) built and certified"],
    ["clearance", "Staff given government security clearances"],
    ["hardware", "Secure hardware delivered and installed"],
    ["links", "One-way links, and a secure way to serve the model, in place"],
    ["workflows", "Researchers' daily work moved inside the secure site"],
  ].map(([k, q]) => ({ id: `c-ACT.${k}`, grp: "c-ACT", short: q, q, o, bins, lo: 0, hi: 48, unit: "months" })).concat([
    // ✅ Nov 29 (Nitzan): on the ACT phone screen as a bottom slider (was its own slide). Asked in the model's own
    // unit (Nitzan: "the model's units are better"): v2's waveCapacity = controls in build at once (Proactive 12,
    // Crash 24) out of the catalogue's 59. Feeds the finale (relative to Proactive's plan; see sl5con finale).
    { id: "c-CAP", grp: "c-ACT", ui: "slider", short: "Controls in build at once",
      q: "A lab has about 60 security controls to build. How many can it have under construction at the same time?",
      o: ["Up to 5", "6–10", "11–20", "21–40", "All of them"],
      bins: [[0.5, 5.5], [5.5, 10.5], [10.5, 20.5], [20.5, 40.5], [40.5, 59]], lo: 1, hi: 59 },
  ]);
}
function qgRows() {
  const o = ["Solved today", "Known engineering", "Needs research", "No known approach"];
  const bins = [[0.5, 1.5], [1.5, 2.5], [2.5, 3.5], [3.5, 4.5]];
  return [
    // rows name the defence, not the attack (Nitzan, Nov 29: "why talks about attacks and not defences?")
    ["airgap", "Stopping data from crossing an air gap"],
    ["hardware", "Hardware that resists tampering after a break-in (incl. chip level)"],
    ["api", "Serving the model without leaking its weights"],
    ["ownmodel", "Keeping the lab's own model from manipulating the people who run it"],
    // ✅ Nov 29 (Nitzan, option a): distillation as its own gap; v2 makes it counterable by a research-gated control
    ["distill", "Serving the model without letting it be copied (distillation)"],
  ].map(([k, q]) => ({ id: `c-QG.${k}`, grp: "c-QG", short: q, q, o, bins, lo: 1, hi: 4 }));
}

// Revotes: the same question again after 2 min with the neighbours. 30 min: the most split of Q12, Q16, Q10 (the
// presenter picks live). 45 min: also Q8.
const REVOTE = { "c-R12": "c-Q12", "c-R16": "c-Q16", "c-R10": "c-Q10", "c-R8": "c-Q8" };
for (const [g, of] of Object.entries(REVOTE)) {
  for (const p of SL5CON_POLLS.filter((x) => x.grp === of)) {
    SL5CON_POLLS.push({ ...p, id: `${p.id}.r`, grp: g, of: p.id, short: `Revote: ${p.short}`, ...(g === "c-R8" ? { len: [45] } : {}) });
  }
}

const groupsOf = (polls) => {
  const g = {};
  for (const p of polls) (g[p.grp] ||= []).push(p.id);
  return g;
};
const SL5CON_GROUPS = groupsOf(SL5CON_POLLS);

// Groups shown as ONE phone screen with one Submit (rows share a scale or not), instead of a one-question chain.
// stem = the screen's question; each row's q is its label.
export const FORMS = {
  "c-Q16": {}, "c-R16": {}, "c-Q10": {}, "c-R10": {},
  "c-ACT": { stem: "The plans are written and most of the research is done. A lab says go. How long does each take?" },
  "c-QG": { stem: "How close is each defence to working against a top state actor?" },
  "c-N1": {},
};

const SL5CON_LINKS = [ // no report links: this room has read them (Nitzan, Nov 29)
  { t: "Play with the simulator", s: "SL5 Explorable. Open it on a computer: it's not built for phones.", u: "https://nitzpo.github.io/sl5/" },
  { t: "The 6-minute introduction", s: "Works on your phone", u: "https://nitzpo.github.io/sl5/v2/intro/" },
  { t: "Break my simulator", s: "Open source. Disagree with a number? It's a one-file JSON change.", u: "https://github.com/nitzpo/sl5" },
  { t: "Talk to me", s: "Book a 1:1 today, or LinkedIn", u: "https://www.linkedin.com/in/nitzan-pomerantz/" },
];

// ================================================================ both talks
export const TALKS = {
  tlv: { ...TALK, links: TLV_LINKS, linksCur: "links" },
  // title ✅ Nitzan, Nov 29; subtitle 🟡 proposed
  sl5con: { title: "Fix My Numbers", subtitle: "A live recalibration of SL5 Explorable", speaker: TALK.speaker, links: SL5CON_LINKS, linksCur: "c-links" },
};
export const POLLS = [...TLV_POLLS, ...SL5CON_POLLS];
export const GROUPS = { ...TLV_GROUPS, ...SL5CON_GROUPS };
export const talkOf = (p) => p.talk || "tlv";
export const GROUP_TALK = Object.fromEntries(Object.entries(GROUPS).map(([g, ids]) => [g, talkOf(POLLS.find((p) => p.id === ids[0]))]));
// Tel Aviv deck copy stays as it was (tools/gen_deck_polls.mjs)
export const LINKS = TLV_LINKS;
export { TLV_POLLS, TLV_GROUPS, SL5CON_POLLS, SL5CON_GROUPS };
