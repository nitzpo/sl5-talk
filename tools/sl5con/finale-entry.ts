// SL5Con deck: the v2 engine for the browser finale. Bundled by sl5-talk tools/sl5con/build_v2engine.sh into
// deck/public/sl5con/js/v2engine.gen.js (an IIFE: window.SL5V2). Data is inlined.
import { storySlOutcome } from "../src/model/race";
import { scorePosture } from "../src/engine/posture";
import { servedInYear } from "../src/engine/serving";
import { scheduleOptionsFor } from "../src/timelapse/plan";
import { computeScriptBlockStates, scriptAdvanceOrder } from "../src/timelapse/compute-script-state";
import { gapLinkOverrides, GAP_HOSTS } from "../src/engine/overrides";
import { STRONG_MULTIPLIER, DETECTION_BLOCKS } from "../src/engine/vector-model";
import { DEFAULT_AI_PROPENSITY, DEFAULT_SL_BAR } from "../src/engine/threat-sl";
import { DEFAULT_BUILD_PACE } from "../src/utils/decision-windows";
import type { Sliders } from "../src/engine/types";
import { SCRIPTS } from "../src/timelapse/scripts";
import { SERVING_NEVER } from "../src/engine/serving";
import type { Block, ThreatModel } from "../src/engine/types";
import n from "../public/data/blocks-network.json";
import m from "../public/data/blocks-machine.json";
import p from "../public/data/blocks-physical.json";
import pe from "../public/data/blocks-personnel.json";
import s from "../public/data/blocks-supply-chain.json";
import a from "../public/data/blocks-ai-specific.json";
import vectors from "../public/data/vectors.json";
import approaches from "../public/data/approaches.json";
import scenarios from "../public/data/scenarios.json";

// = store/simulation.ts DEFAULT_SLIDERS (not imported: the store pulls in zustand, which needs `process` in a
// browser). build_v2engine.sh checks the two are equal.
export const DEFAULT_SLIDERS: Sliders = {
  ai_timeline: 0.5, gov_cooperation: 0.2, vendor_cooperation: 0.3, budget_millions: 200, org_transformation: 0.3,
  risk_tolerance: 0.5, sl_bar: DEFAULT_SL_BAR, ai_propensity: DEFAULT_AI_PROPENSITY, build_pace: DEFAULT_BUILD_PACE,
};

const blocks = [...a, ...m, ...n, ...pe, ...p, ...s] as unknown as Block[];
const model = { vectors, approaches, scenarios } as unknown as ThreatModel;

export const SL5V2 = {
  blocks, model, DEFAULT_SLIDERS, STRONG_MULTIPLIER, DETECTION_BLOCKS, GAP_HOSTS, SERVING_NEVER,
  stories: SCRIPTS.filter((x) => x.type === "scripted").map((x: any) => ({ id: x.id, name: x.name ?? x.title ?? x.id, waveCapacity: x.plan?.waveCapacity ?? null })),
  gapLinkOverrides,
  outcome: (storyId: string, world: any, overrides?: any) => storySlOutcome({ blocks, model, storyId, world, overrides }),
  /** The rogue-AI meter (the lab's own model, outside the SL) for one story in one year: as storySlSeries scores it. */
  rogueAt: (storyId: string, year: number, world: any, overrides?: any) => {
    const script: any = SCRIPTS.find((x) => x.id === storyId);
    const sliders = { ...world.sliders, ...script.sliderOverrides, ...world.forced };
    const schedule = scheduleOptionsFor(sliders, overrides);
    const servesIt = world.modelServedExternally ?? script.modelServedExternally ?? true;
    const r = scorePosture({
      blocks, model, year, sliders, overrides, adversaryOc: world.adversaryOc ?? 4,
      blockStates: computeScriptBlockStates(script, year, blocks, schedule),
      advanceOrder: scriptAdvanceOrder(script, blocks, schedule),
      modelServedExternally: servedInYear(year, { modelServedExternally: servesIt, servingTrigger: overrides?.servingTrigger ?? world.servingTrigger, aiTimeline: sliders.ai_timeline }),
    } as any);
    return { band: r.rogueAi.band, detail: r.rogueAi.detail, p: r.rogueAi.p };
  },
};
(globalThis as any).SL5V2 = SL5V2;
