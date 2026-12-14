---
layout: post
title: Why there is a policy entropy term in my UAI objective
description: A note on the planning correction of Lázaro-Gredilla et al. in EFE-based planning, and why it turns a softmax over actions into an argmin.
date: 2026-12-14
tags: [active-inference]
related_posts: false
---

The objective in my [UAI paper](https://proceedings.mlr.press/v337/nuijten26a.html), $$F_{\text{EFE}}$$, adds two kinds of entropy corrections to the variational free energy. The EFE corrections turn the free energy into the expected free energy (EFE), and they take up most of the paper. The planning correction, a sum of policy entropies $$\sum_t \mathrm{H}_q[u_t \mid x_{t-1}]$$, comes from [Lázaro-Gredilla et al. (2024)](https://proceedings.neurips.cc/paper_files/paper/2024/file/d39e3ae9a11b79691709a7a6e06a63d9-Paper-Conference.pdf) and gets about one sentence. I've had a few questions about that term recently, so here is the longer version.

## A posterior over policies is not a decision

In our [TMLR paper](https://openreview.net/forum?id=Kzm8I1oS1s) we wrote EFE-driven action selection as variational free energy minimization on a generative model with extra epistemic priors. Active inference usually states the softmax over the EFE as a rule. In that formulation it comes out of the objective instead: at a stationary point of the free energy, the posterior over plans satisfies

$$
q^*(\mathbf{u}) \propto p(\mathbf{u}) \exp\big(-G[q^*](\mathbf{u}) - C(\mathbf{u})\big),
$$

with $$G$$ the EFE of the plan and $$C$$ a complexity term that charges a plan for beliefs the model doesn't support. This is a fixed-point equation and not a formula you evaluate once. The epistemic priors depend on the posterior, because information gain can only be measured against what the agent currently believes, so the EFE on the right is computed under the same $$q^*$$ whose weights it sets.

Either way, the result is a belief about what you are going to do, and an agent can't execute a belief. So there is always a step after inference, outside the objective, where we pick something. Usually we marginalize to the first action and take the most probable one.

That step can pick the wrong action. Take two actions per step and four steps, so sixteen plans. The eight plans that start with $$a$$ all have EFE 2. Of the eight that start with $$b$$, one has EFE 1, the best plan of the lot, and the other seven are dead ends with EFE 10. Under the softmax, the $$b$$-plans together get weight $$e^{-1} + 7e^{-10} \approx 0.37$$, and the $$a$$-plans get $$8\,e^{-2} \approx 1.08$$. After normalizing, the first action is $$a$$ with probability about 0.75, so the agent goes with $$a$$, and from then on it cannot follow the best plan anymore.

What I actually want is the action that starts the best plan, the MAP over complete plans, and not the action with the most mass summed over plans. The posterior rewards an action for having many decent continuations, and the agent is only ever going to execute one of them. You can see where the mass comes from in the tree below. The line widths show how much posterior mass flows through each branch.

<link rel="stylesheet" href="/planning-correction/style.css">

<figure class="pc" id="pc-widget">
  <div class="pc-controls">
    <div class="pc-toggle">
      <button data-corr="off" class="on">without the planning correction</button>
      <button data-corr="on">with the planning correction</button>
    </div>
    <label>plans after <em>a</em> with EFE below 10 <input type="range" name="k" min="1" max="8" step="1" value="8"> <span class="pc-k">8</span></label>
    <label>their EFE <input type="range" name="g" min="0.5" max="4" step="0.1" value="2"> <span class="pc-g">2.0</span></label>
  </div>
  <svg class="pc-tree" role="img" aria-label="A tree of sixteen plans with the posterior mass of each plan"></svg>
  <div class="pc-first">
    <span>q(u₁ = a)</span><div class="pc-row-track"><div class="pc-bar-a"></div></div><span class="pc-val-a"></span>
    <span>q(u₁ = b)</span><div class="pc-row-track"><div class="pc-bar-b"></div></div><span class="pc-val-b"></span>
  </div>
  <p class="pc-readout" aria-live="polite"></p>
  <figcaption>Each path from the root to a leaf is a plan of four actions. Hover a leaf to see its actions. The bars at the bottom are the mass on the first action, which is what the agent executes.</figcaption>
</figure>

<script type="module" src="/planning-correction/widget.js"></script>

## Where the spread comes from

The spread comes from the entropy term that every free energy has. Over a finite set of options with fixed costs $$\ell(a)$$,

$$
\min_q \sum_a q(a)\big(\log q(a) + \ell(a)\big) \quad\text{gives}\quad q(a) \propto e^{-\ell(a)},
$$

because the negative entropy rewards spreading mass. Remove that term and $$\sum_a q(a)\,\ell(a)$$ is linear in $$q$$, so it is minimized by putting all the mass on the cheapest option. That's an argmin. In the TMLR objective the costs move with $$q$$, which is why you get a fixed point instead of a closed form, but the spread has the same source: the term $$\log q(\mathbf{u})$$ in the free energy.

Lázaro-Gredilla et al. use exactly this. They write the posterior step by step, with a state-conditioned policy $$q(u_t \mid x_{t-1})$$, and add the entropy of that policy back to the free energy. It cancels the $$-\mathrm{H}_q[u_t \mid x_{t-1}]$$ inside the free energy, the objective becomes linear in the policy, and the optimal policy in each state puts all its mass on the best action. Their point is that this is the difference between inference and planning: inference averages over your own actions like over any other unknown, and planning picks them.

## Plugging in the EFE

This is the part I should have spelled out in the paper. The correction doesn't care what the cost is. In $$F_{\text{EFE}}$$ the EFE corrections and the planning correction sit side by side, and once the policy entropy cancels, each action in each state is scored by the same three things that weigh a plan in the TMLR fixed point: its action prior, the EFE, and the complexity, counted from that action to the end of the horizon. Call that score $$\ell(u)$$, as in the toy example above. With the correction, the policy in each state puts all its mass on the action with the lowest $$\ell$$. Without it, you get the softmax of the same $$\ell$$. In the tree above, switch the correction on: all the mass moves onto the single plan with EFE 1, and the agent's first action flips to $$b$$.

It also fixes the example above, and it does so at every step. Without the correction, the value of a state is a soft minimum $$-\log \sum_u e^{-\ell(u)}$$ over its actions, which is lower when a state has many acceptable actions. That's the same problem as in the tree, one step deeper. With the correction the value of a state is the cost of its best action, which is the dynamic programming recursion with the EFE where a reward would normally be. In the message-passing scheme from the paper, this shows up as the backward message taking a max over actions instead of a sum. Active inference often sharpens the softmax over plans with a precision $$\gamma$$, as in $$q(\mathbf{u}) \propto \exp(-\gamma G(\mathbf{u}))$$ ([Friston et al., 2015](https://doi.org/10.1080/17588928.2015.1020053)). As $$\gamma \to \infty$$ that softmax also becomes an argmin. The planning correction gets the argmin from the objective itself, without a precision parameter.

## A few caveats

The tree has deterministic transitions, so "best action in every state" is the same as "first action of the best plan", which is the MAP I asked for above. With stochastic transitions the agent can't know which state it will be in, so the posterior over complete plans $$q(\mathbf{u})$$ spreads over several plans, because different states call for different actions. The policy can still put all its mass on one action in each state. Each action is then scored by the average cost over the states it can lead to, but only if the posterior transitions $$q(x_t \mid x_{t-1}, \theta, u_t)$$ equal the model's. If they are free, the posterior leans toward the transitions that turn out well, and the agent becomes optimistic. That deserves its own post.

The argmin is also a statement about one coordinate. $$F_{\text{EFE}}$$ is linear in the policy when the rest of the posterior is held fixed: the transition beliefs, the observation beliefs and the conditional parameter beliefs that give the novelty term. Clamping the parameter belief during planning, as in the paper, fixes only the marginal $$q(\theta)$$, and the conditional beliefs stay free, which is where the drive to learn comes from. The joint problem over all of these is still a fixed point, and the opposing signs of the corrections can make it a saddle. In the message passing, any deterministic policy satisfies the fixed-point condition, and it's the damped updates from uniform channels that move the policy toward the cheapest actions.
