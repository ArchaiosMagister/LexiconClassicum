# Embedded elision and compact principal-part notation — 2026-12-11

Branch `experiment/fraseologia-comun-20261211`, qualified code `09e42d9160516c7bcd4a2585870e80f0c9de76a4`. No release, merge, or writes to other repositories.

## Contextual extension

Independent corpus frozen at 7ebcee7ffe185cbd27d88f911a26b3e00061ebe4. 20 fixtures, 12 positive objectives, 8 controls. Baseline 1/12 and 8/8 abstentions. Final 12/12 and 8/8 abstentions. The new bounded pass uses already verified adjacent Greek elision hypotheses, keeps the exact apostrophe and source offsets, retains the separate full-preposition query and original source tag, and blocks an exterior relation when any inner nominal reading can match the exterior features. Unknown features block by case. Only a bare nominal object is supported; nested phrases or elision before an inner article require separate qualification. The review session rechecks the exact breathing proof and source query. No automatic confirmations. This also resolves the earlier Demosthenes fragment τῆς παρʼ ἐκείνων εὐνοίας.

Across 16 corpora: 398 fixtures, 459/471 positive targets, 10 uncovered and 2 unavailable, 98/109 negative controls abstained (10 hints, 1 unavailable). Coverage is not general syntactic precision. Frozen audit: [embedded-elision-20261211.json](audits/embedded-elision-20261211.json).

## Principal-part editorial corrections

- LC-LA-0010, native ID 19710, Gaffiot ordinal 58712: sapiavi → sapii / sapivi / sapui. Gaffiot (https://www.gaffiot.org/83046) documents all three; sapui is late. 32 repaired perfect-family rows plus two explicitly supplied principal parts. The supine stays unresolved.
- LC-LA-0011, native ID 18528, Gaffiot ordinal 55223: quatio, –, quassum (mx.). Native declaration is, ere, -, quassum; Lewis & Short explicitly gives no perfect (https://atlas.perseus.tufts.edu/dictionaries/entry/urn:cite2:scaife-viewer:dictionary-entries.atlas_v1:lat.ls.perseus-eng2-n40053/). 32 unsupported active-perfect rows excluded from the effective layer, all raw data retained. Native passive participles and supine stay available.

Both changes are qualified on the real pinned motor, school citations and individual/batch query. The two new additional sapio perfects are explicitly supplied without fabricated native tags or full undocumented paradigms.

## Notation audit

First-stage parser: 1,468 explicit profiles (+133), 109 discrepancies (+7), 30 priority cases. Complete frozen queue: [principal-notation-first-pass-20261211.json](audits/principal-notation-first-pass-20261211.json). Exact source IDs, models, grammatical notation and dictionary ordinals retained. A discrepancy is not a certified error.

Second-stage classifier handles compact principal-part pairs, exact final class markers, leading/trailing infinitives, isolated infinitives, and explicit no perf. markers. It distinguishes transitivity from defectivity, and separately queues bare sum as a possible supine suffix incorrectly interpreted by the legacy school formatter as the auxiliary. Real compact audit: 2901 profiles with explicit parts, 317 discrepancies, 210 priority rows, 51 suspected format cases, 5094 records with infinitive/present notation only. [Full queue](audits/principal-notation-compact-20261211.json).

The false-compound-format cases must be checked with exact native present, perfect and supine slots before implementing a correction. For example, abludo prints si, sum, intr.; abrado prints si, sum, 3. A bare sum is not enough to prove a periphrasis. Likewise circumlino's circumlinisti is actually attested as a second-person form (Vulgate Ezekiel 23.40), not a first-person citation; keep the witness while correcting the display only after verifying the native slot. Do not blanket-replace uncommon variants.

## Qualification

- Core 602/602, [run 48861681036](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48861681036).
- Real contextual evaluation and principal-part query checks, [run 48861456152](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48861456152).
- Complete bilingual UI, Chromium and WebKit, [run 48861456260](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48861456260).
- Context panel, Chromium and WebKit, [run 48861456283](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48861456283).
- Structured record: [elision-principal-followup-20261211.json](audits/elision-principal-followup-20261211.json).

The code change after c4ed956 is a unit-test expectation update only, for the newly supported exact trailing valency label. Previous incomplete-citation accounting remains 2,258 without a review proposal or editorial completion (sapio still incomplete; quatio was previously marked complete). Private real Bailly/Morpheus and physical iPad tests remain outstanding.

## Next

Review the complete compact queue and repair the false periphrastic formatting with exact source evidence. Prioritize claudo (claudavi versus clausi), sapio/quatio already corrected, and the remaining generated-only contradictions. Continue parenthesized explicit variant parsing and careful handling of unsupported/deponent models. Continue remaining contextual targets, especially Latin discontinuous participle constructions and Greek embedded genitive with dative.
