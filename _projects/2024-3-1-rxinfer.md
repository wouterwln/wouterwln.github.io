---
layout: distill
title: RxInfer.jl
description: Reactive message passing for Bayesian inference in Julia
img: assets/img/projects/rxinfer-card.svg
importance: 1
category: work
related_publications: true
github: https://github.com/ReactiveBayes/RxInfer.jl
bibliography: 2024-4-14-graphppl.bib
---

## What is RxInfer.jl?

`RxInfer.jl` <d-cite key="bagaev2023rxinfer"></d-cite> is a Julia package for automated Bayesian inference on factor graphs. You write down a probabilistic model, and RxInfer runs inference on it by passing messages between the nodes of the graph. Because message passing is local and reactive, inference can run on streaming data and update as soon as a new observation arrives, which makes it a good fit for real-time signal processing and for agents that act while they learn. It is developed by [ReactiveBayes](https://github.com/ReactiveBayes); see [rxinfer.com](https://www.rxinfer.com).

## My part in it

I have been a core developer of the RxInfer ecosystem since 2023.

- **Model specification.** I built [`GraphPPL.jl`](/projects/2024-4-14-graphppl/) <d-cite key="nuijten_graphppljl_2024"></d-cite>, the language every RxInfer model is written in, and worked on its integration into RxInfer for the 3.0 release, including the `@initialization` macro, the migration guide from version 2, and documentation.
- **The inference engine.** In `RxInfer.jl` I added features such as `BenchmarkCallback` for profiling inference and `UnfactorizedData` for observations that should not be split into independent pieces. In [`ReactiveMP.jl`](https://github.com/ReactiveBayes/ReactiveMP.jl), the message passing engine underneath, I improved the numerical stability and memory use of the discrete transition rules that active inference agents rely on.
- **Distributions and graphs.** I contribute to [`ExponentialFamily.jl`](https://github.com/ReactiveBayes/ExponentialFamily.jl), which provides the distributions that messages are made of, and I wrote [`BipartiteFactorGraphs.jl`](https://github.com/ReactiveBayes/BipartiteFactorGraphs.jl), a graph data structure for factor graphs. In December 2026 I moved `GraphPPL.jl` onto it, which made model construction about 40% faster.

## Where I use it

RxInfer is the inference engine behind most of my research. Many of my active inference agents, including the [football tactics](/projects/2024-1-15-football-tactics/) project, are written as RxInfer models, and [`RxEnvironments.jl`](/projects/2023-9-18-rxenvironments/) was designed to plug into it.
