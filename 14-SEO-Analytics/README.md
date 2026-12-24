# Domain 14 — SEO Analytics

**Status:** Approved ten-topic architecture; Topics 14.1–14.10 are integrated as initial researched drafts. A comprehensive repository-level editorial, source-claim, and semantic-overlap audit across all ten topics has been completed, and scoped corrections were integrated through PR #54. A separate Domain 01.4 handoff cleanup was integrated through PR #55. These reviews improve corpus consistency but do not constitute independent human peer review or exhaustive claim-to-source certification.  
**Domain role:** General SEO performance measurement, analytics, interpretation, diagnosis, attribution, reporting, and evaluation.

## Domain Purpose

Domain 14 explains how to design reliable SEO measurement, collect and interpret organic-search performance evidence, diagnose changes, evaluate outcomes, and communicate findings for informed decisions.

It connects the outputs of specialist SEO disciplines to observable search, website, and business outcomes. Its focus is the measurement and interpretation layer—not the implementation of every activity being measured and not the internal evaluation systems of search providers.

## Primary Questions

- What should be measured to understand SEO performance and why?
- Which data sources can answer a given question, and what are their definitions and limitations?
- How should search performance and post-click organic activity be analyzed without conflating different datasets?
- How can performance be segmented, compared over time, and benchmarked responsibly?
- How should changes, anomalies, and possible causes be investigated?
- How can organic-search activity be connected to conversions and business outcomes without overstating attribution or causality?
- How should SEO evidence be reported and used to evaluate interventions?

## Scope and Ownership

### What Domain 14 owns

- SEO measurement principles and measurement-system design.
- Advanced SEO metrics, KPI frameworks, measurement objectives, and operational definitions.
- SEO analytics data sources, instrumentation concepts, data validation, data quality, and measurement reliability.
- Search Console-based analysis of observed search performance.
- Organic traffic and post-click user-behavior analysis using web analytics data.
- Performance segmentation, temporal analysis, comparisons, and context-aware benchmarking.
- Cross-domain SEO performance diagnosis and anomaly investigation.
- Organic conversion measurement, attribution interpretation, and business-impact analysis.
- SEO reporting, dashboards, data visualization, and communication of evidence.
- Evaluation of website-owner SEO interventions, including baselines, experiments, causal reasoning, and uncertainty.

### What Domain 14 does not own

| Related domain | Canonical ownership | Boundary with Domain 14 |
|---|---|---|
| [01 — SEO Fundamentals](../01-SEO-Fundamentals/README.md) | Foundational SEO concepts, visibility, objectives, and introductory value/metric literacy | Domain 01 introduces why SEO is measured and foundational distinctions; Domain 14 develops operational and advanced measurement methods. |
| [02 — Search Engine Fundamentals](../02-Search-Engine-Fundamentals/README.md) | Search-engine architecture and pipeline | Domain 02 explains provider-side processes; Domain 14 analyzes publisher-observable data and outcomes without claiming access to internal systems. |
| [03 — Search Engine Algorithms](../03-Search-Engine-Algorithms/README.md) | Ranking systems, search-quality evaluation, and provider-side ranking experiments | Domain 03 owns evaluation of search systems; Domain 14 owns measurement and evaluation of website-owner SEO performance and interventions. |
| [04 — Information Retrieval](../04-Information-Retrieval/README.md) | Formal retrieval models, relevance assessment, and IR effectiveness metrics | Domain 04 owns formal retrieval effectiveness measures; Domain 14 owns SEO and website performance measurement. |
| [05 — Keyword & Search Intent](../05-Keyword-and-Search-Intent/README.md) | Query research, search-demand estimation, intent analysis, clustering, and keyword prioritization | Domain 05 researches query opportunities and interprets research datasets; Domain 14 analyzes ongoing observed search performance. |
| [06 — SERP & Search Features](../06-SERP-and-Search-Features/README.md) | Search-result presentation and feature mechanics | Domain 06 explains what appears on search surfaces; Domain 14 measures only the visibility and interactions that available data sources expose. |
| [07 — On-Page SEO](../07-On-Page-SEO/README.md) | Page-level optimization and implementation | Domain 07 owns optimization methods; Domain 14 evaluates observed outcomes and avoids assuming that temporal change proves causation. |
| [08 — Content SEO](../08-Content-SEO/README.md) | Editorial strategy, production, quality assurance, audits, and content lifecycle | Domain 08 owns editorial/content-quality evaluation; Domain 14 owns organic-performance measurement of content assets. |
| [09 — Semantic SEO](../09-Semantic-SEO/README.md) | Entity models, semantic relationships, topical models, and semantic information architecture | Domain 09 owns semantic modeling; Domain 14 may use established models as analytical dimensions where data supports them. |
| [10 — Technical SEO](../10-Technical-SEO/README.md) | Technical implementation, crawling/indexability diagnostics, Core Web Vitals, server logs, technical monitoring, and QA | Domain 10 owns technical measurement and diagnosis; Domain 14 may use its findings as inputs to organic-performance diagnosis but does not reproduce technical audit methods. |
| [11 — Internal Linking](../11-Internal-Linking/README.md) | Internal-link architecture, strategy, auditing, and maintenance | Domain 11 owns link-graph and internal-link analysis; Domain 14 evaluates relevant SEO outcomes of linking interventions. |
| [12 — Off-Page SEO](../12-Off-Page-SEO/README.md) | External references, link acquisition, digital PR, backlink evaluation, and off-site reputation | Domain 12 owns activity-specific off-page evaluation; Domain 14 analyzes broader organic and business outcomes using appropriate evidence. |
| [13 — International & Local SEO](../13-International-and-Local-SEO/README.md) | Geographic, language, regional, and local-search strategy | Domain 13 owns market and local strategy; Domain 14 owns general measurement methods applied to geographic, language, and location segments. |
| Domain 16 — AI & Search Evolution | AI-driven search systems, experiences, and broader search evolution | Domain 16 owns the explanation of emerging search systems and experiences; Domain 14 owns measurement methods for observable visibility, referral, and outcome data where reliable evidence is available. |
| Domain 17 — k41-version | Experimental SEO tactics and unconventional strategy investigations | Domain 17 owns the experimental tactic or strategy being investigated; Domain 14 explains measurement design and evaluation principles where relevant. |

### Canonical Boundary Rules

1. **Measurement is not implementation.** The domain that owns an SEO activity retains its implementation, audit, and specialist diagnostic methods. Domain 14 owns the general measurement and interpretation of outcomes.
2. **Research data is not ongoing performance data.** Domain 05 retains keyword research, estimated demand, and opportunity assessment. Domain 14 analyzes observed performance reported by operational analytics sources.
3. **Search performance is not post-click behavior.** Search Console and web analytics datasets have different collection systems, definitions, dimensions, and limitations. They must not be treated as interchangeable or expected to reconcile exactly.
4. **Publisher-observable outcomes are not provider-internal evaluation.** Domain 14 does not claim access to ranking-system internals, provider experiments, or complete search-result exposure.
5. **Technical metrics retain their technical owner.** Core Web Vitals, server-log interpretation, crawl diagnostics, and technical audits remain in Domain 10. Domain 14 may use relevant findings as diagnostic context.
6. **Activity-specific audits remain with specialist domains.** Editorial quality audits, internal-link audits, backlink profile evaluation, and local strategy reviews remain with their existing owners.
7. **Attribution is not causation.** Attribution models allocate observed credit under explicit assumptions; they do not independently prove that SEO caused an outcome.
8. **A before-and-after change is not automatically an experiment.** Seasonality, query mix, SERP changes, market demand, technical changes, and other confounders must be considered before making causal claims.
9. **Tool documentation is subordinate to durable concepts.** Product interfaces and vendor-specific workflows may be explained when useful, but the domain's core architecture remains platform-aware and concept-led rather than tied to one analytics vendor.
10. **Measure only what can be observed and defined.** Where a platform does not expose a metric or its definition is unstable or incomplete, document the limitation rather than inventing a proxy and presenting it as equivalent.

## Domain Structure

The approved initial architecture contains ten topics in four learning groups. Topics are created individually; no empty topic stubs are maintained.

### Group A — SEO Analytics Foundations

| Topic | Title | Primary explanatory responsibility |
|---|---|---|
| 14.1 | [SEO Analytics Fundamentals and Measurement Principles](14.1-SEO-Analytics-Fundamentals-and-Measurement-Principles.md) | Defines SEO analytics, measurement objectives, measurement principles, analytical scope, and the distinction between measurement, analysis, diagnosis, and evaluation. The current draft has undergone an editorial, source-claim, and boundary review to the scope recorded in the development change. |
| 14.2 | [SEO Metrics, KPIs, and Measurement Frameworks](14.2-SEO-Metrics-KPIs-and-Measurement-Frameworks.md) | Defines metric and indicator vocabulary; explains operational metric specifications, metric families, derived rates, KPI selection, indicator roles, and objective-to-measurement frameworks. Integrated as an initial researched draft. |
| 14.3 | [SEO Analytics Data Sources, Instrumentation, and Data Quality](14.3-SEO-Analytics-Data-Sources-Instrumentation-and-Data-Quality.md) | Explains analytics data-source roles, instrumentation concepts, collection and configuration considerations, validation, data quality, discrepancies, sampling, governance, and reliability. Integrated as an initial researched draft. |

### Group B — Organic Search Performance Analysis

| Topic | Title | Primary explanatory responsibility |
|---|---|---|
| 14.4 | [Google Search Console and Search Performance Analysis](14.4-Google-Search-Console-and-Search-Performance-Analysis.md) | Explains Search Console performance data, query/page/device/country dimensions, impressions, clicks, CTR, position, aggregation, report interpretation, extraction methods, and product-specific data limitations. Integrated as an initial researched draft. |
| 14.5 | [Organic Traffic Analytics and User Behavior Analysis](14.5-Organic-Traffic-Analytics-and-User-Behavior-Analysis.md) | Explains organic acquisition and post-click behavior using web analytics data, including landing pages, sessions/users, engagement, event observations, and interpretation limits. Integrated as an initial researched draft. |
| 14.6 | [SEO Performance Segmentation, Trend Analysis, and Benchmarking](14.6-SEO-Performance-Segmentation-Trend-Analysis-and-Benchmarking.md) | Explains analytical segmentation, time-series and period comparisons, cohort/group analysis where appropriate, seasonality, and responsible benchmarking. Integrated as an initial researched draft. |

### Group C — SEO Diagnosis and Business Impact

| Topic | Title | Primary explanatory responsibility |
|---|---|---|
| 14.7 | [SEO Performance Diagnosis and Anomaly Analysis](14.7-SEO-Performance-Diagnosis-and-Anomaly-Analysis.md) | Explains systematic investigation of performance changes and anomalies, hypothesis generation, evidence triangulation, contributing factors, and cross-domain diagnostic handoffs. Integrated as an initial researched draft. |
| 14.8 | [SEO Attribution, Conversion Measurement, and Business Impact](14.8-SEO-Attribution-Conversion-Measurement-and-Business-Impact.md) | Explains conversion measurement, attribution models and assumptions, organic contribution, revenue/value analysis, business outcomes, and the limits of causal interpretation. Integrated as an initial researched draft. |

### Group D — SEO Reporting and Performance Evaluation

| Topic | Title | Primary explanatory responsibility |
|---|---|---|
| 14.9 | [SEO Reporting, Dashboards, and Data Visualization](14.9-SEO-Reporting-Dashboards-and-Data-Visualization.md) | Explains reporting objectives, audience-oriented reporting, dashboard design, visualization choices, metric context, narrative, accessibility, and communication of uncertainty. Integrated as an initial researched draft. |
| 14.10 | [SEO Measurement, Experimentation, and Causal Evaluation](14.10-SEO-Measurement-Experimentation-and-Causal-Evaluation.md) | Explains causal questions, counterfactual reasoning, randomized and quasi-experimental designs, SEO-specific testing constraints, experiment integrity, and uncertainty in evaluating website-owner interventions. Integrated as an initial researched draft. |

## Topic Dependencies and Learning Relationships

These are conceptual dependencies, not a mandatory linear reading sequence.

| Topic | Main dependencies | Enables |
|---|---|---|
| 14.1 | Foundational SEO objectives and visibility concepts from Domain 01 | Shared measurement vocabulary and scope for all Domain 14 topics |
| 14.2 | 14.1; foundational metric and KPI distinctions from Domain 01 | Metric selection and evaluation across 14.4–14.10 |
| 14.3 | 14.1; relevant technical/instrumentation context from Domain 10 | Trustworthy interpretation of data in 14.4–14.5 |
| 14.4 | 14.2–14.3; keyword/query context from Domain 05; SERP context from Domain 06 | Search-performance analysis, segmentation, and diagnosis |
| 14.5 | 14.2–14.3; landing-page/content and technical context from Domains 07–10 | Post-click analysis, segmentation, conversion analysis, and diagnosis |
| 14.6 | 14.4–14.5 | Comparative analysis, diagnosis, reporting, and prioritization |
| 14.7 | 14.4–14.6; relevant evidence from Domains 03–13 | Evidence-led performance investigation and evaluation |
| 14.8 | 14.2, 14.5–14.6; business objectives from Domain 01 | Business-oriented reporting and intervention evaluation |
| 14.9 | 14.2, 14.6, 14.8 | Decision-oriented communication of SEO evidence |
| 14.10 | Measurement principles from 14.1–14.9 as applicable; evaluation boundary with Domain 03 and experimental strategy boundary with Domain 17 | More defensible evaluation of SEO interventions and their limits |

## Cross-Domain Integration

Domain 14 is the general measurement and interpretation layer connecting specialist SEO disciplines to observed outcomes.

| Upstream context | Domain 14 uses | Domain 14 contributes |
|---|---|---|
| Domain 01 — SEO Fundamentals | Objectives, foundational visibility concepts, and value distinctions | Operational measurement frameworks and evaluation |
| Domain 03 — Search Engine Algorithms | Publicly documented ranking-system context and timing of known changes | Website-level performance observations; not provider-internal evaluation |
| Domain 05 — Keyword & Search Intent | Research outputs, query groups, intent classifications, and opportunity context | Ongoing observed query and landing-page performance |
| Domain 06 — SERP & Search Features | Search-result formats and known presentation changes | Analysis of measurable visibility and interaction changes |
| Domains 07–08 — On-Page and Content SEO | Page/content changes and editorial context | Performance evaluation of affected pages and content groups |
| Domain 09 — Semantic SEO | Existing entity/topic models where meaningful | Performance segmentation using those models when data supports them |
| Domain 10 — Technical SEO | Technical diagnostics and implementation changes | Organic-performance context and outcome evaluation |
| Domain 11 — Internal Linking | Link-architecture changes and audit findings | Evaluation of related page/organic outcomes |
| Domain 12 — Off-Page SEO | Link, PR, and off-site activity context | Broader organic and business outcome analysis |
| Domain 13 — International & Local SEO | Market, language, country, region, and location strategy | Comparable geographic and language-level measurement where data permits |
| Domain 16 — AI & Search Evolution | Emerging AI-driven search systems and experiences | Measurement of observable AI-search visibility, referral, and outcomes where data is exposed and reliable |

## Global Concept Registry

This Arc covers general advanced SEO analytics and reporting. The ten Chapters retain their respective measurement, diagnosis, reporting, and evaluation responsibilities.

## Development Sequence

Topics 14.1 and 14.2 establish the shared measurement vocabulary and KPI/metric design framework for subsequent topics. Each topic must be researched, sourced, and reviewed independently under the SEO-Playbook governance rules. Integration as a researched draft does not imply exhaustive claim verification or final editorial approval.

---

*This index defines the approved Domain 14 architecture and links only topic pages that exist. Topics 14.1–14.10 are integrated as initial researched drafts.*
