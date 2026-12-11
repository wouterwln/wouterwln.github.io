import { loadJSON } from "./common.js";
import { initBLL } from "./bll.js";
import { initHeatmap } from "./heatmap.js";
import { initPlan } from "./plan.js";
import { initBehavior } from "./behavior.js";

// Math is typeset by the site's MathJax. The canvases read their colours from CSS variables
// that follow the site theme, so tell the widgets to redraw when the theme toggle changes it.
new MutationObserver(() => window.dispatchEvent(new Event("caif:theme"))).observe(document.documentElement, {
  attributes: true,
  attributeFilter: ["data-theme"],
});

const data = (name) => loadJSON(new URL(`../data/${name}.json`, import.meta.url).href);

async function start() {
  initBLL(document.getElementById("bll-widget"));
  const [B, H, explore, exploit, reach] = await Promise.all([
    data("behavior"), data("heatmap_pend"), data("plan_explore"), data("plan_exploit"), data("plan_reach"),
  ]);
  initBehavior(document.getElementById("bh-widget"), B);
  initHeatmap(document.getElementById("hm-widget"), H);
  initPlan(document.getElementById("pl-widget"), { explore, exploit, reach }, H);
}

if (document.readyState === "loading") window.addEventListener("DOMContentLoaded", start);
else start();
