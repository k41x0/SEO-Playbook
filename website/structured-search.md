# SP-028 Phase 5 — Public Search candidate

The legacy production build and search engine remain the control. The candidate uses public-only inputs and three independently compressed indexes loaded on demand: resource, explanatory passage, and reference. No private GCR/Maps, external inference, backend, overlay, or new runtime dependencies.

## Build and review

Use the locked website Node environment from website/. Generate and byte-check Phase 4, build the existing website, run validate-granular-knowledge.mjs and independent Draft 2020-12 schema validation (see knowledge-search workflow), then run node generate-structured-search.mjs and node generate-structured-search.mjs --check. The generator revalidates the granular artifacts against final HTML and current revision. It writes a candidate search page and assets in ignored dist/, not a deployed or committed index. Run SP028_CANDIDATE=1 npm run validate and node assure-structured-search.mjs. A standard npm run build restores the legacy page. The explicit candidate route is the existing /search/ utility in this build; no separate public overlay.

## Ranking and scope

- Document scoring preserves field weights, k1, b, baseline tokenizer, title phrase boost, exact ID priority, Arc filtering and 20-result pages. Parity is measured on identical corrected inputs. Technical compounds are separately retained and break exact score ties; explicit quoted phrases require contiguous tokens within a field. No aggressive stemming.
- Passage mode ranks explanatory passages with heading context and groups by resource, retaining the best ranked passage and actual section anchor. Navigation and reference passages remain in granular representation but are excluded from explanatory passage ranking. Citation source IDs are linked to the References directory; not asserted claim support.
- Reference mode ranks reviewed source identities separately, supports source ID and Arc filters using cited/linked resource context, links to stable References anchors. It does not equate a contextual link with a verified citation.
- Prefix and bounded adjacent-transposition typo suggestions are offered only after no lexical results. Technical identifiers and short terms are protected. Highlighting uses source-string offsets and DOM text nodes, not HTML injection.
- Index files, their hashes and granular/reference snapshot IDs are recorded in structured-search-manifest.json. Generation and candidate byte check are deterministic; browser transport lazily uses gzip with JSON fallback.

## Acceptance

Automated parity, exact ID coverage, representative integration/browser checks and microbenchmark are functional evidence, not independent relevance judgments. The approved 100 judged queries, MRR/nDCG/Recall comparison, controlled browser latency and transfer budget review are still required before changing the production default. Related-resource discovery and advanced ranking optimization remain separate candidate work. No deployment, private enrichment, baseline evaluation or canonical cutover.

## Compact transport and discovery

Lossless delta-varint posting codec competes with original JSON by measured gzip size; the smaller transport wins per scope, with complete posting equivalence checked. Vocabulary and exact keys can be reconstructed; packed postings decode lazily. A separate discovery bundle supports debounced live prefix completion with native keyboard-accessible buttons and explicit editorial related-Chapter links extracted from final authored body/related-section hyperlinks. No generated private graph. The legacy production build remains the control pending evaluation.

The frozen evaluation/search-judgments.json contains the initial 100 scope-based judgments. `node evaluate-structured-search.mjs` reports MRR@10, nDCG@10 and Recall@20 on sparse qrels, per category, exact targets, section-heading hits and actual suggestion-assisted outcomes. Reference baseline is unavailable. `node measure-structured-search.mjs` measures matched cold and warm resource queries on the same throttled Chromium runner and separately measures passage/reference scopes and JSON fallback. No independent human assessor, exhaustive judgments or field latency is implied.
