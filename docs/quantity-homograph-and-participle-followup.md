# Quantity homographs and preposition-anchored participial hyperbaton

Base 68947a7dd78f28f2319ed5ab9560890deffeba33. The previous independent genitive corpus and the new participial corpus were frozen before the following rules.

Native diagnostic [Check 48871454574](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48871454574): 612/612. Regis contains rex 19239 (gen sg tag 4), rego 18950 (pres ind act 2 sg tag 122), regia 18931 (dat/abl pl), regius 18944 (dat/abl pl). Patris contains pater 15877 (gen sg), patria 15892 and patrius 15899 (dat/abl pl). The quantity difference is preserved in native surfaces. The new proposal applies only to these exact identities when the text does not mark quantity and the outer governed noun has a singular reading. Direct prepositional readings remain visible; incompatible confirmations are blocked.

For participial hyperbaton, exact adjacent preposition/adjective evidence constrains the outer case. The gap must contain only fully featured perfect-participle readings; an agreeing intervening reading blocks the corresponding outer agreement. The original preceding governor, exact adjective and noun references, and a separate participial witness are persisted. No arbitrary skipping, automatic choice or source modification.

Qualification pending real 18-corpus evaluation and both browser engines.

## Qualification

Frozen baseline [48871454547](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48871454547): 465/487 positive targets across 18 corpora, 110/121 controls abstained. New code [48871792695](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48871792695): 473/487 (+8); same 110/121 controls; 0 automatic confirmations. Genitive homograph corpus 6/10 → 10/10, 8/8 controls. Participial bridge 0/6 → 2/6, 4/4 controls. Both previous unresolved targets `in regis domo manet` and Livy `ab exiguis profecta initiis` matched. The remaining four participial cases need independent analysis of their competing noun/adjective readings: `in magnis versatus periculis`, `a parvis profectus rebus`, `ad magnam progressus urbem`, `per magna profectus pericula`. Do not skip them blindly. The core Check passed 614/614, Chromium and WebKit passed on [48871792724](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48871792724). [Structured evidence](audits/quantity-homograph-and-participle-20261211.json).
