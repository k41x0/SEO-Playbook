# Reference Corpus — implementation candidate

The Reference Corpus represents public source identity and resource-level reference context, not another knowledge taxonomy or a claim-verification database. It reads the existing public website inventory (root, Arc hubs and Chapters) only; it does not access private systems or external source full text.

## Local generation (not a website release)

From `website/`, install the existing locked dependencies using the repository-supported Node/npm versions, then run:

```sh
npm ci --no-audit --no-fund
node --test reference-corpus.test.mjs
node generate-reference-corpus.mjs
node generate-reference-corpus.mjs --check
```

The generator writes `evidence/reference-corpus/corpus.json`, `review.json` and a static noindex `index.html` preview. The existing evidence directory is ignored and not a production build input. Nothing is added to dist, sitemap, footer, search index, or deployment. The source commit, content hash and Git blob are recorded for traceability. Repeat generation at the same source snapshot and compare bytes; dirty knowledge files are not equivalent to the named commit.

## Identity and reference rules

- `reference-source-registry.json` holds explicit persistent reviewed source IDs. The initial three identities are based on repeated exact citations in public Chapters 01.1, 07.1, 02.1 and 03.1; this is citation-identity review, not external verification. Access dates remain local to entries.
- Exact cited HTTP(S) URLs, including query and fragment, form **unreviewed URL candidates** unless explicitly assigned by the registry. Do not merge editions, paths, DOI equivalents or title variants by guess. Registry metadata may be added only from reviewed evidence; unknown metadata is omitted.
- A numbered or footnote entry can cite several external sources, internal resources or both. Preserve the original entry, local number, namespace, link locator, exact cited URL and observed access date. Internal targets do not mint external source IDs. Contextual external links are unreviewed evidence candidates, not proven citations.
- Citation marker audit checks local resolution, not claim support. Unresolved, ambiguous or unsupported formats remain in the review queue. Passage-level attribution and mapping identity reconciliation are later integration work.
- `reference_id` and unnumbered entry IDs are deterministic candidate locators; changes in source position or text may change them. Persistent reconciliation, full identity review, formal schema, full-corpus runtime validation, and rendered/indexability acceptance are required before publication.

## Acceptance gates

Review all candidate source identities and conflicting metadata; preserve every local citation and resolve all numbered/footnote markers without fabrication; verify complete approved inventory coverage and no orphan mappings; validate deterministic output, restricted-data exclusion, accessible crawlable HTML and supporting resource classification. Integrate the approved References page and machine-readable output into the normal website build only after those gates. No search ranking or factual certification claim is made.
