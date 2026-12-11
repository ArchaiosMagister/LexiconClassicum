# Latin phraseology pilot — 2026-12-11

## Scope and provenance

Independent branch, based on Lexicon Classicum 1.0.0 `1b675d14d7f633f537ee0174e5fd812d15330d7f`. Scrinium source `68babcafd6c059ad890a699433407be003f96cea`. The six files in experimental/phraseology inherited from Scrinium retain identical Git blob hashes (see audit JSON); no dictionary, PAU corpus, private resource or exam bank is copied. The tests retain only recognizer/selection/format tests, not the Scrinium Gaffiot storage or corpus scanner. The original catalogue is not certified by this transfer.

- 214 phrases (205 provisional, 9 checked in context), 142 names (127 provisional, 15 checked in context). 120 old automatic / 94 suggestion phrases; the new facade always uses suggest-only for every item, including names. 657 explicit patterns, 652 distinct after Latin folding; one collision across IDs (non modo), four intra-ID repetitions.
- Preserve original ID, aliases, pattern order, source locator, context and case paradigms. The 127 unsourced names need an individual locator. Do not mistake catalogue inclusion or a prior contextual check for universal certification.
- Resolve phrase:non-solum / phrase:non-modo only by explicit editorial decision and identity migration; do not merge on identical meaning or folded surface.
- Audit categories politica/política and the two competing meanings of temporal post/ante, Roman abbreviated names, syntactic boundary cases and lexical homographs. No automatic promotion.

## API (isolated; no production import)

Use createLatinPhraseology({phraseData,nameData}) from experimental/phraseology/lexicon-phraseology.mjs with the two local JSON resources. No network, app-to-app request or storage. The existing Lexicon Core is injected via analyzeMany; no duplicate morphological engine. The original Latin recognizer stays unchanged, including enclitics, compatible cases, inversion and discontinuities.

- entry(id), lookup(query): exact ID, canonical lemma or complete attested surface; all matches and ambiguity preserved. Source evidence and review status remain visible. No substring match or silent choice.
- detect(text): surface candidates only, with protected ranges, always suggest-only.
- openDocument({documentId,revision,text,core?,protectedRanges?}): optional local analysis in batches <=500 unique normalized Latin words; exclude abbreviations and protected ranges. Verify exact alignment and preserve candidates/readings; never choose a homograph or use a decomposed lemma. Core failure degrades to surface proposals, not empty confident morphology. No dictionary call.
- Document session: detect, contextAt, plan, vocabularyPlan, accept, groupManual, edit, separate, evidence, snapshot, restore, close. Snapshot is tied to exact document ID, revision and text. Contextual gloss edits are local decisions, never global corrections. Existing manual IDs derived from spelling are only local, not durable global identities. Do not sync these snapshots in the common correction file (they include full text).
- The borrowed projectVocabularyGroups groups by identity and rendered variant, preserves differing translations and disjoint occurrences. The Gaffiot-specific controller is retained as reference but not exposed through the pilot.
- Only Spanish glosses and Latin formatting at this stage. Greek needs its own tokenizer/orthography (breathings, accents, iota subscript, elision, crasis, particles), pattern constraints, source-backed catalogue, and tests; never apply Latin i/j or u/v folding to Greek.
- Tests: node --test tests/phraseology/*.test.mjs. The root check workflow runs node --test. No version bump, package allowlist change, service worker change, production facade change, or release.

## Integration gates

1. Confirm the new canonical identity API after Codex pushes; add stable mappings between inherited phrase/name IDs and common lexical IDs. No folded-spelling merge. Separate lexical identity, sense, source evidence, surface realization, occurrence, and document-specific choice.
2. Add language-specific adapter for explicit teacher selection; add per-language Spanish/Valencian glosses without overwriting existing Spanish and without silently translating. Decouple Latin-specific formatting from language-independent selection controller before Greek port.
3. Validate context on independently sourced attestations; then expose exact dictionary lookup and occurrence suggestions in Lexicon; package local catalogue and module under explicit version and asset hashes only after acceptance. No runtime cross-app dependency.
4. Only after explicit authorization, adapt Scrinium and Generador to the versioned distribution. Preserve old text/IDs and contextual state; do not modify PAU or banks.
5. For correction sync, use a separate event/revision model, not the local document snapshots. Inspect existing Dropbox three-way reconciliation before implementation.
