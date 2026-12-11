# Standalone supine suffix and explicit variant notation — 2026-12-11

Base 49656a57203013066ee3d59bd1d1ff1e15d60cc7. The frozen compact audit is retained unmodified.

## Format correction

The inherited formatter had interpreted any comma-delimited field ending in `sum` as a compound perfect. The 51 identified active-verb records have a separately printed supine suffix `sum`, not an auxiliary. A bounded signature now verifies the exact native active-present (121), active-perfect (139), and supine (265) slots before using the latter two; all native alternatives are retained. The standalone suffix is not conflated with `ausus sum`, nor with a deponent model. Raw grammar, IDs, native readings and the original frozen citations are preserved; the new display is still an uncertified candidate. Both the browser worker and audit adapter carry the same extension. The dedicated test uses all 51 frozen identities and 40 unchanged controls against pinned vendor bytes.

## Notation classifier

Top-level commas are now distinguished from commas inside a terminal parenthesized alternative list. The parser accepts complete typed suffix variants (e.g. `pinsi (pinsui), pinsum (pinsitum, pistum)`), a matching trailing conjugation or infinitive, and an explicitly written full head variant before a normal present/infinitive prefix. A second bounded rule records the two literal expansions of a single attached optional segment (`i(u)i` → `ii / iui`, `(to)tondi` → `tondi / totondi`) and accepts an explicit leading suffix marker. It does not expand multiple/nested/malformed parentheses, prose comments or contradictory class markers. These are audit hypotheses, never new effective paradigms or confirmed selections.

## Claudo

Frozen ID 4256 has generated-only `claudavi`, explicit `clausum` and the conflicting original marker `intr.`. ID 4257 already has `clausi, clausum`. Gaffiot ordinals 13128 and 13129 distinguish closing from limping; Lewis & Short distinguishes the transitive verb and the intransitive `claudeo/claudo` with no perfect. See https://logeion.org/claudo and https://www.alatius.com/ls/index.php?l=clausi. Do not transfer a form across homographs. The case is recorded for exact native source key/gloss and sense alignment, followed by teacher confirmation if ambiguity remains. No paradigm edit on 4256 in this change.

Machine-readable ledger: [bare-sum-and-variant-followup-20261211.json](audits/bare-sum-and-variant-followup-20261211.json). Qualification status is pending until actual native regression and the full test suite have run. The earlier 602 tests and 459/471 contextual targets are baseline figures, not new results.

## Priority queue follow-up

The original 210 priority rows are retained and explicitly triaged in [principal-priority-review-20261211.json](audits/principal-priority-review-20261211.json): 21 dash-needs-authority; 6 previous-editorial-layer; 6 unresolved-discrepancy; 1 homograph-conflict-review; 172 explicit-absence-needs-authority; 4 philological-proposal-awaiting-native-qualification. These are review categories, not certified resolutions. Four separately corroborated proposed perfects are `pavefeci`, `putui`, `revixi`, and `vixi`. The proposals have exact dictionary references and native audit IDs; effective replacement remains conditional on the separate original native identity and radical evidence. The qualifying script now emits raw lemma, source key, homograph and exact slot origins for the targeted records, with a specific comparison for ID 4257. A dash alone is not used to suppress a literary form.

First test attempt at 86898da: 604/605 passed; the sole failure compared a VM object with a different prototype against a local object despite identical values. The test now compares a local copy. Full qualification remains pending.

## Verified format regression

Commit 3cdfa69d9f1b209375c5105c4cc4ef8410952480: [Check 48868181410](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48868181410), 605/605 tests, including all 51 exact native slot corrections and 40 unchanged controls; no selected or certified interpretations. The browser worker's embedded adapter is verified identical to the native test adapter. The exhaustive notation audit still needs its separate job result. Contextual coverage has not been rerun in this change.

## Exact native witnesses and narrowly scoped editorial corrections

The 606/606 passing Check at b5e08c9ec996e25ff3c758399b4195bee3876dfa, run [48868399789](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48868399789), independently verified IDs 4100, 4256, 4257, 15956, 72110, 73622 and 80994 using pinned bytes. ID 4256 has exact key `claudo2` and gloss “cojear, renquear; vacilar”; 4257 has key `claudo` and gloss “cerrar, impedir, terminar, encerrar”. The former has model-generated `claudavi`, explicit `clausum`; the latter explicit `clausi`. Lewis & Short, claudeo/claudo, explicitly states no perfect and prints the supine suffix sum. The editorial correction removes only the unsupported active perfect family from 4256 and keeps the original readings for inspection, preserving native supine and original grammar, with an incomplete, uncertified citation and a review note; 4257 remains untouched. Exact source key (including homograph number) is mandatory, in addition to the prior native identity checks.

Four additional generated-only active perfect families now have narrowly scoped editorial stem replacements, supported by the printed declaration and independent Lewis & Short evidence. No new supines, no source changes, no automatic selection or certification:

| ID | Before | Effective citation |
|---|---|---|
| 4256 | claudo, claudavi, clausum (3ª) | claudo, –, clausum (3ª) |
| 15956 | pavefacio, pavefaciavi, pavefactum (mx.) | pavefacio, pavefeci, pavefactum (mx.) |
| 72110 | putisco, putiscavi (3ª) | putisco, putui (3ª) |
| 73622 | revivesco, revivescavi (3ª) | revivesco, revixi (3ª) |
| 80994 | vivisco, viviscavi (3ª) | vivisco, vixi (3ª) |

The new real-data regression verifies all five editorial changes, original reading preservation, the separate homograph, supine inventory, exact query anchors and uncertified results. Qualification is pending on this new commit. The frozen audit remains a report on the original engine, not a count of unresolved effective errors.

Circumlino 4100: native 139 contains `cīrcūmlĭnīstī` from explicit radical `cīrcūmlĭnīst`; native 140 wrongly appends another ending (`cīrcūmlĭnīstīstī`). Lewis & Short cites the late second-person witness `circumlinisti` (Vulgate Ezek. 23.40), not a first-person attestation. Do not silently normalize that witness to a first-person paradigm; retain raw evidence and queue separate editorial review. The extra isolated-supine case commando 48050 (`no perf., sum, ĕre`) was outside the original 51-case matching signature and must be investigated along with the explicit-absence queue; do not mechanically discard generated forms on the basis of notation alone.

## Full native notation qualification

Run [48868181633](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48868181633), job 150277119131, commit 3cdfa69d9f1b209375c5105c4cc4ef8410952480: 81,981 native identities; 9,682 verbs; 2,989 interpreted profiles (+88), 332 raw discrepancies (+15), 211 priority records (+1), 0 original-signature false compound citations, 0 automatic selections/certifications. See the immutable [new audit](audits/principal-notation-expanded-20261211.json). The additional discrepancies represent expanded observability, not an increase in known incorrect effective citations. Context run [48868399856](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48868399856), commit b5e08c9ec996e25ff3c758399b4195bee3876dfa: 459/471 positive targets across 16 corpora, 98/109 controls abstained, no automatic confirmations. The comparison of required vocabulary also passed. First Check of the five editorial corrections at f3ef3ca7ce0cfa51c03bf7896b63f15ccf953183: 606/607, with a test expecting sourceKey on the intentionally compact effective projection rather than the school citation. Corrected this assertion to verify the source and ID of the effective projection and the exact sourceKey of the school citation. Final qualification pending.
