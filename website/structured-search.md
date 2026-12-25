# SP-028 Phase 5 — Public Search candidate

The default website build now generates structured search; the legacy engine is retained as a non-production evaluation control. The candidate uses public-only inputs and three independently compressed indexes loaded on demand: resource, explanatory passage, and reference. No private GCR/Maps, external inference, backend, overlay, or new runtime dependencies.

## Build and review

Use the locked website Node environment from website/. Generate and byte-check Phase 4, build the existing website, run validate-granular-knowledge.mjs and independent Draft 2020-12 schema validation (see knowledge-search workflow), then run node generate-structured-search.mjs and node generate-structured-search.mjs --check. The generator revalidates the granular artifacts against final HTML and current revision. It writes a candidate search page and assets in ignored dist/, not a deployed or committed index. Run SP028_CANDIDATE=1 npm run validate and node assure-structured-search.mjs. A non-production `SP028_LEGACY=1 npm run build` generates the legacy control. The default build regenerates granular knowledge and validated search artifacts. The explicit candidate route is the existing /search/ utility in this build; no separate public overlay.

## Ranking and scope

- Document scoring preserves field weights, k1, b, baseline tokenizer, title phrase boost, exact ID priority, Arc filtering and 20-result pages. Parity is measured on identical corrected inputs. Technical compounds are separately retained and break exact score ties; explicit quoted phrases require contiguous tokens within a field. No aggressive stemming.
- Passage mode ranks explanatory passages with heading context and groups by resource, retaining the best ranked passage and actual section anchor. Navigation and reference passages remain in granular representation but are excluded from explanatory passage ranking. Citation source IDs are linked to the References directory; not asserted claim support.
- Reference mode ranks reviewed source identities separately, supports source ID and Arc filters using cited/linked resource context, links to stable References anchors. It does not equate a contextual link with a verified citation.
- Prefix and bounded adjacent-transposition typo suggestions are offered only after no lexical results. Technical identifiers and short terms are protected. Highlighting uses source-string offsets and DOM text nodes, not HTML injection.
- Index files, their hashes and granular/reference snapshot IDs are recorded in structured-search-manifest.json. Generation and candidate byte check are deterministic; browser transport lazily uses gzip with JSON fallback.

## Acceptance

Automated parity, exact ID coverage, representative integration/browser checks and microbenchmark are functional evidence, not independent relevance judgments. The 100-query fixture and paired latency suite gate integration. These are initial scope-based judgments and synthetic lab evidence, not independent pooled relevance or field performance; additional independent unseen evaluation remains necessary. Related-resource discovery is limited to observed editorial links, not inferred semantic equivalence. No deployment, private enrichment, baseline evaluation or canonical cutover.

## Compact transport and discovery

Lossless delta-varint posting codec competes with original JSON by measured gzip size; the smaller transport wins per scope, with complete posting equivalence checked. Vocabulary and exact keys can be reconstructed; packed postings decode lazily. A separate discovery bundle supports debounced live prefix completion with native keyboard-accessible buttons and explicit editorial related-Chapter links extracted from final authored body/related-section hyperlinks. No generated private graph. The legacy engine remains an explicit evaluation control.

The frozen evaluation/search-judgments.json contains the initial 100 scope-based judgments. `node evaluate-structured-search.mjs` reports MRR@10, nDCG@10 and Recall@20 on sparse qrels, per category, exact targets, section-heading hits and actual suggestion-assisted outcomes. Reference baseline is unavailable. `node measure-structured-search.mjs` measures matched cold and warm resource queries on the same throttled Chromium runner and separately measures passage/reference scopes and JSON fallback. No independent human assessor, exhaustive judgments or field latency is implied.

Default-build activation uses deterministic regeneration and byte-checks against the candidate. The manual website deployment workflow repeats granular/schema/search checks and browser interaction before release packaging. Provisional synthetic lab budgets: compressed resource <=130% of legacy, no codec size regression; cold resource median <=135% of legacy, warm <=max(150% of legacy, legacy +100ms), passage first load <=20s, reference <=3s at the documented 200kB/s, 150ms, CPU4 profile. These are engineering trade-off limits, not field SLAs.

Warm-query rendering uses the body-postings hit flag and a bounded original-offset snippet scan, stopping after the visible window instead of tokenizing entire documents. This preserves safe text rendering. The existing performance assurance script now recognizes structured scope and discovery transport names.
