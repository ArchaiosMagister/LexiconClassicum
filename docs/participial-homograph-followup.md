# Participial homograph review

Before changing the recognizer, frozen independent [participial homograph corpus](../experimental/lexicon/context-participial-homograph-corpus.json) at 692d7b54211f6f4d303b8f5b658f27da93a0772e. Native evidence from 48873116754: versatus may be a participle or adjective; profectus may be a participle or masculine noun; progressus may be a participle, noun or adjective. All are original Collatinus readings, not errors to delete.

Separate bounded bridge requires an immediately verified preposition/adjective relation, a perfect masculine nominative singular participle of one of these exact identities, and an external noun with compatible features. Every competing nominal and participial reading is preserved as proof. Noun gender comes from the exact native catalogue (or is unknown, which blocks a same-case/number bridge). If any original middle reading can agree with the outer adjective and noun, abstain. No arbitrary skip, no automatic decision, no source changes. The proof validator independently checks native IDs, original tags, source noun gender metadata, incompatible features and previous governor. Old bridge kind remains unchanged.

Qualification pending real 19-corpus evaluation and both browsers.

## Qualification

Frozen baseline 48873453082: 473/493, 115/126 controls. First implementation 48873924362: 480/493, 115/126, no automatic confirmations. The two versatus examples initially failed because the native Latin fold maps v to u while the profile key used v. Fixed in b85b7761524e6d943b121f9bc44178dae63c1c3b; regression tests verify both spellings and exact confirmation evidence. Core Check [48874372341](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48874372341) 620/620, context browser [48874372445](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48874372445) Chromium and WebKit pass. Final real-context step passed; full workflow still executing separate citation coverage, so exact final metrics are not yet accessible. See [structured comparison](audits/participial-homograph-20261211.json).

## Final completed evaluation

[48874372446](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48874372446) completed successfully: 483/493 across 19 corpora; 115/126 negative controls abstained; zero automatic confirmations. Both participial corpora reached 6/6 positive targets, 4/4 and 5/5 negative controls. Previous 480/493 was an intermediate measurement. Historical gold targets remain unchanged.
