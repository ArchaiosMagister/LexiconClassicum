# Classical context evaluation

88 short attested windows from the previously pinned Perseus editions (Caesar/Hirtius, Sallust, Xenophon, Plato, Pseudo-Apollodorus). Source revision, blob hash, edition, passage and prior audit origin retained. The 11 perfect-construction excerpts were additionally checked against Caesar's pinned XML blob. The gold grammatical annotations are provisional independent editorial targets, not teacher confirmations. The negative controls include elliptical genitives and interrupted sequences. No full literary text is copied. The benchmark measures positive coverage and abstention on explicit controls; it cannot measure full precision, recall of all dependencies or sense selection. Native source identities and tags remain unchanged; no correction-store writes. The qualification script runs verified local Collatinus in a VM using the production tag adaptation and Eulexis from the exact previously preserved package. No production deployment. The branch-only workflow reads the pinned host fixture without modifying it or requiring it at runtime. Results must be reported from an actual completed run, not inferred from fixtures.

## Recorded development results (2026-12-11)

- [Initial actual-engine evaluation](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48821816847): 28/91 baseline, 78/91 extended, 4/4 negative controls.
- [Requalification after source-based grammatical fixes](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48822264651): 91/91 extended; 4/4 controls; zero unavailable cases, zero automatic confirmations; 118 distinct forms.
- [Repeated after panel implementation](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48822773983): same figures.

The latter results are on the same development corpus, not held-out validation. Preserve an independently annotated corpus before further rule changes to quantify precision and coverage outside these examples. Machine-readable summary: `docs/audits/context-evaluation-20261211.json`.
