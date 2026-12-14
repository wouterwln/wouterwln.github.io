// Interactive tree for the planning-correction post.
// Two actions per step, four steps, sixteen plans. Plans that start with "a" are
// decent (EFE g) or dead ends (EFE 10); under "b" one plan has EFE 1, the rest are dead ends.
// Without the correction the posterior over plans is the softmax of -EFE.
// With the correction every state puts its mass on its cheapest continuation.

const T = 4;
const N = 1 << T; // 16 plans
const DEAD = 10;
const BEST = 1;
const NS = "http://www.w3.org/2000/svg";

const root = document.getElementById("pc-widget");
if (root) init(root);

function init(el) {
  const state = { corrected: false, k: 8, g: 2 };
  const svg = el.querySelector("svg.pc-tree");
  const readout = el.querySelector(".pc-readout");
  const kIn = el.querySelector("input[name=k]");
  const gIn = el.querySelector("input[name=g]");
  const kLab = el.querySelector(".pc-k");
  const gLab = el.querySelector(".pc-g");
  const bars = { a: el.querySelector(".pc-bar-a"), b: el.querySelector(".pc-bar-b") };
  const vals = { a: el.querySelector(".pc-val-a"), b: el.querySelector(".pc-val-b") };

  const W = 680;
  const H = 430;
  const x0 = 46;
  const dx = 92;
  const top = 22;
  const rowH = (H - 2 * top) / (N - 1);
  const leafY = (i) => top + i * rowH;
  // A node at depth d with prefix index j covers leaves [j * 2^(T-d), (j+1) * 2^(T-d)).
  const nodeY = (d, j) => {
    const span = 1 << (T - d);
    return (leafY(j * span) + leafY((j + 1) * span - 1)) / 2;
  };
  const nodeX = (d) => x0 + d * dx;
  const labelX = nodeX(T) + 14;
  const barX = labelX + 62;
  const barW = W - barX - 58;

  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);

  // Edges: one per (depth d >= 1, prefix j).
  const edges = [];
  for (let d = 1; d <= T; d++) {
    for (let j = 0; j < 1 << d; j++) {
      const p = document.createElementNS(NS, "path");
      const xa = nodeX(d - 1);
      const ya = nodeY(d - 1, j >> 1);
      const xb = nodeX(d);
      const yb = nodeY(d, j);
      const xm = (xa + xb) / 2;
      p.setAttribute("d", `M${xa},${ya} C${xm},${ya} ${xm},${yb} ${xb},${yb}`);
      const first = j >> (d - 1) === 0 ? "a" : "b";
      p.setAttribute("class", `pc-edge pc-${first}`);
      svg.appendChild(p);
      edges.push({ d, j, el: p });
    }
  }

  // First-action labels on the two root edges.
  for (const [name, j] of [
    ["a", 0],
    ["b", 1],
  ]) {
    const t = document.createElementNS(NS, "text");
    t.setAttribute("x", nodeX(1) - 22);
    t.setAttribute("text-anchor", "end");
    t.setAttribute("y", nodeY(1, j) + (j ? 26 : -16));
    t.setAttribute("class", "pc-act");
    t.textContent = `u₁ = ${name}`;
    svg.appendChild(t);
  }

  const rootDot = document.createElementNS(NS, "circle");
  rootDot.setAttribute("cx", nodeX(0));
  rootDot.setAttribute("cy", nodeY(0, 0));
  rootDot.setAttribute("r", 5);
  rootDot.setAttribute("class", "pc-root");
  svg.appendChild(rootDot);

  // Column headers.
  const head = (x, txt, anchor = "start") => {
    const t = document.createElementNS(NS, "text");
    t.setAttribute("x", x);
    t.setAttribute("y", 10);
    t.setAttribute("class", "pc-head");
    t.setAttribute("text-anchor", anchor);
    t.textContent = txt;
    svg.appendChild(t);
  };
  head(labelX, "EFE");
  head(barX, "posterior mass of the plan");

  // Leaves: EFE label, mass bar, mass value, and a wide hover target.
  const leaves = [];
  for (let i = 0; i < N; i++) {
    const y = leafY(i);
    const g = document.createElementNS(NS, "g");
    g.setAttribute("class", "pc-leaf");
    const hit = document.createElementNS(NS, "rect");
    hit.setAttribute("x", nodeX(T) - 6);
    hit.setAttribute("y", y - rowH / 2);
    hit.setAttribute("width", W - nodeX(T) + 6);
    hit.setAttribute("height", rowH);
    hit.setAttribute("class", "pc-hit");
    const title = document.createElementNS(NS, "title");
    hit.appendChild(title);
    const lab = document.createElementNS(NS, "text");
    lab.setAttribute("x", labelX);
    lab.setAttribute("y", y + 4);
    lab.setAttribute("class", "pc-efe");
    const track = document.createElementNS(NS, "rect");
    track.setAttribute("x", barX);
    track.setAttribute("y", y - 4);
    track.setAttribute("width", barW);
    track.setAttribute("height", 8);
    track.setAttribute("rx", 2);
    track.setAttribute("class", "pc-track");
    const bar = document.createElementNS(NS, "rect");
    bar.setAttribute("x", barX);
    bar.setAttribute("y", y - 4);
    bar.setAttribute("width", barW);
    bar.setAttribute("height", 8);
    bar.setAttribute("rx", 2);
    bar.setAttribute("class", `pc-bar ${i < N / 2 ? "pc-a" : "pc-b"}`);
    const val = document.createElementNS(NS, "text");
    val.setAttribute("x", barX + barW + 6);
    val.setAttribute("y", y + 4);
    val.setAttribute("class", "pc-mass");
    g.append(track, bar, lab, val, hit);
    svg.appendChild(g);
    leaves.push({ i, lab, bar, val, title });
  }

  const pathName = (i) => Array.from({ length: T }, (_, t) => ((i >> (T - 1 - t)) & 1 ? "b" : "a")).join(", ");

  function costs() {
    const c = new Array(N);
    for (let i = 0; i < N / 2; i++) c[i] = i < state.k ? state.g : DEAD;
    for (let i = N / 2; i < N; i++) c[i] = i === N / 2 ? BEST : DEAD;
    return c;
  }

  // Mass on each plan.
  function masses(c) {
    if (!state.corrected) {
      const m = Math.min(...c);
      const w = c.map((v) => Math.exp(-(v - m)));
      const z = w.reduce((s, v) => s + v, 0);
      return w.map((v) => v / z);
    }
    // Backward pass: each state keeps the minimum over its continuations and
    // splits its mass over the children that attain it (ties share).
    const q = new Array(N).fill(0);
    const V = (d, j) => {
      const span = 1 << (T - d);
      let m = Infinity;
      for (let i = j * span; i < (j + 1) * span; i++) m = Math.min(m, c[i]);
      return m;
    };
    const push = (d, j, mass) => {
      if (d === T) {
        q[j] += mass;
        return;
      }
      const v0 = V(d + 1, 2 * j);
      const v1 = V(d + 1, 2 * j + 1);
      const eps = 1e-9;
      if (Math.abs(v0 - v1) < eps) {
        push(d + 1, 2 * j, mass / 2);
        push(d + 1, 2 * j + 1, mass / 2);
      } else push(d + 1, v0 < v1 ? 2 * j : 2 * j + 1, mass);
    };
    push(0, 0, 1);
    return q;
  }

  const fmt = (v) => (v >= 0.995 ? "1" : v < 0.0005 ? "0" : v.toFixed(v < 0.01 ? 3 : 2));

  function render() {
    const c = costs();
    const q = masses(c);
    for (const e of edges) {
      const span = 1 << (T - e.d);
      let m = 0;
      for (let i = e.j * span; i < (e.j + 1) * span; i++) m += q[i];
      e.el.style.strokeWidth = (1 + 15 * m).toFixed(2);
      e.el.style.opacity = m > 1e-4 ? 0.35 + 0.65 * Math.min(1, m * 3) : 0.18;
    }
    for (const L of leaves) {
      const m = q[L.i];
      L.lab.textContent = c[L.i] === DEAD ? "10" : c[L.i].toFixed(1).replace(/\.0$/, "");
      L.lab.classList.toggle("pc-dead", c[L.i] === DEAD);
      L.bar.style.transform = `scaleX(${m})`;
      L.val.textContent = fmt(m);
      L.title.textContent = `plan (${pathName(L.i)}): EFE ${L.lab.textContent}, posterior mass ${m.toFixed(3)}`;
    }
    const qa = q.slice(0, N / 2).reduce((s, v) => s + v, 0);
    const qb = 1 - qa;
    bars.a.style.width = `${(100 * qa).toFixed(1)}%`;
    bars.b.style.width = `${(100 * qb).toFixed(1)}%`;
    vals.a.textContent = qa.toFixed(2);
    vals.b.textContent = qb.toFixed(2);

    const best = Math.min(...c);
    const bestFirst = c.indexOf(best) < N / 2 ? "a" : "b";
    const tie = c.slice(0, N / 2).includes(best) && c.slice(N / 2).includes(best);
    const takes = Math.abs(qa - qb) < 1e-9 ? null : qa > qb ? "a" : "b";
    let msg;
    if (tie) msg = "The cheapest plans start with a and with b at the same EFE, so either first action is fine.";
    else if (takes === bestFirst) msg = `The agent takes ${takes}, which starts the cheapest plan (EFE ${fmtCost(best)}).`;
    else
      msg = `The agent takes ${takes}, but the cheapest plan (EFE ${fmtCost(best)}) starts with ${bestFirst}. The ${state.k} plan${state.k > 1 ? "s" : ""} after a add up to more mass than that one plan.`;
    readout.textContent = msg;
    readout.classList.toggle("pc-wrong", !tie && takes !== bestFirst);
  }
  const fmtCost = (v) => v.toFixed(1).replace(/\.0$/, "");

  for (const b of el.querySelectorAll("button[data-corr]")) {
    b.addEventListener("click", () => {
      state.corrected = b.dataset.corr === "on";
      for (const o of el.querySelectorAll("button[data-corr]")) o.classList.toggle("on", o === b);
      render();
    });
  }
  kIn.addEventListener("input", () => {
    state.k = +kIn.value;
    kLab.textContent = state.k;
    render();
  });
  gIn.addEventListener("input", () => {
    state.g = +gIn.value;
    gLab.textContent = state.g.toFixed(1);
    render();
  });

  render();
}
