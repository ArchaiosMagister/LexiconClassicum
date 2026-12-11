# Paradigm consistency, dative bridges and source notation — 2026-12-11

Experimental branch only. Qualified revision: `0f15ed208a67b5058540ae24ae6d12a6151f1848`.

## Effective morphology and paradigms

The effective view derives from the exact native paradigm; the original and generated views remain available separately. No native tags or source IDs are rewritten. For Collatinus 18556 (quidam), 39 native readings become 43 effective readings, with five correction records. For Eulexis 91725 (τριήρης), 26 native readings become 27 effective readings. LC-GRC-0001 adds the Attic feminine plural accusative τριήρεις, preserving the original tag and source location (shard 15, line 6785). Pagination in three-row pages emits the supplement exactly once, and only after the complete source inventory is established.

The search display consumes normalized analysis, including editorial labels, while the raw analysis method stays intact. The catalogue and reverse display normalize the exact Cyrillic breve glyph of 2,076 native Latin heads, preserving raw forms, fingerprints and identities. Older separately installed core interfaces fall back to the original view rather than claiming editorial coverage. The complete production UI still needs browser qualification.

## Dative bridge

The independent 18-fixture corpus was frozen at 14c0bae077fd3b4e01bd2a08c22b77efc5cc7445 before implementing the rule: 1/11 positive objectives and 7/7 abstentions. Final real-engine result: 11/11 positives and 7/7 abstentions. A single nominal dative between the noun and an adjective from the restricted exact-identity set (idoneus, utilis, similis, gratus, opportunus) can support a contextual proposal without forcing the grammatical attachment. Original cases, numbers, tags and possible competing analyses remain available.

LC-LA-0005 documents neuter gender in the plural of native locum 12687, only with exact source fingerprint, model, source grammar and plural tags; no blanket change of singular, no merger with locus. This also resolves a pre-existing classical objective. References: Allen and Greenough, §§106.b, 383–385 (https://grammars.alpheios.net/allen-greenough/noun-declensions.htm and https://grammars.alpheios.net/allen-greenough/caseuses.htm).

## Native citations and Gaffiot

Verified 81,981 native identities and 72,163 dictionary entries. Of the original 2,469 incomplete school citations, 209 identities still have a supported review proposal and 2,260 remain without a proposal. Of the 2,127 residual present/perfect-without-supine-evidence cases, 2,106 have no explicit native omission marker and 21 contain a dash. Among the corresponding strict dictionary matches (1,861 entry matches, not distinct native identities), 1,259 show only an infinitive-shaped leading descriptor. The expanded printed-notation rules and consecutive descriptor support passed tests but did not yield any additional qualified real identity. No missing supine or perfect has been inferred from absence. No source data or correction writes.

The diagnostic records expose native contradictions, e.g. ambigo with an automatically generated ambigavi versus the native printed grammar ending igi, actum. This is a separate next-stage audit: distinguish generated regular fallback from attested or printed principal parts, corroborate with the exact dictionary head and independent sources, and correct only unambiguous findings. A dash may belong to another principal part and is not sufficient by itself. Retain the strict separation between proposed and confirmed school citations.

## Qualification

- Core: 585/585 tests, [run 48854226618](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48854226618).
- Real contextual evaluation: 434/448 positive objectives across 14 corpora and 362 fixtures; 85/96 negative controls abstained, 10 produced hints, 1 unavailable. 12 uncovered positive objectives and 2 unavailable. Zero automatic confirmations. [Run 48854226720](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48854226720).
- Experimental context panel: Chromium and WebKit passed, [run 48854226617](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48854226617).
- Required vocabulary: 181,448 indexed identities and 416 snapshot rows; no automatic confirmations, [run 48854226555](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48854226555).
- Real Gaffiot/native cross-check: [run 48854226454](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48854226454).
- Machine-readable audit: [paradigm-dative-source-20261211.json](audits/paradigm-dative-source-20261211.json).

No production publication, merge, other-repository changes or private Codex revision changes. Private Bailly and Morpheus remain unavailable. Continue the native principal-part contradiction audit, the remaining context cases and the full UI qualification before packaging and integration.
