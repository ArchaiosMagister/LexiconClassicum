# Principal-part and Greek genitive follow-up — 2026-12-11

Branch: `experiment/fraseologia-comun-20261211`. Code qualified at `493e075c017ca41e1a5eeecab714216521f8d1a3`. No release, merge, or writes to other repositories.

## Native radical origin audit

`scripts/qualify-principal-origins.mjs` distinguishes explicit native radicals, model-generated radicals and missing radicals, comparing reconstructed forms against native generation. 81,981 identities; 9,682 verbs; 1,335 explicit four-field grammar profiles; 8,347 unclassified notations. The 102 discrepancies require individual review, not blanket correction. 83 have exact Gaffiot matches, 11 a corroborating source signature. Native perfect origins: 6,189 generated-only, 2,530 explicit, 963 empty. Native supine origins: 5,196 generated-only, 2,227 explicit, 2,259 empty. The original qualification is recorded in [principal-origins-20261211.json](audits/principal-origins-20261211.json).

## Editorial corrections

| ID | Effective citation | Evidence / scope |
|---|---|---|
| LC-LA-0006 / 21239 | subjicio, subjeci, subjectum (mx.) | Gaffiot ordinal 63470; original native grammar is, ere, ieci, iectum. 32 corrected perfect-family rows and one explicit supine. |
| LC-LA-0007 / 4847 | concustodio, concustodivi, concustoditum (4ª) | Gaffiot ordinal 15127 and exact malformed original radical; 74 repaired rows. |
| LC-LA-0008 / 1204 | ambigo (3ª), incomplete | Gaffiot ordinal 3538; Lewis & Short, ambigo (perfect not in use). 32 unsupported generated perfect-family readings excluded from effective classical view, retained in original audit. |
| LC-LA-0009 / 81890 | prendo, prendi / prendidi, prensum (3ª) | Gaffiot ordinal 52992, reference to prehendo; native grammar is, ere, i, prensum; late perfect prendidi retained (Vulgate, Jn 21.10). Two explicit supplements, no invented native tags. |

The corrections apply to school citations, effective paradigms and the generation-enabled normalized query facade. Raw engine data is unchanged. For explicit missing principal parts only the documented forms are supplied, not an inferred entire family. The native query of prendidi returns an empty POS despite the exact native paradigm being verbal. Initial real qualification exposed that discrepancy; final code accepts only the exact attested anchor of ID 81890 with independently verified native paradigm. No general missing-POS relaxation. Tests cover refusal of mismatched identity/tag/surface/POS and preserve competing identities.

## Contextual review

Frozen independent genitive-disjoint corpus: `9afca0eb6bf36f50247d10dcf07fa512dc752ef4`. 16 fixtures, 11 positive targets, 5 negative controls. Previous extended rules: 1/11; current: 11/11, all five controls abstain. Genitive outer agreement is proposed only with exact morphology and a disjoint embedded genitive; ambiguous alternatives and attachment risks remain available. This also resolves one previous Herodotus target.

Across 15 corpora: 378 fixtures, 446/459 positive targets, 11 uncovered and 2 unavailable, 90/101 negative controls abstained, 10 hints and 1 unavailable. No automatic confirmations. These are curated corpus coverage measures, not general-language precision or recall.

## Qualification

- Core: 595/595, [run 48857963926](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48857963926).
- Complete bilingual UI: Chromium and WebKit pass, real pinned Gaffiot/Collatinus/Eulexis plus synthetic Bailly, including principal-part batch query, paradigm and citation display. [Run 48857963943](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48857963943).
- Context panel: Chromium and WebKit pass, [run 48857964399](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48857964399).
- Context corpus numeric results: [run 48857963881](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48857963881); latest qualification [run 48857963881](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48857963881), context step passed; overall success at documentation time.
- Exact Gaffiot cross-check: [run 48857271906](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48857271906), 209 prior review proposals, 2 new incomplete citations editorially completed, 1 previously complete citation repaired, 1 still incomplete; 2,258 remaining without a proposal or editorial completion. Proposals not automatically confirmed.
- Structured record: [principal-genitive-followup-20261211.json](audits/principal-genitive-followup-20261211.json).

## Next

Review the 102 discrepancies against printed sources, beginning with model-generated perfect despite an explicit dash and malformed radicals, then expand safe parsing of the 8,347 unclassified grammar notations. Do not equate omission with defectivity. Continue the 11 uncovered contextual targets and investigate the 2 unavailable ones; preserve negative controls and confirmation requirements. Private real Bailly/Morpheus and physical iPad validation remain outstanding.
