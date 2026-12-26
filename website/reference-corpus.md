# Reference Corpus — SP-027

The Reference Corpus represents source identity and resource-level reference context from public SEO Playbook Markdown. It is not a new knowledge taxonomy, a source-monitoring system or a claim-verification database.

## Generate and verify

From `website/` using the repository-supported locked Node/npm environment:

```sh
npm ci --no-audit --no-fund
node --test reference-corpus.test.mjs
node generate-reference-corpus.mjs --require-ready
node generate-reference-corpus.mjs --check --require-ready
```

Generation writes the complete review candidate to ignored `evidence/reference-corpus/` (corpus JSON, review JSON, local noindex preview). `--require-ready` blocks unresolved formal citations, orphan mappings, unknown source identities, changed unreviewed titles and stale non-citation review. No external network access is used by extraction.

## Authority and identity

- Public Markdown owns original citation text, numbering, dates, versions and qualifications. The checked-in registry owns persistent source IDs and reviewed document/locator identities. Optional metadata not established by the authored citation is not invented. Attribution strings are preserved as cited, not automatically reclassified as author or publisher.
- Review run 51536624311 screened 612 exact URL candidates (602 formal and ten contextual-only) across 173 resources. Nineteen explicitly reviewed alternate locators are grouped under their source identity; all original cited URLs/fragments and title variants are retained. Nine contextual-only URLs are examples, a technical identifier or parser autolink of a hostname illustration, not sources. The Google Search Status Dashboard is an identified contextual source. Distinct source records are not necessarily distinct intellectual works or editions; matching titles without sufficient equivalence evidence remain separate.
- A numbered/footnote reference can contain multiple external and internal targets. Exact link locators, local numbers, namespace, original entry, resource revision and observed access date remain available. Contextual external links do not assert evidence support. The three relevance-grade arrays in Chapter 04.12 have exact revision-bound non-citation dispositions.
- Numbered reference IDs use stable resource/local entry identity and exact URL occurrence order; changing citation number/target requires reconciliation. Unnumbered and contextual locator IDs remain derived. The complete review inventory is bound to public source revisions and the source registry review snapshot.
- Citation resolution is structural, not proof of claim entailment, source availability, or freshness. Source identity review does not establish live redirect/edition equivalence. Passage-level citation occurrence integration belongs to SP-028.

## Release boundary

Use the manually dispatched Maintenance workflow (`reference-corpus` scope) for generation, integrity, regression and byte reproducibility; Deployment independently enforces the publication gate. Before integrating citation-changing editorial work, reconcile added or removed exact locators, observed title variants and revision-bound marker exclusions in the same change set. Keep existing source IDs and historical review provenance; do not promote examples to source identities or auto-approve unknown titles. When permitted, generate the review candidate without `--require-ready` to inspect outstanding issues, then use the required readiness gate. A blocked gate reports its resource issues and source identity queue. Public presentation/build integration is separate and requires the reviewed corpus, supporting-page indexability and rendered/accessibility acceptance. No private inputs, external source full text, source monitoring or ranking guarantee.

## Public presentation and exports

The reviewed corpus is the sole generated input to `/references/`, an eligible supporting resource outside the knowledge inventory. The build emits source/mapping artifacts, a manifest and the JSON schema under `dist/assets/`. Static source links and native expandable citing-resource/alternate links work without JavaScript. The Reference Explorer uses progressive-enhancement facets (Arc, citing resource, source type and primary/alternate website), alphabetical and formal citing-resource-count sorting, and stable source permalinks. There is no local text search; global search remains independently owned by SP-028. Publication validation regenerates and byte-compares artifacts and checks every rendered source and resource link. No private input or new runtime dependency is introduced.

### Reference Explorer presentation metadata

The type registry in `lib/reference-source-types.mjs` is a presentation-only initial classification pass over the public source registry, bound to exact source ID, title and primary locator. Assignments use identifiable documentation collections, research/preprint locators and explicit bibliographic/technical document identities; they do not establish source quality, peer review, freshness or claim support. Ambiguous records and changed titles/locators stay Unclassified until separately reviewed. Do not infer publisher from hostname, source type from DOI alone, or citation authority from use counts. Formal-use sorting counts distinct formally citing resources, not raw citations or authority. The Reference Corpus schema, exports and source identities are unchanged. All sources remain present in static alphabetical HTML; filtering and alternative ordering move existing DOM entries rather than duplicating or generating content. A direct source fragment resets conflicting filters to reveal its entry. Keep classification maintenance separate from source identity review.
