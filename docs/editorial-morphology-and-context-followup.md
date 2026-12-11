# Editorial morphology and contextual follow-up — 2026-12-11

## Policy
Correct clear source errors in normalized analysis when supported by a documented grammar and exact source identity; preserve original records, identifiers, native tags and genuine alternatives. Contextual preferences are never automatic teacher confirmations. Raw vendor generation remains available unchanged.

## Changes
- LC-LA-0001: *quandam*, native Collatinus 18556 tag 25, is accusative feminine singular, not nominative.
- LC-LA-0002 through 0004: *quendam*, *quorundam*, *quarundam* use exact independently queried unassimilated variants of the same identity and case/gender/number; do not generate forms if the witness is missing.
- LC-GRC-0001: add the attested Attic accusative plural of τριήρεις, preserving native nominative/vocative readings.
- LC-ORTH-LA-0001: normalize the native Cyrillic breve glyph to Latin y plus breve only in source spelling; preserve original surface and native tag. Native inventory: 2076 lemma records with this glyph.
- Bounded article recognition before native enclitic τε, requiring exact native article and particle evidence.
- Bounded genitive nominal/participle competition, retaining ambiguity and exact witnesses.

Authorities: Allen & Greenough §151.c (https://grammars.alpheios.net/allen-greenough/pronouns.htm); Smyth §264 (https://www.ccel.org/s/smyth/grammar/html/smyth_2f_uni.htm). 

## Qualification
Implementation: `4ca11683873755b3bb4473d5f2b4467db4c78a2b`. [576/576 unit tests](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48850040079). [Chromium and WebKit](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48849931747) passed on identical application code, before correcting a test-only assertion.
12-corpus qualification: 414/431 positives, 73/84 abstentions, 10 control hints and one unavailable control, no automatic confirmations. The errata/genitive corpus reached 9/9 positives and 6/6 abstentions. The 13th corpus was frozen at 0/6 positives and 5/5 abstentions before its rules.
Final 13-corpus qualification: 422/437 positives, 78/89 abstentions, 10 control hints and 1 unavailable controls. 0 automatic confirmations. Job 150212326482.
See [audit JSON](audits/editorial-morphology-context-20261211.json).

## Continue
Review remaining contextual omissions and negative hints; freeze independent literary and constructed controls before rule changes. Extend evidence-backed editorial corrections only when the error is clear; do not certify every engine reading. Resume the 2,260 unresolved Latin citation records (209 proposals of 2,469); no changes to this audit in the current batch. Private verified Bailly/Morpheus packages are still unavailable here. No merge, release, host repository change or intervention in the separate private review.
