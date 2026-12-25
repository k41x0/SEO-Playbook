# SP-028 — Phase 4 granular knowledge representation

Public-derived candidate, independent of private atlas-seo. From website/ in the locked Node/npm environment:

- npm run knowledge:generate
- npm run knowledge:check
- node --test granular-knowledge.test.mjs

The offline generator uses the same Markdown AST and math normalization as the actual renderer and the accepted SP-027 Reference Corpus. It writes ignored evidence/granular-knowledge/ with a manifest, schema, routing and one shard per approved resource (root, Arcs and Chapters). It does not alter the search index, public build, release, private baseline or authored Markdown. No new dependencies.

Resource IDs are preserved. Section IDs hash resource ID + actual rendered heading anchor; the opening section has a null anchor and distinct identity. Passages group consecutive top-level AST blocks within the same section, prefer 120–250 words, soft maximum 350 words; oversize atomic blocks are retained, not split. Raw Markdown and searchable text are distinct. All top-level nodes are accounted for, including non-retrieval HTML, link definitions, separators and removed H1. Nested headings inside atomic blocks are not separate sections. Source locations use 1-based lines and half-open JavaScript UTF-16 offsets against original Markdown. Content hashes and occurrence discriminators identify passages; anchor/content changes may change derived identities. No overlap or cross-section merge.

SP-027 marker occurrences resolve to each exact reference mapping, including multi-target entries. Formal reference-entry links and contextual links remain distinct from citation occurrences; examples and technical identifiers retain dispositions. No claim entailment, inferred concept mapping, or external source verification. The manifest binds source commit/blob revisions, reference snapshot, implementation and schema hashes, artifact digests and coverage. Full regeneration is the correctness baseline; use per-resource hashes for later incremental reuse, not an assertion of incremental processing today. --check validates exact file inventory and bytes at the same commit. Single-writer generation stages a complete directory and preserves a recoverable prior directory on ordinary failure.

Phase 4 candidate integration does not authorize public artifact deployment or Phase 5 ranking changes. Full corpus execution, independent schema validation, rendered-anchor parity across all resources and fixture execution in the locked environment remain acceptance checks. Phase 5 consumes the public-derived shards only after these checks. Private ingestion/enrichment remains deferred under SP-028.

### Public-boundary remediation candidate

Full AST scan identified six authored blocks already carrying private registry identifiers. The branch removes only those internal identifiers and replaces the Arc 14 governance paragraph with its public scope summary. All heading anchors, citations and technical explanations remain intact. This candidate source correction is subject to owner review; original authority and private ownership records remain unchanged. The granular output continues to reject restricted patterns rather than omit technical blocks or weaken raw source integrity. Public source revisions change for the six affected resources; recheck source pins at private enrichment.
