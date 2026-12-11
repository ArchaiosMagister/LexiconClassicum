# Contextual ambiguity and citation diagnostics — experimental (2026-12-11)

Start: `8e84f9ee0028df22301b85d1ed425a7286a959c0`. No release, host writes, changes to source identity, or automatic teacher confirmations.

## New frozen contrasts and contextual qualification

Two separate constructed corpora were committed before the corresponding recognizer adjustments. `context-ambiguity-corpus.json` contains 18 new intended-reading contrasts (14 targets, 10 explicit controls); `context-cum-corpus.json` contains 8 cases (10 targets, 2 controls), including ordinary prepositional uses and competing conjunctive constructions. These are not new classical attestations or an exhaustive human gold parse. The original targets have not been relabeled.

| Corpus | Positive coverage | Controls abstained | Control hints | Control unavailable |
|---|---:|---:|---:|---:|
| Original | 91/91 | 4 | 0 | 0 |
| Challenge | 97/107 | 5 | 3 | 0 |
| Tacitus/Demosthenes | 21/26 | 4 | 0 | 1 |
| Elision/hyperbaton contrasts | 21/21 | 11 | 0 | 0 |
| Ambiguity contrasts | 14/14 | 5 | 5 | 0 |
| Cum contrasts | 10/10 | 2 | 0 | 0 |

Total 192 fixtures; 254/269 annotated positive targets; 31/40 explicit controls abstained, 8 compatible but undesired hints and 1 unavailable. This is coverage, not accuracy. [Verified before/after runs and remaining targets](audits/context-ambiguity-20261211.json).

A verified non-article genitive can now be an intervening word between a multi-regime Greek preposition and a later nominal head with a compatible non-genitive case. Both adjacent and gapped hypotheses are retained; they are marked as competing heads, without declaring the genitive's dependency. This gains the Thucydides example διὰ χρόνου πλῆθος and two constructed positives, but also produces a competing gapped hypothesis for διὰ φόβου πόλεμον. That extra negative hint is counted explicitly. No ad hoc suppression by lexical phrase. The mixed-category native Latin rd reading of cum is accepted in extended mode, but a finite subjunctive within a bounded punctuation-free span is a reason to abstain unless the preceding adjective and following nominal provide compatible ablative evidence. It does not prove a conjunctive reading, and may withhold a genuine prepositional hypothesis in a subjunctive clause. Native r readings and original analyses remain unchanged.

## Confirmation coherence and browser

Context decisions retain all proposals. Shared exact occurrence endpoints cannot be confirmed simultaneously when native identities/tags differ or explicitly imposed cases, genders or numbers do not overlap. The special competing genitive-head proposals also cannot be confirmed together. The teacher must revoke an incompatible confirmed relation explicitly before choosing another. No silent replacement across scopes; ordinary explicit within-scope replacement remains. Compatible article/governor evidence may coexist. This is a conservative pairwise check, not a syntactic solver or a global morphological selection. Existing locally persisted incompatible choices are refused atomically on restore rather than silently altered; proposal identity keys of unaffected relations are unchanged.

The browser fixture now exercises actual IndexedDB persistence of the original elided anchor and separate full-form query, and the incompatibility warning/revocation in the panel. [Chromium/WebKit qualification 48830781881](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48830781881). Browser morphology in that fixture is synthetic; the separate corpus qualification uses the actual verified morphology engines. No physical iPad/iPhone validation claimed.

## Citation evidence and supplements

The complete native audit examines the 2,469 incomplete Latin school citations individually, using the same native identity and full generated paradigm. 2,207 have a present and perfect in the queried slots but no supine in -um, 110 have nominative/genitive evidence but gender not parsed, 145 lack at least one of the checked gender forms, 4 lack same-number nominative/genitive evidence, 1 has same-number evidence but requires format review (vis, plural genitive available), and 2 have special missing verbal slots. These categories are diagnostics, not assertions that an absent form cannot exist. Original full/short school formatter remains unchanged.

`citation-supplements.mjs` only proposes a dash when an explicit four-field native grammar ends in a dash and the two unique native first-person forms and original conjugation format agree exactly. For third-declension nouns it accepts an explicit whole terminal gender field (including a whole-field double-gender declaration), only with unique same-number forms matching the existing incomplete school citation. It rejects ambiguous variants, missing fields, proper-name abbreviations and cross-identity substitutions. A dash records a source omission, not philologically certified defectivity. All suggestions remain review candidates, no dictionary edits. The complete native qualification yielded 83 such proposals: 73 explicit supine-omission annotations and 10 explicit noun-gender supplements. 2,386 incomplete rows have no proposal under this deliberately narrow policy; all 2,469 remain unconfirmed. See [verified diagnostics and samples](audits/citation-diagnostics-20261211.json).

For Greek, broad single-tense/single-voice evidence is counted separately from the six strict first-person indicative parts; 12,529 of the 12,955 direct verbal identities with no strict parts nevertheless have other forms in at least one comparable slot. Singular/plural/dual nominative-genitive gaps are separate. No generated full lemma from a decomposition, no transformation of an infinitive or participle into a finite form. Morpheus and dictionary cross-checks remain a separate future local qualification, not a silent fallback.

Run `node scripts/qualify-citation-coverage.mjs /path/to/pinned/read-only/GeneradorExamenes` for aggregate native diagnostics. An optional third CLI argument writes a new private JSON review queue (exclusive create), including source readings and suggestions; keep it outside the repository and do not upload/distribute it. No output file is created by CI. The pinned host fixture is read only; no host files or private Gaffiot/Bailly dictionaries copied into this repository.

The full unit run [48831103638](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48831103638) at `7ea543645d4cf099d2ce671b566020c5af03e6f5` passed 540/540 tests. The native diagnostic/supplement qualification is [48831103406](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48831103406). Next: review the explicit supplements and the remaining unsupplemented entries; cross-check licensed local Gaffiot/Bailly and Morpheus, prepare a genuinely new classical corpus rather than only constructed contrasts, and test additional bounded clause structures. No new release or consumer integration.
