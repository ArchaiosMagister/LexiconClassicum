# Contextual attributive constructions and Latin citation follow-up — 2026-12-11

Experimental branch only. Starting revision: `a70b4d07d405f8b342842f3e0084401221051d4a`. No release, merge, changes to other repositories or intervention in the separate private Codex review.

## Context qualification

The 40 constructed diagnostic fixtures (23 targets and 17 negative controls) in `experimental/lexicon/context-attributive-corpus.json` were frozen at `fc57c4b9b3b9ea7570d705e0cb1c98c2b22ca657` before the recognizer was modified. They are independent of the previous rule-development corpora but are not an externally annotated classical benchmark. Baseline with unchanged recognition rules: 2/23 targets, 17/17 control abstentions. Qualified at `d0bd7974b06a09739e22e5954d6e6c4d33a9b99a`: 22/23 targets, 16/17 control abstentions.

- Greek attributive prepositional phrases: article + directly tagged preposition + nominal (optionally with its own article) + nominal head; explicit agreement and government witnesses. No unrestricted skipping of intervening words or punctuation.
- Greek particle chains: one postpositive particle δέ, μέν or γάρ, compatible nominal readings, and outer nominal agreement. Do not equate compatible morphology with a resolved syntactic head.
- Latin demonstratives hic, ille, iste: bounded agreement through a first/second-person personal pronoun, with independent case and nearby finite-verb evidence. Indefinite determiner quidam: triple agreement.
- Original reading references are retained individually in the decisions, conflict checks and local snapshots. Three-word gaps are allowed only for the explicit embedded-preposition pattern. Confirmation remains manual.

The previous ten corpora improve from 376/399 to 380/399; fifth classical corpus 36/42 → 40/42; no previously matched targets lost. Eleven corpora: 318 fixtures, 402/422 recognized targets, 18 uncovered and 2 unavailable. Controls: 67 abstentions, 10 hints and 1 unavailable out of 78. Zero automatic confirmations. The new negative control ὁ δὲ φίλος ἀνήρ still emits an explicitly unresolved nominal-head hint. The constructed *magnam quandam curam habet* remains uncovered: native identity 18556 for *quidam* supplies a feminine nominative singular tag on *quandam*, not the necessary accusative. Do not fabricate it.

The remaining fifth-corpus cases *non publico me praesidio, sed privata diligentia defendi* and *residebit in re publica reliqua coniuratorum manus* require separate review of clause-boundary witnesses and noun/participle competition. Freeze new diagnostic and classical examples before adjusting rules. Do not remove the controls or relax native-evidence constraints to improve scores.

Qualification: [context baseline](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48838751084), [context suite](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48839490372), [562 core tests](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48839490458), [Chromium/WebKit workflow](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48839490446). The existing browser suite passed; dedicated new contextual interactions are tested at the decision/snapshot unit level. See `docs/audits/context-attributive-20261211.json`.

## Latin incomplete citations

At `19f5caa858e606f84420b9b815de58269825d64c`, 565/565 core tests pass. The original verified Gaffiot source was compared with the native catalogue. Added bounded shared-prefix corroboration of explicitly printed inflection suffixes, combined gender fields, and two source-supported exceptional display proposals for *Frugi* and *vis*. Earlier independently corroborated methods remain primary. The new supine expansion method produced no additional qualifying supine candidate in this audit.

209 of 2,469 initially incomplete native identities now have a review proposal (+11); 2,260 remain. Counts are deduplicated by native identity, not number of proposals. All proposals remain unselected and uncertified, with no source-data or correction writes. Two are exceptional display proposals, not artificially completed ordinary paradigms. Gaffiot alone produced 50 proposals for 47 identities, 42 additional to native supplements and 5 overlapping; 18 identities with multiple dictionary matches retain that ambiguity. Remaining diagnostics: 2,127 present/perfect without supine evidence, 65 nominative/genitive without parsed gender, 63 restricted/missing gender evidence, 3 missing matched nominative/genitive number, 1 no present and 1 no perfect in queried slots. Highest priority is documentary evidence for the 2,127 verbal cases; absence of evidence must not be encoded as defectiveness.

[565 core tests](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48839927994), [Gaffiot qualification](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48839927871). See `docs/audits/latin-citation-followup-20261211.json`.

## Private Greek source cross-check and continuity

The verified private Bailly and Morpheus packages were not accessible in this session, so no additional private source comparison has been executed. Preserve the existing native-only results and use the exact verified inputs and private output paths described in `docs/greek-cross-source-and-pronoun-context.md`. Run the required scope first, then all if feasible. No private lexical records or package bytes in commits or public logs. Retain the 181,448 indexed identities and original source IDs; 416 curricular records still await confirmation. No release or merge without explicit authorization.
